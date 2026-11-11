"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/components/layout/Icon";
import { HealthNote } from "@/features/plan/components/HealthNote";
import { objectiveContent } from "@/lib/content/objectives";
import { planContent } from "@/lib/content/plan";
import { shellContent } from "@/lib/content/shell";
import type { HomeMilestoneItem, HomeObjective, HomeTaskItem, HomeView } from "@/lib/services/homeService";
import { cn } from "@/lib/utils/cn";

interface HomeBoardProps {
  greeting: string;
  home: HomeView;
}

/** Shows a YYYY-MM-DD value in Spanish without shifting the calendar day. */
function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Turns the day count into the line under the objective name. */
function daysLabel(days: number): string {
  const page = shellContent.inicioPage;
  if (days === 0) return page.daysToday;
  if (days === 1) return page.dayLeft;
  if (days > 1) return page.daysLeft.replace("{count}", String(days));
  if (days === -1) return page.dayOver;
  return page.daysOver.replace("{count}", String(Math.abs(days)));
}

/** Fills the task-count line beside the progress bar. */
function formatTasksDone(done: number, total: number): string {
  return objectiveContent.filters.tasksDone.replace("{done}", String(done)).replace("{total}", String(total));
}

/** One active objective: progress, health and how many days remain. */
function ObjectiveCard({ objective }: { objective: HomeObjective }) {
  const progress = objective.progress;
  const late = objective.daysUntilTarget < 0;

  return (
    <li>
      <Link
        href={`/objetivos/${objective.id}`}
        className="block cursor-pointer rounded-2xl border border-border bg-surface p-5 shadow-[0_4px_16px_rgba(21,35,62,0.02)] transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2 sm:p-7"
      >
        <div className="flex min-w-0 items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-wash text-cta">
            <Icon name="flag" className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-semibold tracking-tight text-ink">{objective.name}</h3>
            <p className="mt-2 text-xs text-muted">
              {objective.categoryName}
              <span aria-hidden> · </span>
              <span className={cn(late && "font-medium text-danger")}>{daysLabel(objective.daysUntilTarget)}</span>
            </p>
          </div>
        </div>
        <div className="mt-5 max-w-md">
          {progress ? (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <p className={cn("text-lg tabular-nums", progress.percent > 0 ? "text-cta" : "text-muted")}>
                  {progress.percent}%
                </p>
                <p className="text-xs text-muted">{formatTasksDone(progress.done, progress.total)}</p>
              </div>
              <div
                className="mt-2 h-[5px] overflow-hidden rounded-full bg-[#eff2f7]"
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={planContent.progress}
              >
                <div
                  className="h-full w-full origin-left rounded-full bg-cta"
                  style={{ transform: `scaleX(${progress.percent / 100})` }}
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">{planContent.noTasks}</p>
          )}
        </div>
        {objective.health ? (
          <div className="mt-4">
            <HealthNote snapshot={objective.health} paused={false} />
          </div>
        ) : null}
      </Link>
    </li>
  );
}

/** A short list: today's step, an overdue milestone, or one that is still ahead. */
function Queue({
  title,
  hint,
  empty,
  children,
}: {
  title: string;
  hint?: string;
  empty: string;
  children: ReactNode;
}) {
  const items = Array.isArray(children) ? children : [children];
  const filled = items.some(Boolean);
  return (
    <section className="min-w-0 rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {hint ? <p className="mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
      {filled ? <ul className="mt-4 flex flex-col gap-3">{children}</ul> : <p className="mt-3 text-sm leading-6 text-muted">{empty}</p>}
    </section>
  );
}

/** One row that opens the objective the item belongs to. */
function QueueLink({ href, title, meta }: { href: string; title: string; meta: string }) {
  return (
    <li>
      <Link
        href={href}
        className="block min-w-0 cursor-pointer rounded-lg px-1 py-1 transition-colors duration-200 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
      >
        <p className="truncate text-sm font-medium text-ink">{title}</p>
        <p className="mt-1 truncate text-xs text-muted">{meta}</p>
      </Link>
    </li>
  );
}

/** Home once there is at least one objective: active cards, today's step and milestones. */
export function HomeBoard({ greeting, home }: HomeBoardProps) {
  const shouldReduceMotion = useReducedMotion();
  const enter = shouldReduceMotion ? false : { opacity: 0, y: 10 };
  const page = shellContent.inicioPage;
  const idle = home.active.length === 0;

  return (
    <div className="flex flex-1 flex-col gap-8 p-4 sm:p-8 lg:p-12">
      <motion.header
        initial={enter}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="text-[11px] font-bold tracking-[0.04em] text-cta uppercase">{page.eyebrow}</p>
        <h1 className="mt-2.5 text-[1.75rem] font-bold tracking-tight text-ink sm:text-[2.125rem]">{greeting}</h1>
        <p className="mt-2.5 max-w-2xl text-[15px] leading-6 text-muted">{page.lead}</p>
      </motion.header>

      {idle ? (
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-10">
          <h2 className="text-xl font-semibold text-ink">{page.idleTitle}</h2>
          <p className="mt-3 max-w-md text-sm leading-7 text-muted">{page.idleBody}</p>
          <Link
            href="/objetivos"
            className="mt-5 inline-flex h-[46px] cursor-pointer items-center gap-2 rounded-lg bg-cta px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2"
          >
            {page.idleAction}
            <Icon name="arrowRight" className="h-[18px] w-[18px]" />
          </Link>
        </section>
      ) : (
        <motion.div
          initial={enter}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: shouldReduceMotion ? 0 : 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-8"
        >
          <section aria-labelledby="home-active-title">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <h2 id="home-active-title" className="text-xl font-semibold text-ink">
                {page.activeTitle}
              </h2>
              <Link
                href="/objetivos"
                className="w-fit cursor-pointer rounded-sm text-sm font-medium text-cta hover:text-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
              >
                {page.seeAll}
              </Link>
            </div>
            <ul className="mt-5 flex flex-col gap-4">
              {home.active.map((objective) => (
                <ObjectiveCard key={objective.id} objective={objective} />
              ))}
            </ul>
          </section>

          <div className="grid gap-4 lg:grid-cols-3">
            <Queue title={page.todayTitle} hint={page.todayLead} empty={page.todayEmpty}>
              {home.today.map((task) => (
                <TaskRow key={task.id} task={task} />
              ))}
            </Queue>
            <Queue title={page.overdueTitle} empty={page.overdueEmpty}>
              {home.overdue.map((milestone) => (
                <MilestoneRow key={milestone.id} milestone={milestone} />
              ))}
            </Queue>
            <Queue title={page.upcomingTitle} empty={page.upcomingEmpty}>
              {home.upcoming.map((milestone) => (
                <MilestoneRow key={milestone.id} milestone={milestone} />
              ))}
            </Queue>
          </div>
        </motion.div>
      )}
    </div>
  );
}

/** The next free task on an active objective. */
function TaskRow({ task }: { task: HomeTaskItem }) {
  return (
    <QueueLink
      href={`/objetivos/${task.objectiveId}`}
      title={task.name}
      meta={shellContent.inicioPage.inObjective.replace("{name}", task.objectiveName)}
    />
  );
}

/** A dated milestone, overdue or still ahead. */
function MilestoneRow({ milestone }: { milestone: HomeMilestoneItem }) {
  const where = shellContent.inicioPage.inObjective.replace("{name}", milestone.objectiveName);
  return (
    <QueueLink
      href={`/objetivos/${milestone.objectiveId}`}
      title={milestone.name}
      meta={`${formatDate(milestone.targetDate)} · ${where}`}
    />
  );
}
