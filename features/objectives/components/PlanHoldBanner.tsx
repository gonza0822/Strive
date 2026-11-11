"use client";

import { useRef, useState } from "react";
import { publishPlanLocked } from "@/features/objectives/components/CloseObjective";
import { reactivateObjectiveAction, resumeObjectiveAction } from "@/features/objectives/actions";
import { Icon } from "@/components/layout/Icon";
import { objectiveContent } from "@/lib/content/objectives";
import { planContent } from "@/lib/content/plan";

interface PlanHoldBannerProps {
  objectiveId: string;
  kind: "archived" | "cancelled";
}

/** Tells why the plan is held and puts it back in progress on the same click. */
export function PlanHoldBanner({ objectiveId, kind }: PlanHoldBannerProps) {
  const [visible, setVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const cancelled = kind === "cancelled";

  /** Unlocks the plan immediately, then restores the banner if the save fails. */
  function release() {
    const ticket = generation.current + 1;
    generation.current = ticket;
    setError(null);
    setVisible(false);
    publishPlanLocked(false);
    const save = cancelled ? resumeObjectiveAction(objectiveId) : reactivateObjectiveAction(objectiveId);
    void save.then((saved) => {
      if (ticket !== generation.current) return;
      if (!saved) {
        setVisible(true);
        publishPlanLocked(true);
        setError(cancelled ? objectiveContent.errors.resume : objectiveContent.errors.reactivate);
      }
    });
  }

  if (!visible) return null;

  return (
    <div className="flex flex-col gap-4 rounded-xl bg-wash p-5 sm:flex-row sm:items-center">
      <Icon name={cancelled ? "flag" : "archive"} className="h-[22px] w-[22px] shrink-0 text-cta" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink">{cancelled ? planContent.cancelledTitle : planContent.archivedTitle}</p>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          {cancelled ? planContent.cancelledBody : planContent.archivedBody}
        </p>
        {error ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={release}
        className="inline-flex h-[46px] w-full cursor-pointer items-center justify-center rounded-lg bg-cta px-[18px] text-sm font-semibold text-white hover:bg-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta sm:w-auto"
      >
        {cancelled ? planContent.resume : planContent.reactivate}
      </button>
    </div>
  );
}
