"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/components/layout/Icon";
import { Button } from "@/components/ui/Button";
import { addNoteAction, removeNoteAction, setNoteBodyAction } from "@/features/plan/actions";
import { usePlanLocked } from "@/features/objectives/components/CloseObjective";
import { planContent } from "@/lib/content/plan";
import type { PlanNoteView } from "@/lib/services/noteService";

interface PlanNotesProps {
  objectiveId: string;
  notes: PlanNoteView[];
  locked: boolean;
}

const fieldClass =
  "w-full min-w-0 resize-y rounded-md border border-border bg-surface px-4 py-2.5 text-sm text-ink transition-colors duration-200 placeholder:text-muted focus:border-cta focus:outline-none focus:ring-2 focus:ring-cta/25";

/** Stable key so a server refresh replaces local rows only when the text changed. */
function noteSignature(rows: PlanNoteView[]): string {
  return JSON.stringify(rows.map((row) => [row.id, row.body]));
}

/** Rejects an empty note and one that is longer than the field allows. */
function noteError(body: string): string | undefined {
  if (!body) return planContent.validation.note;
  if (body.length > 2000) return planContent.validation.noteMax;
  return undefined;
}

/** Cross used to remove a note. Same size as the one on a task. */
function CrossIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6 18 18M18 6 6 18" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
    </svg>
  );
}

/** Notes on the objective. They are information, so they never change the percentage. */
export function PlanNotes({ objectiveId, notes, locked: lockedFromServer }: PlanNotesProps) {
  const locked = usePlanLocked(lockedFromServer);
  const [rows, setRows] = useState(notes);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [editError, setEditError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const rowsRef = useRef(notes);
  const inflight = useRef(0);
  const tempIds = useRef(0);
  const removeTicket = useRef(0);
  const saveTicket = useRef(new Map<string, number>());
  const shouldReduceMotion = useReducedMotion();
  const signature = noteSignature(notes);

  /** Keeps the ref and the visible list on the same rows. */
  function apply(next: PlanNoteView[]) {
    rowsRef.current = next;
    setRows(next);
  }

  useEffect(() => {
    if (inflight.current > 0) return;
    if (rowsRef.current.some((row) => row.id.startsWith("tmp-"))) return;
    rowsRef.current = notes;
    setRows(notes);
  }, [signature, notes]);

  /** Adds the note locally, then confirms it. A failure puts the text back in the form. */
  function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    const error = noteError(body);
    if (error) {
      setFieldError(error);
      return;
    }

    const tempId = `tmp-${++tempIds.current}`;
    setFieldError(undefined);
    setFormError(undefined);
    setDraft("");
    setOpen(false);
    inflight.current += 1;
    apply([...rowsRef.current, { id: tempId, body }]);
    void addNoteAction({ objectiveId, body })
      .then((created) => {
        if (!created) {
          apply(rowsRef.current.filter((row) => row.id !== tempId));
          setDraft(body);
          setOpen(true);
          setFormError(planContent.errors.save);
          return;
        }
        apply(rowsRef.current.map((row) => (row.id === tempId ? created : row)));
      })
      .catch(() => {
        apply(rowsRef.current.filter((row) => row.id !== tempId));
        setDraft(body);
        setOpen(true);
        setFormError(planContent.errors.save);
      })
      .finally(() => {
        inflight.current -= 1;
      });
  }

  /** Opens the text of one note for a change. */
  function onEdit(note: PlanNoteView) {
    setEditingId(note.id);
    setEditDraft(note.body);
    setEditError(undefined);
    setFormError(undefined);
  }

  /** Stores the new text immediately. A failure puts the previous note back. */
  function onSave(noteId: string) {
    if (noteId.startsWith("tmp-")) return;
    const body = editDraft.trim();
    const error = noteError(body);
    if (error) {
      setEditError(error);
      return;
    }
    const previous = rowsRef.current.find((row) => row.id === noteId);
    if (!previous) return;
    setEditingId(null);
    setEditError(undefined);
    if (previous.body === body) return;
    const mine = (saveTicket.current.get(noteId) ?? 0) + 1;
    saveTicket.current.set(noteId, mine);
    inflight.current += 1;
    apply(rowsRef.current.map((row) => (row.id === noteId ? { ...row, body } : row)));
    void setNoteBodyAction(objectiveId, noteId, body)
      .then((saved) => {
        if (saveTicket.current.get(noteId) !== mine) return;
        if (!saved) {
          apply(rowsRef.current.map((row) => (row.id === noteId ? previous : row)));
          setFormError(planContent.errors.save);
        }
      })
      .catch(() => {
        if (saveTicket.current.get(noteId) !== mine) return;
        apply(rowsRef.current.map((row) => (row.id === noteId ? previous : row)));
        setFormError(planContent.errors.save);
      })
      .finally(() => {
        inflight.current -= 1;
      });
  }

  /** Drops the note immediately. A failed save puts that note back. */
  function onRemove(noteId: string) {
    if (editingId === noteId) setEditingId(null);
    const mine = ++removeTicket.current;
    const previous = rowsRef.current;
    setFormError(undefined);
    inflight.current += 1;
    apply(previous.filter((row) => row.id !== noteId));
    if (noteId.startsWith("tmp-")) {
      inflight.current -= 1;
      return;
    }
    void removeNoteAction(objectiveId, noteId)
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
    <section className="w-full min-w-0" aria-labelledby="plan-notes-title">
      <h2 id="plan-notes-title" className="text-[1.4rem] font-semibold text-ink">
        {planContent.notesTitle}
      </h2>
      <p className="mt-2 text-[13px] leading-6 text-muted">{planContent.notesLead}</p>
      <div className="mt-6 w-full min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-6">
        {rows.length === 0 ? <p className="text-sm text-muted">{planContent.notesEmpty}</p> : null}
        {rows.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {rows.map((note) => {
              const pending = note.id.startsWith("tmp-");
              const editing = editingId === note.id;
              return (
                <li key={note.id} className="min-w-0 rounded-lg border border-border bg-wash px-4 py-4">
                  {editing ? (
                    <div className="flex min-w-0 flex-col gap-3">
                      <label htmlFor={`note-${note.id}`} className="text-sm font-medium text-ink">
                        {planContent.noteLabel}
                      </label>
                      <textarea
                        id={`note-${note.id}`}
                        rows={4}
                        maxLength={2000}
                        value={editDraft}
                        onChange={(event) => {
                          setEditDraft(event.target.value);
                          if (editError) setEditError(undefined);
                        }}
                        className={fieldClass}
                      />
                      {editError ? (
                        <p className="text-sm text-danger" role="alert">
                          {editError}
                        </p>
                      ) : null}
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Button type="button" onClick={() => onSave(note.id)}>
                          {planContent.noteSave}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setEditingId(null);
                            setEditError(undefined);
                          }}
                        >
                          {planContent.cancel}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-cta">
                        <Icon name="note" className="h-4 w-4" />
                      </span>
                      <p className="min-w-0 flex-1 text-sm leading-6 break-words whitespace-pre-wrap text-ink">
                        {note.body}
                      </p>
                      {locked ? null : (
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={() => onEdit(note)}
                            disabled={pending}
                            aria-label={planContent.noteEdit}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Icon name="pencil" className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemove(note.id)}
                            disabled={pending}
                            aria-label={planContent.remove}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-border bg-surface text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <CrossIcon />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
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
            <label htmlFor="note-body" className="text-sm font-medium text-ink">
              {planContent.noteLabel}
            </label>
            <textarea
              id="note-body"
              rows={4}
              maxLength={2000}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                if (fieldError) setFieldError(undefined);
              }}
              className={fieldClass}
            />
            {fieldError ? (
              <p className="text-sm text-danger" role="alert">
                {fieldError}
              </p>
            ) : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit">{planContent.addNote}</Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setOpen(false);
                  setFieldError(undefined);
                  setDraft("");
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
            <Icon name="note" className="h-4 w-4" />
            {planContent.addNote}
          </button>
        )}
      </div>
    </section>
  );
}
