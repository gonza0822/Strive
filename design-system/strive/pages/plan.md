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
- The agent is a chat docked to the side. A round icon button opens it. The circle stays still and only the icon pulses. While a reply is on the way, three dots pulse next to Pensando. Reduced motion keeps those dots still. It only answers about this plan and how to use Strive. A how-to answer says where that block sits on the page and names the control. Historial is the last block of the main column, under Notas, not in the side summary. Anything else gets a short refusal and no proposal. It can propose stages, tasks, milestones, resources and results. A resource proposal names the type and where it hangs. A result proposal names the type, the current value, the target and whether it counts toward closing. Accepting saves it. Asked what a part of the plan needs, it lists the real fields. Each new stage says whether it goes at the end, before a named stage, or before a closing milestone, and accepting puts it there. A stage is not placed after a milestone that ends the path. It does not move stages that are already on the road. The current road is what counts: if a task was removed, the agent does not say it is still there, and it can propose that task again on the stage that remains. Asked how the plan is going, it repeats the Con la fecha sentence and does not say the plan is going well when that sentence says crítico, atrasado, or en riesgo. Nothing is written until the person accepts. On a wide screen the plan stays usable while the chat is open. On a phone the chat covers the page until the cross closes it. A locked plan does not show it.
- An archived or cancelled objective locks the road, the result, what the plan needs and the notes. A banner explains that and offers to put the plan back in progress.
