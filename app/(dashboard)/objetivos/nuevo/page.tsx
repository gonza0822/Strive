import { GoalGuidance } from "@/components/layout/GoalGuidance";
import { PageHeading } from "@/components/layout/PageHeading";
import { ObjectiveForm } from "@/features/objectives/components/ObjectiveForm";
import { objectiveContent } from "@/lib/content/objectives";
import { listSystemCategories } from "@/lib/services/categoryService";

export const metadata = {
  title: objectiveContent.metaNewTitle,
  description: objectiveContent.metaDescription,
  robots: { index: false, follow: false },
};

/** Form to create an objective with a system category and a target date. */
export default async function NewObjectivePage() {
  const categories = await listSystemCategories();

  return (
    <main className="flex flex-1 flex-col gap-8 p-4 sm:p-8 lg:p-12">
      <PageHeading
        eyebrow={objectiveContent.newEyebrow}
        title={objectiveContent.newTitle}
        lead={objectiveContent.newLead}
      />
      <div className="flex flex-col items-start gap-6 lg:flex-row">
        <section className="w-full min-w-0 flex-1 rounded-2xl border border-border bg-surface p-6 shadow-[0_4px_16px_rgba(21,35,62,0.02)] sm:p-8">
          <ObjectiveForm categories={categories} />
        </section>
        <GoalGuidance />
      </div>
    </main>
  );
}
