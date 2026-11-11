import { objectiveContent } from "@/lib/content/objectives";
import { Icon } from "@/components/layout/Icon";

/** Side note on the objective form: what makes a goal usable. */
export function GoalGuidance() {
  return (
    <aside className="flex w-full flex-col gap-6 lg:w-[292px] lg:shrink-0">
      <div className="rounded-2xl bg-wash p-6">
        <Icon name="flag" className="h-6 w-6 text-cta" />
        <p className="mt-5 text-[1.35rem] leading-snug font-semibold text-ink">
          {objectiveContent.guidanceTitle}
        </p>
        <p className="mt-3 text-[13px] leading-6 text-muted">{objectiveContent.guidanceBody}</p>
        <ul className="mt-5 space-y-4">
          {objectiveContent.guidanceTips.map((tip) => (
            <li key={tip} className="flex items-start gap-2.5 text-xs leading-5 text-ink">
              <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-cta" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-start gap-3 px-2">
        <Icon name="route" className="mt-0.5 h-5 w-5 shrink-0 text-cta" />
        <div>
          <p className="text-[13px] font-semibold text-ink">{objectiveContent.nextStepTitle}</p>
          <p className="mt-2 text-xs leading-5 text-muted">{objectiveContent.nextStepBody}</p>
        </div>
      </div>
    </aside>
  );
}
