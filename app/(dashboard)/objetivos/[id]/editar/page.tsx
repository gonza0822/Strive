import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { GoalGuidance } from "@/components/layout/GoalGuidance";
import { PageHeading } from "@/components/layout/PageHeading";
import { ObjectiveForm } from "@/features/objectives/components/ObjectiveForm";
import { objectiveContent } from "@/lib/content/objectives";
import { listSystemCategories } from "@/lib/services/categoryService";
import { getObjective } from "@/lib/services/objectiveService";

export const metadata = {
  title: objectiveContent.metaEditTitle,
  description: objectiveContent.metaDescription,
  robots: { index: false, follow: false },
};

/** Edits one objective owned by the signed-in user. */
export default async function EditObjectivePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) notFound();

  const [objective, categories] = await Promise.all([
    getObjective(session.user.id, id),
    listSystemCategories(),
  ]);

  if (!objective) notFound();

  return (
    <main className="flex flex-1 flex-col gap-8 p-4 sm:p-8 lg:p-12">
      <PageHeading
        eyebrow={objectiveContent.editEyebrow}
        title={objectiveContent.editTitle}
        lead={objectiveContent.editLead}
      />
      <div className="flex flex-col items-start gap-6 lg:flex-row">
        <section className="w-full min-w-0 flex-1 rounded-2xl border border-border bg-surface p-6 shadow-[0_4px_16px_rgba(21,35,62,0.02)] sm:p-8">
          <ObjectiveForm
            categories={categories}
            initial={{
              id: objective.id,
              name: objective.name,
              description: objective.description,
              categoryId: objective.categoryId,
              priority: objective.priority,
              startDate: objective.startDate ?? "",
              targetDate: objective.targetDate,
              status: objective.status,
            }}
          />
        </section>
        <GoalGuidance />
      </div>
    </main>
  );
}
