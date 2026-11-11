"use client";

import { useActionState } from "react";
import Link from "next/link";
import { objectiveContent } from "@/lib/content/objectives";
import { objectivePriorities, objectiveStatuses } from "@/lib/validators/objective";
import type { ObjectiveFormState } from "@/features/objectives/actions";
import { saveObjectiveAction } from "@/features/objectives/actions";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/layout/Icon";

interface ObjectiveFormProps {
  categories: { id: string; name: string }[];
  initial?: {
    id: string;
    name: string;
    description: string;
    categoryId: string;
    priority: string;
    startDate: string;
    targetDate: string;
    status: string;
  };
}

/** Create or edit form. Server validation supplies the inline errors. */
export function ObjectiveForm({ categories, initial }: ObjectiveFormProps) {
  const [state, formAction, pending] = useActionState<ObjectiveFormState, FormData>(
    saveObjectiveAction,
    {},
  );
  const errors = state.fieldErrors;

  return (
    <form action={formAction} noValidate className="space-y-6">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-lg font-semibold text-ink">{objectiveContent.formTitle}</p>
        <p className="text-[11px] text-muted">{objectiveContent.requiredHint}</p>
      </div>
      <div className="space-y-1.5">
        <Input
          label={objectiveContent.name}
          name="name"
          required
          maxLength={120}
          placeholder={objectiveContent.namePlaceholder}
          defaultValue={initial?.name ?? ""}
          error={errors?.name}
        />
        {errors?.name ? null : <p className="text-xs text-muted">{objectiveContent.nameHint}</p>}
      </div>
      <Textarea
        label={objectiveContent.description}
        name="description"
        maxLength={2000}
        placeholder={objectiveContent.descriptionPlaceholder}
        defaultValue={initial?.description ?? ""}
        error={errors?.description}
      />
      <Select
        label={objectiveContent.category}
        name="categoryId"
        defaultValue={initial?.categoryId ?? ""}
        error={errors?.categoryId}
      >
        <option value="">{objectiveContent.categoryPlaceholder}</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </Select>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label={objectiveContent.priority}
          name="priority"
          defaultValue={initial?.priority ?? "MEDIA"}
          error={errors?.priority}
        >
          {objectivePriorities.map((priority) => (
            <option key={priority} value={priority}>
              {objectiveContent.priorities[priority]}
            </option>
          ))}
        </Select>
        {initial?.status === "COMPLETADO" || initial?.status === "ARCHIVADO" ? (
          <div className="flex flex-col gap-1.5">
            <input type="hidden" name="status" value={initial.status} />
            <p className="text-sm font-medium text-ink">{objectiveContent.status}</p>
            <p className="text-sm text-ink">
              {objectiveContent.statuses[initial.status as "COMPLETADO" | "ARCHIVADO"]}
            </p>
            <p className="text-xs text-muted">{objectiveContent.statusHeld}</p>
          </div>
        ) : (
          <Select
            label={objectiveContent.status}
            name="status"
            defaultValue={initial?.status ?? "ACTIVO"}
            error={errors?.status}
          >
            {objectiveStatuses
              .filter((status) => status !== "COMPLETADO" && status !== "ARCHIVADO")
              .map((status) => (
                <option key={status} value={status}>
                  {objectiveContent.statuses[status]}
                </option>
              ))}
          </Select>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={objectiveContent.startDate}
          name="startDate"
          type="date"
          defaultValue={initial?.startDate ?? ""}
          error={errors?.startDate}
        />
        <Input
          label={objectiveContent.targetDate}
          name="targetDate"
          type="date"
          required
          defaultValue={initial?.targetDate ?? ""}
          error={errors?.targetDate}
        />
      </div>
      {state.formError ? (
        <p className="text-sm text-danger" role="alert">
          {state.formError}
        </p>
      ) : null}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/objetivos"
          className="inline-flex h-[46px] w-full cursor-pointer items-center justify-center rounded-lg border border-border bg-surface px-[18px] text-sm font-semibold text-ink transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta sm:w-auto"
        >
          {objectiveContent.cancelButton}
        </Link>
        <Button type="submit" disabled={pending} className="h-[46px] w-full gap-2 rounded-lg px-[18px] sm:w-auto">
          <Icon name="arrowRight" className="h-[18px] w-[18px]" />
          {pending ? "..." : objectiveContent.saveButton}
        </Button>
      </div>
    </form>
  );
}
