"use client";

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/components/layout/Icon";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { publishMetricReadiness, usePlanLocked } from "@/features/objectives/components/CloseObjective";
import {
  addMetricAction,
  removeMetricAction,
  setMetricSuccessAction,
  setMetricValueAction,
} from "@/features/plan/actions";
import { planContent } from "@/lib/content/plan";
import { formatMetricReading, metricReached, type PlanMetricView } from "@/lib/services/metricReading";
import { metricKinds, type MetricKind } from "@/lib/validators/metric";

interface PlanMetricsProps {
  objectiveId: string;
  metrics: PlanMetricView[];
  locked: boolean;
}

type Listener = (metrics: PlanMetricView[]) => void;

const listeners = new Set<Listener>();

/** Shares the latest results with the summary, without touching the task percentage. */
function publishPlanMetrics(metrics: PlanMetricView[]) {
  listeners.forEach((listener) => listener(metrics));
}

/** Listens for that list. */
function subscribePlanMetrics(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const unitKinds: ReadonlySet<MetricKind> = new Set(["NUMERICA", "CANTIDAD", "TIEMPO", "DINERO", "PERSONALIZADA"]);

/** Stable key so a server refresh replaces local rows only when the data changed. */
function metricSignature(rows: PlanMetricView[]): string {
  return rows
    .map((row) =>
      [row.id, row.name, row.kind, row.unit ?? "", row.currentValue, row.targetValue, row.successCriterion].join(":"),
    )
    .join("|");
}

/** Parses a typed reading. Empty, partial or out of range stays unset. */
function parseReading(raw: string, kind: MetricKind): number | null {
  const trimmed = raw.trim().replace(",", ".");
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return null;
  if (kind === "PORCENTAJE" && (value < 0 || value > 100)) return null;
  if (kind === "SI_NO" && value !== 0 && value !== 1) return null;
  return value;
}

/** Shows a stored reading in the field, without grouping that would block editing. */
function formatInputNumber(value: number): string {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 8, useGrouping: false }).format(value);
}

/** Cross used to remove a result. Same size as the one on a task. */
function CrossIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6 18 18M18 6 6 18" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
    </svg>
  );
}

/** Read-only results next to the percentage, so the two numbers stay apart. */
export function MetricReadout({ metrics }: { metrics: PlanMetricView[] }) {
  const [rows, setRows] = useState(metrics);
  const signature = metricSignature(metrics);

  useEffect(() => subscribePlanMetrics(setRows), []);
  useEffect(() => {
    setRows(metrics);
  }, [signature, metrics]);

  if (rows.length === 0) return null;

  return (
    <div className="mt-6 min-w-0 border-t border-border pt-5">
      <p className="text-[11px] text-muted">{planContent.metricsTitle}</p>
      <ul className="mt-3 space-y-3">
        {rows.map((metric) => (
          <li key={metric.id} className="min-w-0">
            <p className="truncate text-xs text-muted">{metric.name}</p>
            <p className="mt-1 text-sm font-semibold text-ink">{formatMetricReading(metric)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The objective's results. Editing one never changes how many tasks are done. */
export function PlanMetrics({ objectiveId, metrics, locked: lockedFromServer }: PlanMetricsProps) {
  const locked = usePlanLocked(lockedFromServer);
  const [rows, setRows] = useState(metrics);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<MetricKind>("NUMERICA");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [valueError, setValueError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const rowsRef = useRef(metrics);
  const savedRef = useRef(new Map(metrics.map((metric) => [metric.id, { currentValue: metric.currentValue, targetValue: metric.targetValue }])));
  const inflight = useRef(0);
  const tempIds = useRef(0);
  const removeTicket = useRef(0);
  const valueTicket = useRef(new Map<string, number>());
  const successTicket = useRef(new Map<string, number>());
  const shouldReduceMotion = useReducedMotion();
  const signature = metricSignature(metrics);

  /** Keeps the ref and the visible list on the same rows. */
  function apply(next: PlanMetricView[]) {
    rowsRef.current = next;
    setRows(next);
  }

  useEffect(() => {
    if (inflight.current > 0) return;
    if (rowsRef.current.some((row) => row.id.startsWith("tmp-"))) return;
    rowsRef.current = metrics;
    savedRef.current = new Map(metrics.map((metric) => [metric.id, { currentValue: metric.currentValue, targetValue: metric.targetValue }]));
    setRows(metrics);
  }, [signature, metrics]);

  useLayoutEffect(() => {
    publishPlanMetrics(rows);
    publishMetricReadiness(
      rows.map((metric) => ({
        name: metric.name,
        met: metricReached(metric),
        counts: metric.successCriterion,
      })),
    );
  }, [rows]);

  /** Adds the result locally, then confirms it. A failure takes the row back. */
  function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const unit = String(data.get("unit") ?? "").trim();
    const successCriterion = data.get("successCriterion") === "on";
    if (!name) {
      setFieldError(planContent.validation.name);
      return;
    }
    if (name.length > 120) {
      setFieldError(planContent.validation.nameMax);
      return;
    }
    const currentValue = kind === "SI_NO" ? Number(data.get("currentValue") ?? 0) : parseReading(String(data.get("currentValue") ?? ""), kind);
    const targetValue = kind === "SI_NO" ? Number(data.get("targetValue") ?? 1) : parseReading(String(data.get("targetValue") ?? ""), kind);
    if (currentValue === null || targetValue === null) {
      setValueError(kind === "PORCENTAJE" ? planContent.validation.percent : planContent.validation.number);
      return;
    }

    const tempId = `tmp-${++tempIds.current}`;
    const optimistic: PlanMetricView = {
      id: tempId,
      name,
      kind,
      unit: unitKinds.has(kind) && unit ? unit : null,
      currentValue,
      targetValue,
      successCriterion,
    };
    setFieldError(undefined);
    setValueError(undefined);
    setFormError(undefined);
    setOpen(false);
    setKind("NUMERICA");
    inflight.current += 1;
    apply([...rowsRef.current, optimistic]);
    void addMetricAction({
      objectiveId,
      name,
      kind,
      unit: optimistic.unit ?? undefined,
      currentValue,
      targetValue,
      successCriterion,
    })
      .then((created) => {
        if (!created) {
          apply(rowsRef.current.filter((row) => row.id !== tempId));
          setFormError(planContent.errors.save);
          setOpen(true);
          return;
        }
        savedRef.current.set(created.id, { currentValue: created.currentValue, targetValue: created.targetValue });
        apply(rowsRef.current.map((row) => (row.id === tempId ? created : row)));
      })
      .catch(() => {
        apply(rowsRef.current.filter((row) => row.id !== tempId));
        setFormError(planContent.errors.save);
        setOpen(true);
      })
      .finally(() => {
        inflight.current -= 1;
      });
  }

  /** Keeps one field's typed text so the last digit can be deleted. */
  function draftKey(metricId: string, field: "currentValue" | "targetValue") {
    return `${metricId}:${field}`;
  }

  /** Shows the new number immediately. An unfinished value stays in the field. */
  function onDraft(metricId: string, field: "currentValue" | "targetValue", raw: string) {
    const metric = rowsRef.current.find((row) => row.id === metricId);
    if (!metric) return;
    const value = parseReading(raw, metric.kind);
    if (value === null || value === metric[field]) return;
    setValueError(undefined);
    apply(rowsRef.current.map((row) => (row.id === metricId ? { ...row, [field]: value } : row)));
  }

  /** Remembers the keystrokes, including an empty field, until the person leaves it. */
  function onNumberChange(metricId: string, field: "currentValue" | "targetValue", raw: string) {
    setDrafts((current) => ({ ...current, [draftKey(metricId, field)]: raw }));
    setValueError(undefined);
    onDraft(metricId, field, raw);
  }

  /** Saves a finished number. Empty or invalid text goes back to the last saved reading. */
  function onNumberBlur(metricId: string, field: "currentValue" | "targetValue", raw: string) {
    const key = draftKey(metricId, field);
    setDrafts((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    const metric = rowsRef.current.find((row) => row.id === metricId);
    const previous = savedRef.current.get(metricId);
    if (!metric || !previous) return;
    const value = parseReading(raw, metric.kind);
    if (value === null) {
      if (raw.trim() !== "") {
        setValueError(metric.kind === "PORCENTAJE" ? planContent.validation.percent : planContent.validation.number);
      }
      if (metric[field] !== previous[field]) {
        apply(rowsRef.current.map((row) => (row.id === metricId ? { ...row, [field]: previous[field] } : row)));
      }
      return;
    }
    if (metric[field] !== value) {
      apply(rowsRef.current.map((row) => (row.id === metricId ? { ...row, [field]: value } : row)));
    }
    if (value === previous[field] || metricId.startsWith("tmp-")) return;
    const mine = (valueTicket.current.get(key) ?? 0) + 1;
    valueTicket.current.set(key, mine);
    inflight.current += 1;
    void setMetricValueAction(objectiveId, metricId, field, value)
      .then((saved) => {
        if (valueTicket.current.get(key) !== mine) return;
        if (!saved) {
          apply(rowsRef.current.map((row) => (row.id === metricId ? { ...row, [field]: previous[field] } : row)));
          setFormError(planContent.errors.save);
          return;
        }
        savedRef.current.set(metricId, { ...previous, [field]: value });
      })
      .catch(() => {
        if (valueTicket.current.get(key) !== mine) return;
        apply(rowsRef.current.map((row) => (row.id === metricId ? { ...row, [field]: previous[field] } : row)));
        setFormError(planContent.errors.save);
      })
      .finally(() => {
        inflight.current -= 1;
      });
  }

  /** Stores the yes/no choice. A failure puts the previous reading back. */
  function onCommit(metricId: string, field: "currentValue" | "targetValue") {
    if (metricId.startsWith("tmp-")) return;
    const metric = rowsRef.current.find((row) => row.id === metricId);
    const previous = savedRef.current.get(metricId);
    if (!metric || !previous || metric[field] === previous[field]) return;
    const key = `${metricId}:${field}`;
    const mine = (valueTicket.current.get(key) ?? 0) + 1;
    valueTicket.current.set(key, mine);
    const committed = metric[field];
    inflight.current += 1;
    void setMetricValueAction(objectiveId, metricId, field, committed)
      .then((saved) => {
        if (valueTicket.current.get(key) !== mine) return;
        if (!saved) {
          apply(rowsRef.current.map((row) => (row.id === metricId ? { ...row, [field]: previous[field] } : row)));
          setFormError(planContent.errors.save);
          return;
        }
        savedRef.current.set(metricId, { ...previous, [field]: committed });
      })
      .catch(() => {
        if (valueTicket.current.get(key) !== mine) return;
        apply(rowsRef.current.map((row) => (row.id === metricId ? { ...row, [field]: previous[field] } : row)));
        setFormError(planContent.errors.save);
      })
      .finally(() => {
        inflight.current -= 1;
      });
  }

  /** Flips whether closing waits for this result. */
  function onSuccess(metricId: string, successCriterion: boolean) {
    if (metricId.startsWith("tmp-")) return;
    const previous = rowsRef.current.find((row) => row.id === metricId);
    if (!previous || previous.successCriterion === successCriterion) return;
    const mine = (successTicket.current.get(metricId) ?? 0) + 1;
    successTicket.current.set(metricId, mine);
    setFormError(undefined);
    inflight.current += 1;
    apply(rowsRef.current.map((row) => (row.id === metricId ? { ...row, successCriterion } : row)));
    void setMetricSuccessAction(objectiveId, metricId, successCriterion)
      .then((saved) => {
        if (successTicket.current.get(metricId) !== mine) return;
        if (!saved) {
          apply(rowsRef.current.map((row) => (row.id === metricId ? previous : row)));
          setFormError(planContent.errors.save);
        }
      })
      .catch(() => {
        if (successTicket.current.get(metricId) !== mine) return;
        apply(rowsRef.current.map((row) => (row.id === metricId ? previous : row)));
        setFormError(planContent.errors.save);
      })
      .finally(() => {
        inflight.current -= 1;
      });
  }

  /** Drops the row immediately. A failed save puts that row back. */
  function onRemove(metricId: string) {
    const mine = ++removeTicket.current;
    const previous = rowsRef.current;
    setFormError(undefined);
    inflight.current += 1;
    apply(previous.filter((row) => row.id !== metricId));
    void removeMetricAction(objectiveId, metricId)
      .then((removed) => {
        if (removeTicket.current !== mine) return;
        if (!removed) {
          apply(previous);
          setFormError(planContent.errors.save);
        }
      })
      .catch(() => {
        if (removeTicket.current !== mine) return;
        apply(previous);
        setFormError(planContent.errors.save);
      })
      .finally(() => {
        inflight.current -= 1;
      });
  }

  return (
    <section className="w-full min-w-0" aria-labelledby="plan-metrics-title">
      <h2 id="plan-metrics-title" className="text-[1.4rem] font-semibold text-ink">
        {planContent.metricsTitle}
      </h2>
      <p className="mt-2 text-[13px] leading-6 text-muted">{planContent.metricsLead}</p>
      <div className="mt-6 w-full min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-6">
        {rows.length === 0 ? <p className="text-sm text-muted">{planContent.metricsEmpty}</p> : null}
        {rows.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {rows.map((metric) => {
              const pending = metric.id.startsWith("tmp-");
              const reached = metricReached(metric);
              return (
                <li key={metric.id} className="min-w-0 rounded-lg border border-border bg-wash px-4 py-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-cta">
                      <Icon name="signal" className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold tracking-tight text-ink">{metric.name}</p>
                      <p className="mt-1 text-sm text-ink">{formatMetricReading(metric)}</p>
                      <p className="mt-1 text-xs text-muted">
                        {planContent.metricKinds[metric.kind]}
                        {reached ? ` · ${planContent.metricReached}` : ` · ${planContent.metricShort}`}
                      </p>
                    </div>
                    {locked ? null : (
                      <button
                        type="button"
                        onClick={() => onRemove(metric.id)}
                        disabled={pending}
                        aria-label={planContent.remove}
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <CrossIcon />
                      </button>
                    )}
                  </div>
                  {locked ? null : metric.kind === "SI_NO" ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <Select
                        id={`metric-current-${metric.id}`}
                        label={planContent.metricCurrent}
                        disabled={pending}
                        className="min-w-0 max-w-full"
                        value={String(metric.currentValue)}
                        onChange={(event) => {
                          onDraft(metric.id, "currentValue", event.target.value);
                          onCommit(metric.id, "currentValue");
                        }}
                      >
                        <option value="0">{planContent.metricNo}</option>
                        <option value="1">{planContent.metricYes}</option>
                      </Select>
                      <Select
                        id={`metric-target-${metric.id}`}
                        label={planContent.metricTarget}
                        disabled={pending}
                        className="min-w-0 max-w-full"
                        value={String(metric.targetValue)}
                        onChange={(event) => {
                          onDraft(metric.id, "targetValue", event.target.value);
                          onCommit(metric.id, "targetValue");
                        }}
                      >
                        <option value="0">{planContent.metricNo}</option>
                        <option value="1">{planContent.metricYes}</option>
                      </Select>
                    </div>
                  ) : (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <Input
                        id={`metric-current-${metric.id}`}
                        label={planContent.metricCurrent}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        disabled={pending}
                        value={drafts[draftKey(metric.id, "currentValue")] ?? formatInputNumber(metric.currentValue)}
                        onChange={(event) => onNumberChange(metric.id, "currentValue", event.target.value)}
                        onBlur={(event) => onNumberBlur(metric.id, "currentValue", event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.currentTarget.blur();
                        }}
                      />
                      <Input
                        id={`metric-target-${metric.id}`}
                        label={planContent.metricTarget}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        disabled={pending}
                        value={drafts[draftKey(metric.id, "targetValue")] ?? formatInputNumber(metric.targetValue)}
                        onChange={(event) => onNumberChange(metric.id, "targetValue", event.target.value)}
                        onBlur={(event) => onNumberBlur(metric.id, "targetValue", event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.currentTarget.blur();
                        }}
                      />
                    </div>
                  )}
                  {locked ? null : (
                    <label className="mt-3 flex w-fit cursor-pointer items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        className="size-4 cursor-pointer accent-cta"
                        checked={metric.successCriterion}
                        disabled={pending}
                        onChange={(event) => onSuccess(metric.id, event.target.checked)}
                      />
                      {planContent.metricSuccess}
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}

        {formError || valueError ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {formError ?? valueError}
          </p>
        ) : null}

        {locked ? null : open ? (
          <motion.form
            onSubmit={onAdd}
            noValidate
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 flex min-w-0 flex-col gap-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Input id="metric-name" label={planContent.metricName} name="name" maxLength={120} error={fieldError} />
              <Select
                id="metric-kind"
                label={planContent.metricKind}
                name="kind"
                value={kind}
                onChange={(event) => setKind(event.target.value as MetricKind)}
              >
                {metricKinds.map((item) => (
                  <option key={item} value={item}>
                    {planContent.metricKinds[item]}
                  </option>
                ))}
              </Select>
            </div>
            {unitKinds.has(kind) ? (
              <Input id="metric-unit" label={planContent.metricUnit} name="unit" maxLength={16} placeholder="km" />
            ) : null}
            {kind === "SI_NO" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Select id="metric-current" label={planContent.metricCurrent} name="currentValue" defaultValue="0">
                  <option value="0">{planContent.metricNo}</option>
                  <option value="1">{planContent.metricYes}</option>
                </Select>
                <Select id="metric-target" label={planContent.metricTarget} name="targetValue" defaultValue="1">
                  <option value="0">{planContent.metricNo}</option>
                  <option value="1">{planContent.metricYes}</option>
                </Select>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="metric-current"
                  label={planContent.metricCurrent}
                  name="currentValue"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  defaultValue={kind === "PORCENTAJE" ? 0 : 4}
                />
                <Input
                  id="metric-target"
                  label={planContent.metricTarget}
                  name="targetValue"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  defaultValue={kind === "PORCENTAJE" ? 100 : 10}
                />
              </div>
            )}
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="successCriterion" className="size-4 cursor-pointer accent-cta" />
              {planContent.metricSuccess}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit">{planContent.addMetric}</Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setOpen(false);
                  setFieldError(undefined);
                  setValueError(undefined);
                  setKind("NUMERICA");
                }}
              >
                {planContent.cancel}
              </Button>
            </div>
          </motion.form>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-4 inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm font-medium text-cta transition-colors duration-200 hover:bg-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
          >
            <Icon name="signal" className="h-4 w-4" />
            {planContent.addMetric}
          </button>
        )}
      </div>
    </section>
  );
}
