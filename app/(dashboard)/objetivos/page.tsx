import Link from "next/link";
import { PageHeading } from "@/components/layout/PageHeading";
import { EmptyState } from "@/components/layout/EmptyState";
import { Icon } from "@/components/layout/Icon";
import { ObjectiveList } from "@/features/objectives/components/ObjectiveList";
import { objectiveContent } from "@/lib/content/objectives";
import { shellContent } from "@/lib/content/shell";
import { listObjectives } from "@/lib/services/objectiveService";
import { auth } from "@/auth";

export const metadata = {
  title: shellContent.objetivosPage.metaTitle,
  description: shellContent.objetivosPage.metaDescription,
  robots: { index: false, follow: false },
};

/** Lists the signed-in user's objectives. Filters run in the list. */
export default async function ObjetivosPage() {
  const session = await auth();
  const objectives = session?.user?.id ? await listObjectives(session.user.id) : [];

  return (
    <main className="flex flex-1 flex-col gap-8 p-4 sm:p-8 lg:p-12">
      <PageHeading
        eyebrow={objectiveContent.listEyebrow}
        title={shellContent.objetivos}
        lead={objectiveContent.listLead}
        action={
          <Link
            href="/objetivos/nuevo"
            className="inline-flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-cta px-[18px] text-sm font-semibold text-white transition-colors duration-200 hover:bg-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2 sm:w-auto"
          >
            <Icon name="plus" className="h-[18px] w-[18px]" />
            {objectiveContent.newButton}
          </Link>
        }
      />
      {objectives.length === 0 ? (
        <EmptyState title={objectiveContent.emptyTitle} body={objectiveContent.emptyBody} />
      ) : (
        <ObjectiveList objectives={objectives} />
      )}
    </main>
  );
}
