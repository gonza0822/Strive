# Objective plan — Strive

Overrides `MASTER.md` for `/objetivos/[id]`.

- This is the path inside one objective, not a third nav item and not the edit form.
- Wide runway (`PagePanel`): heading “Plan”, stages as white cards on the paper inside the panel.
- Progress is a calculated number and a cta bar (`scaleX`). No input, no typed percentage.
- Adding a stage or a task starts from a small **+** under the list. The name field stays hidden until that control opens, and closes again after saving or canceling.
- Each task is its own paper row inside the white stage: border, tight radius, and a gap between rows. Not a hairline-only list.
- Tasks in a stage reorder by a drag handle (dnd-kit). The handle is separate from the check and the cross. Order is saved on the server.
- Stages and milestones share one road. A milestone is a wash row with a flag, not a numbered step, and it can sit before, between or after stages.
- The road reorders by its own drag handle, separate from the task handle.
- The milestone date is chosen in the add form. Reaching a milestone does not change the objective percentage. A past date shows it as overdue while it is still pending.
- A task is marked done with a check icon the same size as **+**. Filled means done; the name stays struck through. The accessible name is still “Marcar hecha” or “Marcar pendiente”.
- Removing a stage or a task is a cross icon of that same size, with the accessible name “Quitar”. The task check sits immediately to its left.
- A **Volver** link with a left chevron sits above the objective name and returns to `/objetivos`.
- Edit stays at `/objetivos/[id]/editar`, the narrow centered form.
- One level of subtasks and a weight on each leaf task. A leaf can wait on another task: the check stays put and a short line says which task has to finish first.
- Health sits under the percentage in the summary. It compares that percentage with the date. The percentage keeps its number. A paused objective keeps the last comparison.
- Closing is a decision. When every task and milestone is done, a banner says it is ready and waits for the button. Closing that finish says congratulations, one line about the path, and fires one classic burst from the middle of the screen. The fan is narrower on a phone. Closing with something still open stays a plain closed note, without paper. Reopening puts the plan back in progress. The completion date stays on the banner. Reduced motion skips the paper.
- What the plan needs sits under the road, not inside a stage. A resource has a name, a kind and a status, and hangs from the objective, a stage or a task. It has no check and it does not move the percentage.
- The result sits apart from the task percentage: a metric shows “4 km de 10”. It can be marked as something that must be reached before the plan looks ready to close. Changing it does not move the percentage.
- A note sits under the road, on the objective only. It is information, not a task, and it does not move the percentage.
- History sits under the notes as a button. The button opens a dialog with the full list and a search field. The list does not sit on the plan, it does not move the percentage, and it does not log every field.
- An archived or cancelled objective locks the road, the result, what the plan needs and the notes. A banner explains that and offers to put the plan back in progress.
