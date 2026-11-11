"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/components/layout/Icon";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { addResourceAction, removeResourceAction, setResourceStatusAction } from "@/features/plan/actions";
import { usePlanLocked } from "@/features/objectives/components/CloseObjective";
import { planContent } from "@/lib/content/plan";
import type { PlanRoadItem } from "@/lib/services/planService";
import type { PlanResourceView } from "@/lib/services/resourceService";
import { resourceKinds, resourceStatuses, type ResourceKind, type ResourceStatus, type ResourceTarget } from "@/lib/validators/resource";

interface PlanResourcesProps {
  objectiveId: string;
  objectiveName: string;
  items: PlanRoadItem[];
  resources: PlanResourceView[];
  locked: boolean;
}

interface PlaceOption {
  kind: ResourceTarget;
  id: string;
  name: string;
}

/** Places a resource can hang from: the objective, each stage and each task. */
function placeOptions(objectiveId: string, objectiveName: string, items: PlanRoadItem[]): PlaceOption[] {
  const places: PlaceOption[] = [{ kind: "OBJETIVO", id: objectiveId, name: objectiveName }];
  for (const item of items) {
    if (item.kind !== "stage") continue;
    places.push({ kind: "ETAPA", id: item.stage.id, name: item.stage.name });
    for (const task of item.stage.tasks) {
      places.push({ kind: "TAREA", id: task.id, name: task.name });
      for (const subtask of task.subtasks) {
        places.push({ kind: "TAREA", id: subtask.id, name: subtask.name });
      }
    }
  }
  return places;
}

/** Label for the add form, so a stage and a task with the same name stay distinct. */
function placeChoice(place: PlaceOption): string {
  if (place.kind === "OBJETIVO") return planContent.placeObjective;
  if (place.kind === "ETAPA") return planContent.placeStage.replace("{name}", place.name);
  return planContent.placeTask.replace("{name}", place.name);
}

/** Where this resource hangs, written for the person reading the list. */
function hangingLabel(resource: PlanResourceView): string {
  if (resource.targetKind === "OBJETIVO") return planContent.onObjective;
  if (resource.targetKind === "ETAPA") return planContent.onStage.replace("{name}", resource.targetName);
  return planContent.onTask.replace("{name}", resource.targetName);
}

/** Stable key so a server refresh can replace local rows only when the data changed. */
function resourceSignature(rows: PlanResourceView[]): string {
  return rows.map((row) => [row.id, row.name, row.status, row.targetKind, row.targetId].join(":")).join("|");
}

/** Splits the select value into the kind of place and its id. */
function splitPlace(value: string): { targetKind: string; targetId: string } | null {
  const index = value.indexOf(":");
  if (index <= 0) return null;
  return { targetKind: value.slice(0, index), targetId: value.slice(index + 1) };
}

/** Cross used to remove a resource. Same size as the one on a task. */
function CrossIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6 18 18M18 6 6 18" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
    </svg>
  );
}

/** What the plan needs, kept off the road so it never reads as a task. */
export function PlanResources({
  objectiveId,
  objectiveName,
  items,
  resources,
  locked: lockedFromServer,
}: PlanResourcesProps) {
  const locked = usePlanLocked(lockedFromServer);
  const places = placeOptions(objectiveId, objectiveName, items);
  const [rows, setRows] = useState(resources);
  const [open, setOpen] = useState(false);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const rowsRef = useRef(resources);
  const inflight = useRef(0);
  const tempIds = useRef(0);
  const removeTicket = useRef(0);
  const statusTicket = useRef(new Map<string, number>());
  const shouldReduceMotion = useReducedMotion();
  const signature = resourceSignature(resources);

  /** Keeps the ref and the visible list on the same rows. */
  function apply(next: PlanResourceView[]) {
    rowsRef.current = next;
    setRows(next);
  }

  useEffect(() => {
    if (inflight.current > 0) return;
    if (rowsRef.current.some((row) => row.id.startsWith("tmp-"))) return;
    rowsRef.current = resources;
    setRows(resources);
  }, [signature, resources]);

  /** Adds the resource locally, then confirms it. A failure takes the row back. */
  function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const kind = String(data.get("kind") ?? "");
    const place = splitPlace(String(data.get("place") ?? ""));
    if (!name) {
      setFieldError(planContent.validation.name);
      return;
    }
    if (name.length > 120) {
      setFieldError(planContent.validation.nameMax);
      return;
    }
    if (!place || !resourceKinds.includes(kind as ResourceKind)) return;

    const target = places.find((item) => item.kind === place.targetKind && item.id === place.targetId);
    if (!target) return;
    const tempId = `tmp-${++tempIds.current}`;
    const optimistic: PlanResourceView = {
      id: tempId,
      name,
      kind: kind as ResourceKind,
      status: "NECESARIO",
      targetKind: target.kind,
      targetId: target.id,
      targetName: target.name,
    };
    setFieldError(undefined);
    setFormError(undefined);
    setOpen(false);
    inflight.current += 1;
    apply([...rowsRef.current, optimistic]);
    void addResourceAction({
      objectiveId,
      name,
      kind,
      targetKind: target.kind,
      targetId: target.id,
    })
      .then((created) => {
        if (!created) {
          apply(rowsRef.current.filter((row) => row.id !== tempId));
          setFormError(planContent.errors.save);
          setOpen(true);
          return;
        }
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

  /** Flips the status immediately. An older reply cannot overwrite a newer choice. */
  function onStatus(resourceId: string, status: ResourceStatus) {
    const mine = (statusTicket.current.get(resourceId) ?? 0) + 1;
    statusTicket.current.set(resourceId, mine);
    const previous = rowsRef.current.find((row) => row.id === resourceId);
    if (!previous || previous.status === status) return;
    setFormError(undefined);
    inflight.current += 1;
    apply(rowsRef.current.map((row) => (row.id === resourceId ? { ...row, status } : row)));
    void setResourceStatusAction(objectiveId, resourceId, status)
      .then((saved) => {
        if (statusTicket.current.get(resourceId) !== mine) return;
        if (!saved) {
          apply(rowsRef.current.map((row) => (row.id === resourceId ? previous : row)));
          setFormError(planContent.errors.save);
        }
      })
      .catch(() => {
        if (statusTicket.current.get(resourceId) !== mine) return;
        apply(rowsRef.current.map((row) => (row.id === resourceId ? previous : row)));
        setFormError(planContent.errors.save);
      })
      .finally(() => {
        inflight.current -= 1;
      });
  }

  /** Drops the row immediately. A failed save puts that row back. */
  function onRemove(resourceId: string) {
    const mine = ++removeTicket.current;
    const previous = rowsRef.current;
    setFormError(undefined);
    inflight.current += 1;
    apply(previous.filter((row) => row.id !== resourceId));
    void removeResourceAction(objectiveId, resourceId)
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
    <section className="w-full min-w-0" aria-labelledby="plan-resources-title">
      <h2 id="plan-resources-title" className="text-[1.4rem] font-semibold text-ink">
        {planContent.resourcesTitle}
      </h2>
      <p className="mt-2 text-[13px] leading-6 text-muted">{planContent.resourcesLead}</p>
      <div className="mt-6 w-full min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-6">
        {rows.length === 0 ? <p className="text-sm text-muted">{planContent.resourcesEmpty}</p> : null}
        {rows.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {rows.map((resource) => {
              const pending = resource.id.startsWith("tmp-");
              return (
              <li key={resource.id} className="min-w-0 rounded-lg border border-border bg-wash px-4 py-4">
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-cta">
                      <Icon name="box" className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold tracking-tight text-ink">{resource.name}</p>
                      <p className="mt-1 truncate text-xs text-muted">
                        {planContent.resourceKinds[resource.kind]}
                        <span aria-hidden> · </span>
                        {hangingLabel(resource)}
                      </p>
                    </div>
                  </div>
                  {locked ? (
                    <p className="text-sm text-ink">{planContent.resourceStatuses[resource.status]}</p>
                  ) : (
                    <div className="flex w-full min-w-0 items-center gap-2 sm:w-56">
                      <Select
                        id={`resource-status-${resource.id}`}
                        label={planContent.resourceStatus}
                        hideLabel
                        disabled={pending}
                        className="min-w-0 max-w-full disabled:cursor-not-allowed"
                        value={resource.status}
                        onChange={(event) => onStatus(resource.id, event.target.value as ResourceStatus)}
                      >
                        {resourceStatuses.map((status) => (
                          <option key={status} value={status}>
                            {planContent.resourceStatuses[status]}
                          </option>
                        ))}
                      </Select>
                      <button
                        type="button"
                        onClick={() => onRemove(resource.id)}
                        disabled={pending}
                        aria-label={planContent.remove}
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <CrossIcon />
                      </button>
                    </div>
                  )}
                </div>
              </li>
              );
            })}
          </ul>
        ) : null}

        {formError ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {formError}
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
              <Input
                id="resource-name"
                label={planContent.resourceName}
                name="name"
                maxLength={120}
                error={fieldError}
              />
              <Select id="resource-kind" label={planContent.resourceKind} name="kind" defaultValue="HERRAMIENTA">
                {resourceKinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {planContent.resourceKinds[kind]}
                  </option>
                ))}
              </Select>
            </div>
            <Select
              id="resource-place"
              label={planContent.resourcePlace}
              name="place"
              defaultValue={`OBJETIVO:${objectiveId}`}
              className="min-w-0 max-w-full"
            >
              {places.map((place) => (
                <option key={`${place.kind}:${place.id}`} value={`${place.kind}:${place.id}`}>
                  {placeChoice(place)}
                </option>
              ))}
            </Select>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit">{planContent.addResource}</Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setOpen(false);
                  setFieldError(undefined);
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
            <Icon name="box" className="h-4 w-4" />
            {planContent.addResource}
          </button>
        )}
      </div>
    </section>
  );
}
