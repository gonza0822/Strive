import { planContent } from "@/lib/content/plan";
import type { HealthBand, HealthSnapshot } from "@/lib/services/planHealth";
import { cn } from "@/lib/utils/cn";

const tone: Record<HealthBand, string> = {
  SIN_DATOS: "bg-status-archived text-status-archived-fg",
  ADELANTADO: "bg-status-active text-status-active-fg",
  EN_CAMINO: "bg-status-active text-status-active-fg",
  EN_RIESGO: "bg-wash text-cta",
  ATRASADO: "bg-status-canceled text-status-canceled-fg",
  CRITICO: "bg-status-canceled text-danger",
};

/** The comparison with the date: a word plus the sentence that explains it. */
export function HealthNote({ snapshot, paused }: { snapshot: HealthSnapshot; paused: boolean }) {
  return (
    <div>
      <p className="text-xs text-muted">{planContent.healthTitle}</p>
      <p className="mt-2">
        <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", tone[snapshot.band])}>
          {planContent.healthBands[snapshot.band]}
        </span>
      </p>
      <p className="mt-2 text-sm leading-5 text-ink">{snapshot.reason}</p>
      {paused ? <p className="mt-2 text-xs leading-5 text-muted">{planContent.healthPaused}</p> : null}
    </div>
  );
}
