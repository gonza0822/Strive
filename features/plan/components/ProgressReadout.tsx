import { formatDoneOfTotal, planContent } from "@/lib/content/plan";
import type { TaskProgress } from "@/lib/services/planService";

interface ProgressReadoutProps {
  progress: TaskProgress | null;
}

/** Calculated percentage. There is no field to type it. */
export function ProgressReadout({ progress }: ProgressReadoutProps) {
  return (
    <div className="w-full sm:w-52">
      <p className="text-sm font-medium text-primary/75">{planContent.progress}</p>
      {progress ? (
        <>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">{progress.percent}%</p>
          <p className="text-sm font-medium text-ink/80">
            {formatDoneOfTotal(progress.done, progress.total)}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden>
            <div
              className="h-full w-full origin-left bg-cta"
              style={{ transform: `scaleX(${progress.percent / 100})` }}
            />
          </div>
        </>
      ) : (
        <p className="mt-1 text-lg font-semibold text-ink">{planContent.noTasks}</p>
      )}
    </div>
  );
}
