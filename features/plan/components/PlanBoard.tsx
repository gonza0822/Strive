"use client";

import { useActionState, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion, useReducedMotion } from "framer-motion";
import { planContent } from "@/lib/content/plan";
import { publishOverdueMilestones, publishPlanProgress } from "@/features/plan/components/LiveGoalProgress";
import { publishCloseGap, usePlanLocked } from "@/features/objectives/components/CloseObjective";
import { announceHistory, dropHistoryLine } from "@/features/plan/components/PlanHistory";
import type {
  MilestoneViewStatus,
  PlanMilestoneView,
  PlanRoadItem,
  PlanStageView,
  PlanTaskView,
} from "@/lib/services/planService";
import {
  addMilestoneAction,
  addStageAction,
  addTaskAction,
  addTaskDependencyAction,
  removeMilestoneAction,
  removeStageAction,
  removeTaskAction,
  removeTaskDependencyAction,
  reorderRoadAction,
  reorderTasksAction,
  setMilestoneStatusAction,
  setTaskStatusAction,
  setTaskWeightAction,
  type NameFormState,
} from "@/features/plan/actions";
import { Icon } from "@/components/layout/Icon";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils/cn";

interface PlanBoardProps {
  objectiveId: string;
  items: PlanRoadItem[];
  locked?: boolean;
}

/** Calendar day in Argentina, same day the health comparison uses. */
function todayCalendar(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
}

/** Repaints a milestone after a status or date change, without touching task progress. */
function paintMilestone(
  milestone: PlanMilestoneView,
  stored: "PENDIENTE" | "ALCANZADO" | "CANCELADO",
  targetDate: string | null,
): PlanMilestoneView {
  const overdue = stored === "PENDIENTE" && targetDate !== null && targetDate < todayCalendar();
  const status: MilestoneViewStatus = overdue ? "ATRASADO" : stored;
  return {
    ...milestone,
    status,
    reached: stored === "ALCANZADO",
    cancelled: stored === "CANCELADO",
    targetDate,
  };
}

/** Shows a stored calendar day without shifting it. */
function formatPlanDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Short status line for a milestone. */
function milestoneStatusLabel(status: MilestoneViewStatus): string {
  if (status === "ALCANZADO") return planContent.milestoneReached;
  if (status === "ATRASADO") return planContent.milestoneOverdue;
  if (status === "CANCELADO") return planContent.milestoneCancelled;
  return planContent.milestonePending;
}

/** Cross for removing a stage or a task. */
function CrossIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6 18 18M18 6 6 18" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
    </svg>
  );
}

/** Icon button that removes a stage or a task without waiting for the server. */
function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={planContent.remove}
      className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
    >
      <CrossIcon />
    </button>
  );
}

/** Check mark for marking a task done or pending. */
function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 12.5 10 17.5 19 7"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Six-dot handle used only to reorder a task. */
function GripIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.4" />
      <circle cx="15" cy="6" r="1.4" />
      <circle cx="9" cy="12" r="1.4" />
      <circle cx="15" cy="12" r="1.4" />
      <circle cx="9" cy="18" r="1.4" />
      <circle cx="15" cy="18" r="1.4" />
    </svg>
  );
}

interface LeafProgress {
  percent: number;
  done: number;
  total: number;
}

/** Parent percent from its subtasks. A task without children keeps its own status. */
function withParentProgress(task: PlanTaskView): PlanTaskView {
  if (task.subtasks.length === 0) {
    return { ...task, progress: null, done: task.progress === null ? task.done : false };
  }
  const totalWeight = task.subtasks.reduce((sum, subtask) => sum + subtask.weight, 0);
  const doneWeight = task.subtasks.reduce(
    (sum, subtask) => sum + (subtask.done ? subtask.weight : 0),
    0,
  );
  return {
    ...task,
    progress: totalWeight === 0 ? 0 : Math.round((doneWeight / totalWeight) * 100),
    done: task.subtasks.every((subtask) => subtask.done),
  };
}

/** Flips one leaf and refreshes its parent when the leaf is a subtask. */
function toggleTask(tasks: PlanTaskView[], taskId: string): PlanTaskView[] {
  return tasks.map((task) => {
    if (task.id === taskId && task.subtasks.length === 0) return { ...task, done: !task.done };
    if (!task.subtasks.some((subtask) => subtask.id === taskId)) return task;
    return withParentProgress({
      ...task,
      subtasks: task.subtasks.map((subtask) =>
        subtask.id === taskId ? { ...subtask, done: !subtask.done } : subtask,
      ),
    });
  });
}

/** Writes a new weight on one leaf and refreshes the parent percent. */
function setLeafWeight(tasks: PlanTaskView[], taskId: string, weight: number): PlanTaskView[] {
  return tasks.map((task) => {
    if (task.id === taskId && task.subtasks.length === 0) return { ...task, weight };
    if (!task.subtasks.some((subtask) => subtask.id === taskId)) return task;
    return withParentProgress({
      ...task,
      subtasks: task.subtasks.map((subtask) => (subtask.id === taskId ? { ...subtask, weight } : subtask)),
    });
  });
}

/** Adds one predecessor without dropping the ones already shown. */
function addDependencyLink(
  tasks: PlanTaskView[],
  taskId: string,
  link: { id: string; name: string },
): PlanTaskView[] {
  return tasks.map((task) => {
    if (task.id === taskId) {
      if (task.dependsOn.some((item) => item.id === link.id)) return task;
      return { ...task, dependsOn: [...task.dependsOn, link] };
    }
    if (!task.subtasks.some((subtask) => subtask.id === taskId)) return task;
    return {
      ...task,
      subtasks: task.subtasks.map((subtask) =>
        subtask.id === taskId && !subtask.dependsOn.some((item) => item.id === link.id)
          ? { ...subtask, dependsOn: [...subtask.dependsOn, link] }
          : subtask,
      ),
    };
  });
}

/** Drops one predecessor from a task or from one of its subtasks. */
function removeDependencyLink(tasks: PlanTaskView[], taskId: string, predecessorId: string): PlanTaskView[] {
  return tasks.map((task) => {
    if (task.id === taskId) {
      return { ...task, dependsOn: task.dependsOn.filter((item) => item.id !== predecessorId) };
    }
    if (!task.subtasks.some((subtask) => subtask.id === taskId)) return task;
    return {
      ...task,
      subtasks: task.subtasks.map((subtask) =>
        subtask.id === taskId
          ? { ...subtask, dependsOn: subtask.dependsOn.filter((item) => item.id !== predecessorId) }
          : subtask,
      ),
    };
  });
}

/** Quotes task names for the block message. */
function quoteNames(names: string[]): string {
  return names.map((name) => `«${name}»`).join(" y ");
}

/** Indexes every task the plan is showing, including subtasks. */
function indexTasks(tasks: PlanTaskView[]) {
  const done = new Map<string, boolean>();
  const depends = new Map<string, { id: string; name: string }[]>();
  const names = new Map<string, string>();
  const leaves = new Set<string>();
  const visit = (task: PlanTaskView) => {
    done.set(task.id, task.done);
    names.set(task.id, task.name);
    depends.set(task.id, task.dependsOn);
    if (task.subtasks.length === 0) leaves.add(task.id);
    task.subtasks.forEach(visit);
  };
  tasks.forEach(visit);
  return { done, depends, names, leaves };
}

/** True when the predecessor already waits, directly or not, on the successor. */
function wouldCycle(
  depends: Map<string, { id: string }[]>,
  successorId: string,
  predecessorId: string,
): boolean {
  const pending = [predecessorId];
  const seen = new Set<string>();
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || seen.has(current)) continue;
    if (current === successorId) return true;
    seen.add(current);
    pending.push(...(depends.get(current) ?? []).map((item) => item.id));
  }
  return false;
}

/** Drops a task or a subtask. Removing a parent drops its subtasks with it. */
function removeTaskFromList(tasks: PlanTaskView[], taskId: string): PlanTaskView[] {
  return tasks
    .filter((task) => task.id !== taskId)
    .map((task) => withParentProgress({ ...task, subtasks: task.subtasks.filter((subtask) => subtask.id !== taskId) }));
}

/** Name of a task or subtask, used for the history line. */
function taskLabel(tasks: PlanTaskView[], taskId: string): string | null {
  for (const task of tasks) {
    if (task.id === taskId) return task.name;
    const subtask = task.subtasks.find((item) => item.id === taskId);
    if (subtask) return subtask.name;
  }
  return null;
}

/** Done flag after a toggle, so the request matches the list just painted. */
function doneFlag(tasks: PlanTaskView[], taskId: string): boolean | null {
  for (const task of tasks) {
    if (task.id === taskId) return task.done;
    const subtask = task.subtasks.find((item) => item.id === taskId);
    if (subtask) return subtask.done;
  }
  return null;
}

/** Stage percentage from the leaves currently on screen. */
function progressOfTasks(tasks: PlanTaskView[]): LeafProgress | null {
  const leaves = tasks.flatMap((task) =>
    task.subtasks.length > 0
      ? task.subtasks.map((subtask) => ({ done: subtask.done, weight: subtask.weight }))
      : [{ done: task.done, weight: task.weight }],
  );
  if (leaves.length === 0) return null;
  const totalWeight = leaves.reduce((sum, leaf) => sum + leaf.weight, 0);
  const doneWeight = leaves.reduce((sum, leaf) => sum + (leaf.done ? leaf.weight : 0), 0);
  return {
    percent: totalWeight === 0 ? 0 : Math.round((doneWeight / totalWeight) * 100),
    done: leaves.filter((leaf) => leaf.done).length,
    total: leaves.length,
  };
}

/** Plus mark for the collapsed add control. */
function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Name field that closes after the server accepts it. */
function AddNameForm({
  action,
  objectiveId,
  stageId,
  parentId,
  label,
  submitLabel,
  inputId,
  onCancel,
  onSaved,
}: {
  action: (previous: NameFormState, formData: FormData) => Promise<NameFormState>;
  objectiveId: string;
  stageId?: string;
  parentId?: string;
  label: string;
  submitLabel: string;
  inputId: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  useEffect(() => {
    document.getElementById(inputId)?.focus();
  }, [inputId]);

  useEffect(() => {
    if (state.savedAt) onSaved();
  }, [state.savedAt, onSaved]);

  return (
    <form action={formAction} noValidate className="space-y-2">
      <input type="hidden" name="objectiveId" value={objectiveId} />
      {stageId ? <input type="hidden" name="stageId" value={stageId} /> : null}
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Input id={inputId} label={label} name="name" maxLength={120} error={state.fieldError} />
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {submitLabel}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            {planContent.cancel}
          </Button>
        </div>
      </div>
      {state.formError ? (
        <p className="text-sm text-danger" role="alert">
          {state.formError}
        </p>
      ) : null}
    </form>
  );
}

/** Collapsed + that opens the name field for a stage or a task. */
function AddComposer({
  action,
  objectiveId,
  stageId,
  parentId,
  label,
  submitLabel,
  inputId,
  appearance = "icon",
}: {
  action: (previous: NameFormState, formData: FormData) => Promise<NameFormState>;
  objectiveId: string;
  stageId?: string;
  parentId?: string;
  label: string;
  submitLabel: string;
  inputId: string;
  appearance?: "icon" | "text";
}) {
  const [open, setOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) {
    return (
      <button
        type="button"
        aria-label={submitLabel}
        onClick={() => setOpen(true)}
        className={
          appearance === "text"
            ? "inline-flex h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium text-cta transition-colors duration-200 hover:bg-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
            : "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-cta transition-colors duration-200 hover:bg-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
        }
      >
        <PlusIcon />
        {appearance === "text" ? submitLabel : null}
      </button>
    );
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <AddNameForm
        action={action}
        objectiveId={objectiveId}
        stageId={stageId}
        parentId={parentId}
        label={label}
        submitLabel={submitLabel}
        inputId={inputId}
        onCancel={() => setOpen(false)}
        onSaved={() => setOpen(false)}
      />
    </motion.div>
  );
}

/** Leaf weight. The number updates the plan on blur, before the server answers. */
function WeightField({
  taskId,
  weight,
  onCommit,
}: {
  taskId: string;
  weight: number;
  onCommit: (taskId: string, weight: number) => void;
}) {
  const [value, setValue] = useState(String(weight));

  useEffect(() => {
    setValue(String(weight));
  }, [weight]);

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={`weight-${taskId}`} className="text-[11px] font-medium text-muted">
        {planContent.weight}
      </label>
      <input
        id={`weight-${taskId}`}
        inputMode="numeric"
        aria-describedby="plan-weight-hint"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={(event) => {
          const next = Number(event.currentTarget.value);
          if (!Number.isInteger(next) || next < 1 || next > 999 || next === weight) {
            setValue(String(weight));
            return;
          }
          onCommit(taskId, next);
        }}
        className="h-9 w-16 rounded-md border border-border bg-surface px-2 text-center text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
      />
    </div>
  );
}

/** Checkbox and remove for one leaf. Parents with subtasks do not use this. */
function LeafActions({
  task,
  locked,
  onToggle,
  onRemove,
  onWeight,
}: {
  task: PlanTaskView;
  locked: boolean;
  onToggle: (taskId: string) => void;
  onRemove: (taskId: string) => void;
  onWeight: (taskId: string, weight: number) => void;
}) {
  if (locked) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-[11px] text-muted">
          {planContent.weight} {task.weight}
        </span>
        <Icon name="lock" className="h-4 w-4 text-faint" />
      </div>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <WeightField taskId={task.id} weight={task.weight} onCommit={onWeight} />
      <button
        type="button"
        aria-pressed={task.done}
        aria-label={task.done ? planContent.markPending : planContent.markDone}
        onClick={() => onToggle(task.id)}
        className={cn(
          "inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors duration-200",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
          task.done
            ? "border-cta bg-cta text-white hover:bg-cta-hover"
            : "border-border bg-surface text-cta hover:bg-wash",
        )}
      >
        <CheckIcon />
      </button>
      <RemoveButton onClick={() => onRemove(task.id)} />
    </div>
  );
}

/** One top-level task. The grip reorders it; subtasks stay nested underneath. */
function TaskDependencies({
  task,
  locked,
  notice,
  choices,
  onAdd,
  onRemove,
}: {
  task: PlanTaskView;
  locked: boolean;
  notice: string | null;
  choices: { id: string; name: string }[];
  onAdd: (predecessorId: string) => void;
  onRemove: (predecessorId: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-1.5 min-w-0 max-w-full">
      {task.dependsOn.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {task.dependsOn.map((link) => (
            <li
              key={link.id}
              className="inline-flex items-center gap-1 rounded-full bg-wash px-2 py-0.5 text-[11px] font-semibold text-cta"
            >
              {planContent.afterTask.replace("{name}", link.name)}
              {locked ? null : (
                <button
                  type="button"
                  onClick={() => onRemove(link.id)}
                  aria-label={planContent.removeDependency}
                  className="cursor-pointer rounded-full text-muted hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
                >
                  <CrossIcon />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {notice ? (
        <p className="mt-1 text-xs text-danger" role="alert">
          {notice}
        </p>
      ) : null}
      {locked || choices.length === 0 ? null : (
        <div className="mt-1">
          {open ? (
            <div className="flex w-full min-w-0 items-center gap-2">
              <div className="min-w-0 flex-1 overflow-hidden">
                <select
                  aria-label={planContent.dependsOn}
                  defaultValue=""
                  onChange={(event) => {
                    const predecessorId = event.target.value;
                    if (!predecessorId) return;
                    onAdd(predecessorId);
                    setOpen(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setOpen(false);
                  }}
                  className="h-8 w-full min-w-0 max-w-full cursor-pointer rounded-lg border border-border bg-surface px-2 text-xs text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
                >
                  <option value="">{planContent.dependsOn}</option>
                  {choices.map((choice) => (
                    <option key={choice.id} value={choice.id}>
                      {choice.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={planContent.cancel}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
              >
                <CrossIcon />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="cursor-pointer text-xs font-semibold text-cta hover:text-cta-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta"
            >
              {planContent.dependsOn}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SortableTaskRow({
  task,
  objectiveId,
  stageId,
  canReorder,
  locked,
  notice,
  choicesFor,
  onToggle,
  onRemove,
  onWeight,
  onAddDependency,
  onRemoveDependency,
}: {
  task: PlanTaskView;
  objectiveId: string;
  stageId: string;
  canReorder: boolean;
  locked: boolean;
  notice: { taskId: string; text: string } | null;
  choicesFor: (taskId: string) => { id: string; name: string }[];
  onToggle: (taskId: string) => void;
  onRemove: (taskId: string) => void;
  onWeight: (taskId: string, weight: number) => void;
  onAddDependency: (taskId: string, predecessorId: string) => void;
  onRemoveDependency: (taskId: string, predecessorId: string) => void;
}) {
  const hasChildren = task.subtasks.length > 0;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canReorder,
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex flex-col gap-3 rounded-[10px] bg-background px-4 py-4",
        isDragging && "z-10 shadow-[0_16px_32px_-18px_rgba(15,23,42,0.55)]",
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {canReorder && !locked ? (
            <button
              type="button"
              aria-label={planContent.moveTask}
              className="inline-flex h-9 w-9 shrink-0 cursor-grab items-center justify-center rounded-md text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta active:cursor-grabbing"
              {...attributes}
              {...listeners}
            >
              <GripIcon />
            </button>
          ) : null}
          {locked && !hasChildren ? (
            <span className="size-[18px] shrink-0 rounded-[5px] border-[1.5px] border-[#cbd3e0] bg-surface" />
          ) : null}
          <div className="min-w-0">
            <p
              className={
                task.done
                  ? "text-sm font-medium text-muted line-through"
                  : "text-sm font-medium text-ink"
              }
            >
              {task.name}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              {hasChildren
                ? `${task.progress ?? 0}% · ${planContent.fromSubtasks}`
                : task.done
                  ? planContent.completed
                  : planContent.pending}
            </p>
            {hasChildren ? null : (
              <TaskDependencies
                task={task}
                locked={locked}
                notice={notice?.taskId === task.id ? notice.text : null}
                choices={choicesFor(task.id)}
                onAdd={(predecessorId) => onAddDependency(task.id, predecessorId)}
                onRemove={(predecessorId) => onRemoveDependency(task.id, predecessorId)}
              />
            )}
          </div>
        </div>
        {hasChildren ? (
          locked ? (
            <Icon name="lock" className="h-4 w-4 text-faint" />
          ) : (
            <RemoveButton onClick={() => onRemove(task.id)} />
          )
        ) : (
          <LeafActions
            task={task}
            locked={locked}
            onToggle={onToggle}
            onRemove={onRemove}
            onWeight={onWeight}
          />
        )}
      </div>
      {hasChildren ? (
        <ul className="space-y-2 border-l-2 border-border pl-4">
          {task.subtasks.map((subtask) => (
            <li
              key={subtask.id}
              className="flex flex-col gap-2 rounded-lg bg-surface px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p
                  className={
                    subtask.done
                      ? "text-sm font-medium text-muted line-through"
                      : "text-sm font-medium text-ink"
                  }
                >
                  {subtask.name}
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  {subtask.done ? planContent.completed : planContent.pending}
                </p>
                <TaskDependencies
                  task={subtask}
                  locked={locked}
                  notice={notice?.taskId === subtask.id ? notice.text : null}
                  choices={choicesFor(subtask.id)}
                  onAdd={(predecessorId) => onAddDependency(subtask.id, predecessorId)}
                  onRemove={(predecessorId) => onRemoveDependency(subtask.id, predecessorId)}
                />
              </div>
              <LeafActions
                task={subtask}
                locked={locked}
                onToggle={onToggle}
                onRemove={onRemove}
                onWeight={onWeight}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {locked ? null : (
        <AddComposer
          action={addTaskAction}
          objectiveId={objectiveId}
          stageId={stageId}
          parentId={task.id}
          label={planContent.subtaskName}
          submitLabel={planContent.addSubtask}
          inputId={`subtask-name-${task.id}`}
          appearance="text"
        />
      )}
    </li>
  );
}

/** Tasks of one stage, reordered by the drag handle and saved in that order. */
function SortableTaskList({
  objectiveId,
  stageId,
  tasks,
  locked,
  notice,
  choicesFor,
  onToggle,
  onRemove,
  onWeight,
  onReorder,
  onAddDependency,
  onRemoveDependency,
}: {
  objectiveId: string;
  stageId: string;
  tasks: PlanTaskView[];
  locked: boolean;
  notice: { taskId: string; text: string } | null;
  choicesFor: (taskId: string) => { id: string; name: string }[];
  onToggle: (taskId: string) => void;
  onRemove: (taskId: string) => void;
  onWeight: (taskId: string, weight: number) => void;
  onReorder: (tasks: PlanTaskView[]) => void;
  onAddDependency: (taskId: string, predecessorId: string) => void;
  onRemoveDependency: (taskId: string, predecessorId: string) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** Paints the new order immediately. The parent reverts it if the server rejects it. */
  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = tasks.findIndex((task) => task.id === active.id);
    const newIndex = tasks.findIndex((task) => task.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(arrayMove(tasks, oldIndex, newIndex));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <ul className="mt-4 space-y-3 border-t border-border pt-4">
          {tasks.map((task) => (
            <SortableTaskRow
              key={task.id}
              task={task}
              objectiveId={objectiveId}
              stageId={stageId}
              canReorder={tasks.length > 1 && !locked}
              locked={locked}
              notice={notice}
              choicesFor={choicesFor}
              onToggle={onToggle}
              onRemove={onRemove}
              onWeight={onWeight}
              onAddDependency={onAddDependency}
              onRemoveDependency={onRemoveDependency}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

/** One stage. Ticks, crosses and order change on screen before the database answers. */
function StageCard({
  objectiveId,
  stage,
  index,
  locked,
  handle,
  onRemoveStage,
  onTasks,
  blockReason,
  choicesFor,
}: {
  objectiveId: string;
  stage: PlanStageView;
  index: number;
  locked: boolean;
  handle?: ReactNode;
  onRemoveStage: (stageId: string) => void;
  onTasks: (stageId: string, tasks: PlanTaskView[] | null, token?: number) => number;
  blockReason: (taskId: string, nextDone: boolean, stageTasks: PlanTaskView[]) => string | null;
  choicesFor: (taskId: string, stageTasks: PlanTaskView[]) => { id: string; name: string }[];
}) {
  const [tasks, setTasks] = useState(stage.tasks);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ taskId: string; text: string } | null>(null);
  const tasksRef = useRef(stage.tasks);
  const generation = useRef(0);
  const inflight = useRef(0);

  useEffect(() => {
    if (inflight.current === 0) {
      tasksRef.current = stage.tasks;
      setTasks(stage.tasks);
    }
  }, [stage.tasks]);

  useEffect(() => {
    const token = onTasks(stage.id, tasks);
    return () => {
      onTasks(stage.id, null, token);
    };
  }, [onTasks, stage.id, tasks]);

  /** Paints the next list now and restores it when that save is the latest one and fails. */
  function apply(next: PlanTaskView[], save: () => Promise<boolean>) {
    const ticket = generation.current + 1;
    generation.current = ticket;
    const previous = tasksRef.current;
    tasksRef.current = next;
    onTasks(stage.id, next);
    inflight.current += 1;
    setError(null);
    setTasks(next);
    void save().then((saved) => {
      inflight.current = Math.max(0, inflight.current - 1);
      if (ticket !== generation.current) return;
      if (!saved) {
        tasksRef.current = previous;
        onTasks(stage.id, previous);
        setTasks(previous);
        setError(planContent.errors.save);
      }
    });
  }

  /** Flips a leaf on screen, then stores that status. A blocked task stays as it is. */
  function onToggle(taskId: string) {
    if (!isStoredId(taskId)) return;
    const next = toggleTask(tasksRef.current, taskId);
    const nextDone = doneFlag(next, taskId);
    if (nextDone === null) return;
    const reason = blockReason(taskId, nextDone, tasksRef.current);
    if (reason) {
      setNotice({ taskId, text: reason });
      return;
    }
    setNotice(null);
    const label = taskLabel(tasksRef.current, taskId);
    const historyId = label
      ? announceHistory(nextDone ? "TAREA_COMPLETADA" : "TAREA_REABIERTA", label)
      : null;
    apply(next, async () => {
      const saved = await setTaskStatusAction(objectiveId, taskId, nextDone ? "COMPLETADA" : "PENDIENTE");
      if (!saved && historyId) dropHistoryLine(historyId);
      return saved;
    });
  }

  /** Shows the new link immediately, then stores it. */
  function onAddDependency(taskId: string, predecessorId: string) {
    const choice = choicesFor(taskId, tasksRef.current).find((item) => item.id === predecessorId);
    if (!choice) return;
    setNotice(null);
    apply(addDependencyLink(tasksRef.current, taskId, choice), () =>
      addTaskDependencyAction(objectiveId, taskId, predecessorId),
    );
  }

  /** Hides a link immediately, then deletes it. */
  function onRemoveDependency(taskId: string, predecessorId: string) {
    setNotice(null);
    apply(removeDependencyLink(tasksRef.current, taskId, predecessorId), () =>
      removeTaskDependencyAction(objectiveId, taskId, predecessorId),
    );
  }

  /** Drops a task on screen, then deletes it. */
  function onRemove(taskId: string) {
    if (!isStoredId(taskId)) return;
    apply(removeTaskFromList(tasksRef.current, taskId), () => removeTaskAction(objectiveId, taskId));
  }

  /** Shows the new weight in the percent, then stores it. */
  function onWeight(taskId: string, weight: number) {
    if (!isStoredId(taskId)) return;
    apply(setLeafWeight(tasksRef.current, taskId, weight), () => setTaskWeightAction(objectiveId, taskId, weight));
  }

  /** Reorders on screen, then stores the new order. */
  function onReorder(next: PlanTaskView[]) {
    if (next.some((task) => !isStoredId(task.id))) return;
    apply(next, () => reorderTasksAction(objectiveId, stage.id, next.map((task) => task.id)));
  }

  const progress = progressOfTasks(tasks);

  return (
    <div className="w-full min-w-0 rounded-2xl border border-border bg-surface p-6 shadow-[0_4px_16px_rgba(21,35,62,0.02)] sm:p-7">
      <div className="flex items-start gap-3">
        {handle}
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-wash text-[13px] font-bold text-cta">
          {String(index + 1).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold tracking-tight text-ink">{stage.name}</h3>
          <p className="mt-1 text-xs text-muted">
            {progress
              ? planContent.stepProgress
                  .replace("{percent}", String(progress.percent))
                  .replace("{done}", String(progress.done))
                  .replace("{total}", String(progress.total))
              : planContent.stageEmpty}
          </p>
          {error ? (
            <p className="mt-1 text-xs text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        {locked ? null : <RemoveButton onClick={() => onRemoveStage(stage.id)} />}
      </div>

      {tasks.length > 0 ? (
        <div className="mt-6 border-l-2 border-border pl-4">
          <SortableTaskList
            objectiveId={objectiveId}
            stageId={stage.id}
            tasks={tasks}
            locked={locked}
            notice={notice}
            choicesFor={(taskId) => choicesFor(taskId, tasks)}
            onToggle={onToggle}
            onRemove={onRemove}
            onWeight={onWeight}
            onReorder={onReorder}
            onAddDependency={onAddDependency}
            onRemoveDependency={onRemoveDependency}
          />
        </div>
      ) : null}

      <div className="mt-4 pl-4">
        {locked ? (
          <p className="inline-flex items-center gap-2 text-xs text-faint">
            <Icon name="plus" className="h-4 w-4" />
            {planContent.addTask}
          </p>
        ) : (
          <AddComposer
            action={addTaskAction}
            objectiveId={objectiveId}
            stageId={stage.id}
            label={planContent.taskName}
            submitLabel={planContent.addTask}
            inputId={`task-name-${stage.id}`}
          />
        )}
      </div>
    </div>
  );
}

/** One milestone. Reaching it does not change the percentage. */
function MilestoneCard({
  milestone,
  locked,
  handle,
  onStatus,
  onRemove,
}: {
  milestone: PlanMilestoneView;
  locked: boolean;
  handle?: ReactNode;
  onStatus: (milestoneId: string, status: "PENDIENTE" | "ALCANZADO" | "CANCELADO") => void;
  onRemove: (milestoneId: string) => void;
}) {
  return (
    <div className="rounded-lg border border-border bg-wash px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        {handle}
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-cta">
          <Icon name="flag" className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3
            className={
              milestone.reached
                ? "text-base font-semibold tracking-tight text-muted line-through"
                : "text-base font-semibold tracking-tight text-ink"
            }
          >
            {milestone.name}
          </h3>
          <p className="mt-1 text-xs text-muted">
            {milestone.targetDate
              ? `${milestoneStatusLabel(milestone.status)} · ${formatPlanDate(milestone.targetDate)}`
              : milestoneStatusLabel(milestone.status)}
          </p>
        </div>
        {locked ? null : (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-pressed={milestone.reached}
              aria-label={milestone.reached ? planContent.markPending : planContent.markReached}
              onClick={() => onStatus(milestone.id, milestone.reached ? "PENDIENTE" : "ALCANZADO")}
              className={cn(
                "inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors duration-200",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta",
                milestone.reached
                  ? "border-cta bg-cta text-white hover:bg-cta-hover"
                  : "border-border bg-surface text-cta hover:bg-wash",
              )}
            >
              <CheckIcon />
            </button>
            <RemoveButton onClick={() => onRemove(milestone.id)} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Name and position for a new milestone. It closes after the server accepts it. */
function AddMilestoneComposer({ objectiveId, items }: { objectiveId: string; items: PlanRoadItem[] }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(addMilestoneAction, {});
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (state.savedAt) setOpen(false);
  }, [state.savedAt]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm font-medium text-cta transition-colors duration-200 hover:bg-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
      >
        <Icon name="flag" className="h-4 w-4" />
        {planContent.addMilestone}
      </button>
    );
  }

  return (
    <motion.form
      action={formAction}
      noValidate
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="min-w-0 flex-1 space-y-2"
    >
      <input type="hidden" name="objectiveId" value={objectiveId} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Input id="milestone-name" label={planContent.milestoneName} name="name" maxLength={120} error={state.fieldError} />
        </div>
        <div className="min-w-0 sm:w-44">
          <Input id="milestone-date" label={planContent.milestoneDate} name="targetDate" type="date" error={state.dateError} />
        </div>
        <div className="min-w-0 sm:w-56">
          <label htmlFor="milestone-after" className="mb-1.5 block text-sm font-medium text-ink">
            {planContent.placeAfter}
          </label>
          <select
            id="milestone-after"
            name="afterId"
            defaultValue="end"
            className="h-[42px] w-full cursor-pointer rounded-md border border-border bg-surface px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
          >
            <option value="start">{planContent.placeStart}</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kind === "stage" ? item.stage.name : item.milestone.name}
              </option>
            ))}
            <option value="end">{planContent.placeEnd}</option>
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {planContent.addMilestone}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {planContent.cancel}
          </Button>
        </div>
      </div>
      {state.formError ? (
        <p className="text-sm text-danger" role="alert">
          {state.formError}
        </p>
      ) : null}
    </motion.form>
  );
}

/** One road row. The handle moves the stage or the milestone; tasks keep their own handle. */
function SortableRoadRow({
  id,
  disabled,
  children,
}: {
  id: string;
  disabled: boolean;
  children: (handle: ReactNode) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });
  const handle = disabled ? undefined : (
    <button
      type="button"
      aria-label={planContent.moveItem}
      className="inline-flex h-9 w-9 shrink-0 cursor-grab items-center justify-center rounded-md text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta active:cursor-grabbing"
      {...attributes}
      {...listeners}
    >
      <GripIcon />
    </button>
  );

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "relative z-10" : undefined}
    >
      {children(handle)}
    </li>
  );
}

/** Saved rows use a database id. A proposal preview must not be written. */
function isStoredId(id: string): boolean {
  return /^[a-f\d]{24}$/i.test(id);
}

/** Leaf tasks the close banner watches. A parent is open only through its subtasks. */
function openLeaves(tasks: PlanTaskView[]): { name: string; done: boolean }[] {
  const leaves: { name: string; done: boolean }[] = [];
  for (const task of tasks) {
    if (task.subtasks.length === 0) leaves.push({ name: task.name, done: task.done });
    else for (const subtask of task.subtasks) leaves.push({ name: subtask.name, done: subtask.done });
  }
  return leaves;
}

/** Stages, milestones and tasks of one objective. A milestone does not change the percentage. */
export function PlanBoard({ objectiveId, items = [], locked = false }: PlanBoardProps) {
  const planLocked = usePlanLocked(locked);
  const [road, setRoad] = useState(items);
  const [taskVersion, setTaskVersion] = useState(0);
  const reportedTasks = useRef(new Map<string, PlanTaskView[]>());
  const reportTokens = useRef(new Map<string, number>());
  const reportSerial = useRef(0);
  const roadRef = useRef(items);
  const [roadError, setRoadError] = useState<string | null>(null);
  const generation = useRef(0);
  const inflight = useRef(0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** Tasks of every stage. A stage that has not reported yet keeps the saved list. */
  function tasksOnRoad(overrideStageId?: string, overrideTasks?: PlanTaskView[]): PlanTaskView[] {
    const tasks: PlanTaskView[] = [];
    for (const item of roadRef.current) {
      if (item.kind !== "stage") continue;
      if (overrideStageId === item.stage.id && overrideTasks) tasks.push(...overrideTasks);
      else tasks.push(...(reportedTasks.current.get(item.stage.id) ?? item.stage.tasks));
    }
    return tasks;
  }

  /** Publishes the goal percentage and the close gap from every stage on the road. */
  const publishFromRoad = useCallback(() => {
    const visible = tasksOnRoad();
    publishPlanProgress(progressOfTasks(visible));
    publishCloseGap(
      openLeaves(visible),
      roadRef.current.flatMap((item) =>
        item.kind === "milestone"
          ? [{ name: item.milestone.name, reached: item.milestone.reached, cancelled: item.milestone.cancelled }]
          : [],
      ),
    );
  }, []);

  /** Stores one stage's list and refreshes the goal percentage. A stale unregister is ignored. */
  const onTasks = useCallback((stageId: string, tasks: PlanTaskView[] | null, token?: number): number => {
    if (tasks === null) {
      if (token === undefined || reportTokens.current.get(stageId) !== token) return -1;
      reportTokens.current.delete(stageId);
      reportedTasks.current.delete(stageId);
    } else {
      const next = reportSerial.current + 1;
      reportSerial.current = next;
      reportTokens.current.set(stageId, next);
      reportedTasks.current.set(stageId, tasks);
      token = next;
    }
    setTaskVersion((value) => value + 1);
    publishFromRoad();
    return token ?? -1;
  }, [publishFromRoad]);

  /** Reads every stage, keeping this stage's list from the click that is in flight. */
  function snapshot(stageId: string, stageTasks: PlanTaskView[]) {
    return indexTasks(tasksOnRoad(stageId, stageTasks));
  }

  /** Explains why a tick must stay put. Empty when the change is allowed. */
  function dependencyBlock(stageId: string, taskId: string, nextDone: boolean, stageTasks: PlanTaskView[]) {
    const { done, depends, names } = snapshot(stageId, stageTasks);
    if (nextDone) {
      const waiting = (depends.get(taskId) ?? []).filter((item) => done.get(item.id) !== true);
      if (waiting.length === 0) return null;
      return planContent.blocked.replace("{names}", quoteNames(waiting.map((item) => item.name)));
    }
    const finished = [...depends.entries()]
      .filter(([id, links]) => links.some((link) => link.id === taskId) && done.get(id) === true)
      .map(([id]) => names.get(id) ?? "")
      .filter((name) => name.length > 0);
    if (finished.length === 0) return null;
    return planContent.reopenBlocked.replace("{names}", quoteNames(finished));
  }

  /** Other leaves this task can wait for, skipping ones that would loop. */
  function dependencyChoices(stageId: string, taskId: string, stageTasks: PlanTaskView[]) {
    void taskVersion;
    const { depends, names, leaves } = snapshot(stageId, stageTasks);
    const already = new Set((depends.get(taskId) ?? []).map((item) => item.id));
    const choices: { id: string; name: string }[] = [];
    for (const id of leaves) {
      if (id === taskId || already.has(id)) continue;
      if (wouldCycle(depends, taskId, id)) continue;
      const name = names.get(id);
      if (name) choices.push({ id, name });
    }
    return choices.sort((left, right) => left.name.localeCompare(right.name, "es"));
  }

  useEffect(() => {
    if (inflight.current === 0) {
      roadRef.current = items;
      setRoad(items);
    }
  }, [items]);

  useEffect(() => {
    const overdue = road.filter(
      (item) => item.kind === "milestone" && item.milestone.status === "ATRASADO",
    ).length;
    publishOverdueMilestones(overdue);
    publishFromRoad();
  }, [publishFromRoad, road]);

  /** Paints the next road now and restores it when that save is the latest one and fails. */
  function applyRoad(next: PlanRoadItem[], save: () => Promise<boolean>) {
    const ticket = generation.current + 1;
    generation.current = ticket;
    const previous = roadRef.current;
    roadRef.current = next;
    inflight.current += 1;
    setRoadError(null);
    setRoad(next);
    void save().then((saved) => {
      inflight.current = Math.max(0, inflight.current - 1);
      if (ticket !== generation.current) return;
      if (!saved) {
        roadRef.current = previous;
        setRoad(previous);
        setRoadError(planContent.errors.save);
      }
    });
  }

  /** Hides a stage immediately and puts it back if the delete is rejected. */
  function onRemoveStage(stageId: string) {
    if (!isStoredId(stageId)) return;
    applyRoad(
      roadRef.current.filter((item) => item.kind !== "stage" || item.stage.id !== stageId),
      () => removeStageAction(objectiveId, stageId),
    );
  }

  /** Hides a milestone immediately and puts it back if the delete is rejected. */
  function onRemoveMilestone(milestoneId: string) {
    if (!isStoredId(milestoneId)) return;
    applyRoad(
      roadRef.current.filter((item) => item.kind !== "milestone" || item.milestone.id !== milestoneId),
      () => removeMilestoneAction(objectiveId, milestoneId),
    );
  }

  /** Shows the new milestone status before the server answers. */
  function onMilestoneStatus(milestoneId: string, status: "PENDIENTE" | "ALCANZADO" | "CANCELADO") {
    if (!isStoredId(milestoneId)) return;
    applyRoad(
      roadRef.current.map((item) =>
        item.kind === "milestone" && item.milestone.id === milestoneId
          ? { ...item, milestone: paintMilestone(item.milestone, status, item.milestone.targetDate) }
          : item,
      ),
      () => setMilestoneStatusAction(objectiveId, milestoneId, status),
    );
  }

  /** Reorders the road on screen, then stores that order. */
  function onRoadReorder(next: PlanRoadItem[]) {
    if (next.some((item) => !isStoredId(item.id))) return;
    applyRoad(next, () => reorderRoadAction(objectiveId, next.map((item) => item.id)));
  }

  /** Paints the dropped order. Tasks inside a stage are not part of this drag. */
  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = roadRef.current.findIndex((item) => item.id === active.id);
    const newIndex = roadRef.current.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onRoadReorder(arrayMove(roadRef.current, oldIndex, newIndex));
  }

  const stageNumbers = new Map<string, number>();
  let stageCountOnRoad = 0;
  for (const item of road) {
    if (item.kind !== "stage") continue;
    stageCountOnRoad += 1;
    stageNumbers.set(item.id, stageCountOnRoad);
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      {planLocked ? null : (
        <p id="plan-weight-hint" className="text-xs text-muted">
          {planContent.weightHint}
        </p>
      )}
      {roadError ? (
        <p className="text-sm text-danger" role="alert">
          {roadError}
        </p>
      ) : null}
      {road.length === 0 ? (
        <section className="rounded-lg border border-border bg-surface px-5 py-8 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.45)] sm:px-6">
          <span className="mb-4 block h-1 w-10 rounded-full bg-cta" aria-hidden />
          <h3 className="text-lg font-semibold tracking-tight text-ink">{planContent.emptyTitle}</h3>
          <p className="mt-2 max-w-prose text-sm leading-6 text-primary/80">{planContent.emptyBody}</p>
        </section>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={road.map((item) => item.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-3">
              {road.map((item) => {
                const number = stageNumbers.get(item.id) ?? 1;
                return (
                  <SortableRoadRow key={item.id} id={item.id} disabled={planLocked || road.length < 2}>
                    {(handle) =>
                      item.kind === "stage" ? (
                        <StageCard
                          objectiveId={objectiveId}
                          stage={item.stage}
                          index={number - 1}
                          locked={planLocked}
                          handle={handle}
                          onRemoveStage={onRemoveStage}
                          onTasks={onTasks}
                          blockReason={(taskId, nextDone, stageTasks) =>
                            dependencyBlock(item.stage.id, taskId, nextDone, stageTasks)
                          }
                          choicesFor={(taskId, stageTasks) => dependencyChoices(item.stage.id, taskId, stageTasks)}
                        />
                      ) : (
                        <MilestoneCard
                          milestone={item.milestone}
                          locked={planLocked}
                          handle={handle}
                          onStatus={onMilestoneStatus}
                          onRemove={onRemoveMilestone}
                        />
                      )
                    }
                  </SortableRoadRow>
                );
              })}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {planLocked ? (
        <p className="flex h-14 items-center justify-center gap-2 rounded-[10px] border border-dashed border-border text-[13px] font-medium text-faint">
          <Icon name="plus" className="h-[18px] w-[18px]" />
          {planContent.addStage}
        </p>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <AddComposer
            action={addStageAction}
            objectiveId={objectiveId}
            label={planContent.stageName}
            submitLabel={planContent.addStage}
            inputId="stage-name"
          />
          <AddMilestoneComposer objectiveId={objectiveId} items={road} />
        </div>
      )}
      {planLocked ? null : <p className="text-xs text-muted">{planContent.milestoneHint}</p>}
      {planLocked ? (
        <p className="flex items-center gap-2 text-xs text-muted">
          <Icon name="lock" className="h-3.5 w-3.5" />
          {planContent.readOnly}
        </p>
      ) : null}
    </div>
  );
}
