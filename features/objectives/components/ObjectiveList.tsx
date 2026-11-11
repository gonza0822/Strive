"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { HealthNote } from "@/features/plan/components/HealthNote";
import { planContent } from "@/lib/content/plan";
import { objectiveContent } from "@/lib/content/objectives";
import type { ObjectiveListItem } from "@/lib/services/objectiveService";
import { objectiveStatusLabel, objectiveStatusTone } from "@/features/objectives/lib/objectiveStatus";
import { objectiveStatuses, type ObjectiveStatus } from "@/lib/validators/objective";
import { archiveObjectiveAction, reactivateObjectiveAction, resumeObjectiveAction } from "@/features/objectives/actions";
import { filterObjectives, targetRangeIsInvalid } from "@/features/objectives/lib/filterObjectives";
import { Icon } from "@/components/layout/Icon";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/utils/cn";

interface ObjectiveListProps {
  objectives: ObjectiveListItem[];
}

/** Formats a YYYY-MM-DD value for the list, without shifting the calendar day. */
function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Fills the task-count line shown beside the progress bar. */
function formatTasksDone(done: number, total: number): string {
  return objectiveContent.filters.tasksDone
    .replace("{done}", String(done))
    .replace("{total}", String(total));
}

/** Status as a pill. A partial close says Cerrado, not Completado. */
function StatusBadge({ status, finished }: { status: ObjectiveStatus; finished: boolean }) {
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", objectiveStatusTone(status, finished))}>
      {objectiveStatusLabel(status, finished)}
    </span>
  );
}

/** One objective card: identity, date, progress and the plan action. */
function ObjectiveRow({
  objective,
  confirming,
  onAskArchive,
  onCancelArchive,
  onArchive,
  onReactivate,
  onResume,
}: {
  objective: ObjectiveListItem;
  confirming: boolean;
  onAskArchive: () => void;
  onCancelArchive: () => void;
  onArchive: () => void;
  onReactivate: () => void;
  onResume: () => void;
}) {
  const progress = objective.progress;
  const archived = objective.status === "ARCHIVADO";
  const cancelled = objective.status === "CANCELADO";

  return (
    <li className="rounded-2xl border border-border bg-surface p-5 shadow-[0_4px_16px_rgba(21,35,62,0.02)] sm:p-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span className="flex size-[52px] shrink-0 items-center justify-center rounded-[14px] bg-wash text-cta">
            <Icon name="flag" className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              <Link
                href={`/objetivos/${objective.id}`}
                className="cursor-pointer rounded-sm hover:text-cta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
              >
                {objective.name}
              </Link>
            </h2>
            <p className="mt-2 text-xs text-muted">
              {objective.categoryName} · {objectiveContent.priorities[objective.priority]}
            </p>
          </div>
        </div>
        <div className="lg:w-40">
          <p className="text-[11px] text-muted uppercase">{objectiveContent.targetDateLabel}</p>
          <p className="mt-1 text-[13px] text-ink">{formatDate(objective.targetDate)}</p>
        </div>
        <div className="lg:w-44">
          {progress ? (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <p className={cn("text-lg tabular-nums", progress.percent > 0 ? "text-cta" : "text-muted")}>
                  {progress.percent}%
                </p>
                <p className="text-xs text-muted">{formatTasksDone(progress.done, progress.total)}</p>
              </div>
              <div
                className="mt-2 h-[5px] overflow-hidden rounded-full bg-[#eff2f7]"
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={planContent.progress}
              >
                <div
                  className="h-full w-full origin-left rounded-full bg-cta"
                  style={{ transform: `scaleX(${progress.percent / 100})` }}
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">{planContent.noTasks}</p>
          )}
        </div>
      </div>
      {objective.health ? (
        <div className="mt-4">
          <HealthNote snapshot={objective.health} paused={objective.status === "PAUSADO"} />
        </div>
      ) : null}
      <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <StatusBadge status={objective.status} finished={objective.finished} />
          {archived ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs text-muted">{objectiveContent.savedPlan}</p>
              <button
                type="button"
                onClick={onReactivate}
                className="cursor-pointer rounded-sm text-xs font-semibold text-cta hover:text-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
              >
                {planContent.reactivate}
              </button>
            </div>
          ) : confirming ? (
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">{objectiveContent.archiveConfirm}</p>
              <p className="mt-1 text-xs text-muted">{objectiveContent.archiveConfirmBody}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onArchive}
                  className="inline-flex h-8 cursor-pointer items-center rounded-md bg-cta px-3 text-xs font-semibold text-white hover:bg-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
                >
                  {objectiveContent.archiveYes}
                </button>
                <button
                  type="button"
                  onClick={onCancelArchive}
                  className="inline-flex h-8 cursor-pointer items-center rounded-md border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
                >
                  {objectiveContent.archiveBack}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              <Link
                href={`/objetivos/${objective.id}/editar`}
                className="cursor-pointer rounded-sm hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
              >
                {objectiveContent.editButton}
              </Link>
              {cancelled ? (
                <>
                  <span aria-hidden>·</span>
                  <button
                    type="button"
                    onClick={onResume}
                    className="cursor-pointer rounded-sm font-semibold text-cta hover:text-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
                  >
                    {objectiveContent.resumeButton}
                  </button>
                </>
              ) : null}
              <span aria-hidden>·</span>
              <button
                type="button"
                onClick={onAskArchive}
                className="cursor-pointer rounded-sm hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
              >
                {objectiveContent.archiveButton}
              </button>
            </div>
          )}
        </div>
        <Link
          href={`/objetivos/${objective.id}`}
          className="inline-flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 self-stretch rounded-lg border border-border bg-surface px-[18px] text-sm font-semibold text-ink transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta sm:w-auto sm:self-start"
        >
          <Icon name="arrowRight" className="h-[18px] w-[18px]" />
          {planContent.openPlan}
        </Link>
      </div>
    </li>
  );
}

/** Objective cards with tabs, search and the extra filters. */
export function ObjectiveList({ objectives }: ObjectiveListProps) {
  const [rows, setRows] = useState(objectives);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ObjectiveStatus | "">("");
  const [category, setCategory] = useState("");
  const [targetFrom, setTargetFrom] = useState("");
  const [targetTo, setTargetTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const rowsRef = useRef(objectives);
  const tickets = useRef(new Map<string, number>());
  const pending = useRef(0);
  const signature = objectives.map((objective) => `${objective.id}:${objective.status}`).join("|");

  useEffect(() => {
    if (pending.current > 0) return;
    rowsRef.current = objectives;
    setRows(objectives);
  }, [signature, objectives]);

  /** Paints the next status, then restores the list if that save is still the latest and fails. */
  function applyStatus(
    id: string,
    next: ObjectiveStatus,
    save: () => Promise<boolean>,
    failure: string,
  ) {
    const ticket = (tickets.current.get(id) ?? 0) + 1;
    tickets.current.set(id, ticket);
    const previous = rowsRef.current;
    const updated = previous.map((row) => (row.id === id ? { ...row, status: next } : row));
    rowsRef.current = updated;
    setRows(updated);
    setConfirmId(null);
    setActionError(null);
    pending.current += 1;
    void save()
      .then((saved) => {
        if (tickets.current.get(id) !== ticket) return;
        if (!saved) {
          rowsRef.current = previous;
          setRows(previous);
          setActionError(failure);
        }
      })
      .finally(() => {
        pending.current -= 1;
      });
  }

  const categories = useMemo(() => {
    return [...new Set(rows.map((objective) => objective.categoryName).filter(Boolean))].sort(
      (left, right) => left.localeCompare(right, "es"),
    );
  }, [rows]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      active: rows.filter((objective) => objective.status === "ACTIVO").length,
      archived: rows.filter((objective) => objective.status === "ARCHIVADO").length,
    }),
    [rows],
  );

  const dateError = targetRangeIsInvalid(targetFrom, targetTo)
    ? objectiveContent.filters.dateOrder
    : undefined;
  const dateFilterOn = Boolean(targetFrom || targetTo);
  const filtersActive = Boolean(query.trim() || status || category || dateFilterOn);
  const visible = filterObjectives(rows, { query, status, category, targetFrom, targetTo });
  const tabOnly = !query.trim() && !category && !dateFilterOn;
  const emptyTitle =
    tabOnly && status === "ACTIVO"
      ? objectiveContent.emptyActiveTitle
      : tabOnly && status === "ARCHIVADO"
        ? objectiveContent.emptyArchivedTitle
        : objectiveContent.filters.noMatchesTitle;
  const emptyBody =
    tabOnly && status === "ACTIVO"
      ? objectiveContent.emptyActiveBody
      : tabOnly && status === "ARCHIVADO"
        ? objectiveContent.emptyArchivedBody
        : objectiveContent.filters.noMatchesBody;

  const tabs = [
    { id: "" as const, label: objectiveContent.filters.tabAll, count: counts.all },
    { id: "ACTIVO" as const, label: objectiveContent.filters.tabActive, count: counts.active },
    { id: "ARCHIVADO" as const, label: objectiveContent.filters.tabArchived, count: counts.archived },
  ];

  /** Clears every filter so the full list comes back. */
  function clearFilters() {
    setQuery("");
    setStatus("");
    setCategory("");
    setTargetFrom("");
    setTargetTo("");
  }

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex w-full flex-wrap gap-1 rounded-[10px] bg-[#eff2f7] p-1 lg:w-fit">
          {tabs.map((tab) => {
            const active = status === tab.id;
            return (
              <button
                key={tab.label}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(tab.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-md px-3.5 py-2.5 text-[13px] font-semibold transition-colors duration-200",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
                  active ? "bg-surface text-cta" : "text-muted hover:text-ink",
                )}
              >
                {tab.label}
                <span className="text-[11px] font-semibold text-faint">{tab.count}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative sm:w-56">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint">
              <Icon name="search" className="h-[18px] w-[18px]" />
            </span>
            <Input
              id="objective-search"
              type="search"
              hideLabel
              label={objectiveContent.filters.search}
              placeholder={objectiveContent.filters.searchPlaceholder}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-11 rounded-lg py-2"
              style={{ paddingLeft: "2.5rem" }}
            />
          </div>
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="objective-extra-filters"
            onClick={() => setFiltersOpen((open) => !open)}
            className={cn(
              "inline-flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-[18px] text-sm font-semibold text-ink sm:w-auto",
              "transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
              dateFilterOn && "text-cta",
            )}
          >
            <Icon name="sliders" className="h-[18px] w-[18px]" />
            {dateFilterOn ? objectiveContent.filters.moreWithDate : objectiveContent.filters.more}
          </button>
          {filtersActive ? (
            <button
              type="button"
              onClick={clearFilters}
              className="cursor-pointer rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
            >
              {objectiveContent.filters.clear}
            </button>
          ) : null}
        </div>
      </div>

      {filtersOpen ? (
        <div id="objective-extra-filters" className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            id="objective-status-filter"
            label={objectiveContent.filters.status}
            value={status}
            onChange={(event) => setStatus(event.target.value as ObjectiveStatus | "")}
          >
            <option value="">{objectiveContent.filters.statusAll}</option>
            {objectiveStatuses.map((item) => (
              <option key={item} value={item}>
                {objectiveContent.statuses[item]}
              </option>
            ))}
          </Select>
          <Select
            id="objective-category-filter"
            label={objectiveContent.filters.category}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">{objectiveContent.filters.categoryAll}</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
          <Input
            id="objective-date-from"
            type="date"
            label={objectiveContent.filters.dateFrom}
            value={targetFrom}
            max={targetTo || undefined}
            onChange={(event) => setTargetFrom(event.target.value)}
          />
          <Input
            id="objective-date-to"
            type="date"
            label={objectiveContent.filters.dateTo}
            value={targetTo}
            min={targetFrom || undefined}
            error={dateError}
            onChange={(event) => setTargetTo(event.target.value)}
          />
        </div>
      ) : null}

      {actionError ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {actionError}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <div className="mt-8 border-t border-border py-8">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{emptyTitle}</h2>
          <p className="mt-2 max-w-prose text-sm leading-6 text-muted">{emptyBody}</p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {visible.map((objective) => (
            <ObjectiveRow
              key={objective.id}
              objective={objective}
              confirming={confirmId === objective.id}
              onAskArchive={() => setConfirmId(objective.id)}
              onCancelArchive={() => setConfirmId(null)}
              onArchive={() =>
                applyStatus(
                  objective.id,
                  "ARCHIVADO",
                  () => archiveObjectiveAction(objective.id),
                  objectiveContent.errors.archive,
                )
              }
              onReactivate={() =>
                applyStatus(
                  objective.id,
                  "ACTIVO",
                  () => reactivateObjectiveAction(objective.id),
                  objectiveContent.errors.reactivate,
                )
              }
              onResume={() =>
                applyStatus(
                  objective.id,
                  "ACTIVO",
                  () => resumeObjectiveAction(objective.id),
                  objectiveContent.errors.resume,
                )
              }
            />
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-col gap-1 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>
          {objectiveContent.showing.replace("{count}", String(visible.length))}
        </p>
        <p>{objectiveContent.archivedKeep}</p>
      </div>
    </div>
  );
}
