import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { Icon } from "@/components/layout/Icon";
import { LiveGoalProgress } from "@/features/plan/components/LiveGoalProgress";
import { PlanHealth } from "@/features/plan/components/PlanHealth";
import { ObjectiveRoad } from "@/features/agent/components/ObjectiveRoad";
import { MetricReadout, PlanMetrics } from "@/features/plan/components/PlanMetrics";
import { PlanHistory } from "@/features/plan/components/PlanHistory";
import { PlanNotes } from "@/features/plan/components/PlanNotes";
import { PlanResources } from "@/features/plan/components/PlanResources";
import { PlanHoldBanner } from "@/features/objectives/components/PlanHoldBanner";
import { CloseObjective } from "@/features/objectives/components/CloseObjective";
import { objectiveStatusLabel, objectiveStatusTone } from "@/features/objectives/lib/objectiveStatus";
import { objectiveContent } from "@/lib/content/objectives";
import { planContent } from "@/lib/content/plan";
import { getObjectivePlan } from "@/lib/services/planService";
import { loadAgentThread } from "@/lib/services/agentService";
import { cn } from "@/lib/utils/cn";

/** Title uses the objective name when the signed-in user owns it. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const session = await auth();
  const plan = session?.user?.id ? await getObjectivePlan(session.user.id, id) : null;

  return {
    title: plan ? `${plan.name} · Strive` : planContent.metaTitle,
    description: planContent.metaDescription,
    robots: { index: false, follow: false },
  };
}

/** Formats a YYYY-MM-DD value without shifting the calendar day. */
function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** The objective's plan: stages, tasks, and a calculated percentage. */
export default async function ObjectivePlanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) notFound();

  const plan = await getObjectivePlan(session.user.id, id);
  if (!plan) notFound();

  const archived = plan.status === "ARCHIVADO";
  const cancelled = plan.status === "CANCELADO";
  const held = archived || cancelled;
  const completed = plan.status === "COMPLETADO";
  const progress = plan.progress;

  const thread = held || completed ? [] : await loadAgentThread(session.user.id, plan.id);

  return (
    <main className="flex w-full min-w-0 flex-1 flex-col gap-8 p-4 sm:p-8 lg:p-12">
      <Link
        href="/objetivos"
        className="inline-flex w-fit cursor-pointer items-center gap-2 text-[13px] font-semibold text-cta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
      >
        <Icon name="arrowLeft" className="h-4 w-4" />
        {planContent.back}
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-[0.04em] text-cta uppercase">{planContent.eyebrow}</p>
          <h1 className="mt-2.5 text-[1.75rem] font-bold tracking-tight text-ink sm:text-[2.125rem]">
            {plan.name}
          </h1>
          <p className="mt-2 text-[15px] text-muted">
            {plan.categoryName} · {objectiveContent.priorities[plan.priority]}
          </p>
        </div>
        {held ? (
          <span className="inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#eff2f7] px-[18px] text-sm font-semibold text-faint sm:w-auto">
            <Icon name="pencil" className="h-[18px] w-[18px]" />
            {planContent.editGoal}
          </span>
        ) : (
          <Link
            href={`/objetivos/${plan.id}/editar`}
            className="inline-flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-[18px] text-sm font-semibold text-ink hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta sm:w-auto"
          >
            <Icon name="pencil" className="h-[18px] w-[18px]" />
            {planContent.editGoal}
          </Link>
        )}
      </div>

      {held ? <PlanHoldBanner objectiveId={plan.id} kind={cancelled ? "cancelled" : "archived"} /> : null}

      <CloseObjective
        objectiveId={plan.id}
        name={plan.name}
        status={plan.status}
        completedAt={plan.completedAt}
        initialGap={plan.closeGap}
      />

      <div className="flex w-full min-w-0 flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex w-full min-w-0 flex-1 flex-col gap-10">
          <section className="min-w-0">
            <h2 className="text-[1.4rem] font-semibold text-ink">{planContent.heading}</h2>
            <p className="mt-2 text-[13px] leading-6 text-muted">{planContent.lead}</p>
            <div className="mt-6">
              <ObjectiveRoad
                objectiveId={plan.id}
                items={plan.items}
                messages={thread}
                targetDate={plan.targetDate}
                locked={held || completed}
              />
            </div>
          </section>
          <PlanMetrics objectiveId={plan.id} metrics={plan.metrics} locked={held || completed} />
          <PlanResources
            objectiveId={plan.id}
            objectiveName={plan.name}
            items={plan.items}
            resources={plan.resources}
            locked={held || completed}
          />
          <PlanNotes objectiveId={plan.id} notes={plan.notes} locked={held || completed} />
          <PlanHistory history={plan.history} />
        </div>

        <aside className="w-full min-w-0 rounded-2xl border border-border bg-surface p-6 lg:w-[292px] lg:shrink-0">
          <div className="flex items-center justify-between">
            <p className="text-sm text-ink">{planContent.summary}</p>
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-semibold",
                objectiveStatusTone(plan.status, plan.closeGap.ready),
              )}
            >
              {objectiveStatusLabel(plan.status, plan.closeGap.ready)}
            </span>
          </div>
          <LiveGoalProgress key={plan.id} initial={progress} />
          <PlanHealth
            paused={plan.status === "PAUSADO"}
            clock={plan.healthClock}
            initial={plan.health}
            initialProgress={progress}
          />
          <MetricReadout metrics={plan.metrics} />
          <ul className="mt-6 space-y-5 border-t border-border pt-5">
            {plan.startDate ? (
              <li className="flex items-start gap-3">
                <Icon name="calendar" className="mt-0.5 h-[17px] w-[17px] text-muted" />
                <span>
                  <span className="block text-[11px] text-muted">{objectiveContent.startDateLabel}</span>
                  <span className="mt-1 block text-[13px] text-ink">{formatDate(plan.startDate)}</span>
                </span>
              </li>
            ) : null}
            <li className="flex items-start gap-3">
              <Icon name="flag" className="mt-0.5 h-[17px] w-[17px] text-muted" />
              <span>
                <span className="block text-[11px] text-muted">{objectiveContent.targetDateLabel}</span>
                <span className="mt-1 block text-[13px] text-ink">{formatDate(plan.targetDate)}</span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Icon name="folder" className="mt-0.5 h-[17px] w-[17px] text-muted" />
              <span>
                <span className="block text-[11px] text-muted">{objectiveContent.filters.category}</span>
                <span className="mt-1 block text-[13px] text-ink">{plan.categoryName}</span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Icon name="signal" className="mt-0.5 h-[17px] w-[17px] text-muted" />
              <span>
                <span className="block text-[11px] text-muted">{objectiveContent.priority}</span>
                <span className="mt-1 block text-[13px] text-ink">
                  {objectiveContent.priorities[plan.priority]}
                </span>
              </span>
            </li>
          </ul>
        </aside>
      </div>
    </main>
  );
}
