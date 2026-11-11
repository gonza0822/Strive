import { planContent } from "@/lib/content/plan";

export const healthBands = [
  "SIN_DATOS",
  "ADELANTADO",
  "EN_CAMINO",
  "EN_RIESGO",
  "ATRASADO",
  "CRITICO",
] as const;

export type HealthBand = (typeof healthBands)[number];

export interface HealthClock {
  today: string;
  startDate: string | null;
  createdOn: string;
  targetDate: string;
}

export interface HealthInput {
  today: string;
  startDate: string | null;
  createdOn: string;
  targetDate: string;
  progressPercent: number;
  taskCount: number;
  overdueMilestones: number;
  overdueTasks: number;
}

export interface HealthSnapshot {
  band: HealthBand;
  progressPercent: number;
  expectedPercent: number | null;
  deviation: number | null;
  overdueMilestones: number;
  overdueTasks: number;
  estimatedDate: string | null;
  reason: string;
}

const bandRank: Record<HealthBand, number> = {
  SIN_DATOS: 0,
  ADELANTADO: 1,
  EN_CAMINO: 2,
  EN_RIESGO: 3,
  ATRASADO: 4,
  CRITICO: 5,
};

/** Calendar day in Argentina, matching the dates the person picks. */
export function todayInArgentina(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(now);
}

/** Calendar day of a timestamp in Argentina. */
export function calendarDayInArgentina(value: Date): string {
  return todayInArgentina(value);
}

/** Whole days from one YYYY-MM-DD to another. Negative when the second day is earlier. */
function daysBetween(from: string, to: string): number {
  const fromDay = Date.parse(`${from}T00:00:00Z`);
  const toDay = Date.parse(`${to}T00:00:00Z`);
  return Math.round((toDay - fromDay) / 86_400_000);
}

/** Adds whole days to a YYYY-MM-DD value. */
function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Shows a stored calendar day in Spanish without shifting it. */
function formatDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, date)));
}

/** Band from the deviation alone, before milestones and the projected date. */
function bandFromDeviation(deviation: number): HealthBand {
  if (deviation >= 10) return "ADELANTADO";
  if (deviation >= -10) return "EN_CAMINO";
  if (deviation >= -25) return "EN_RIESGO";
  if (deviation > -40) return "ATRASADO";
  return "CRITICO";
}

/** Keeps the more severe of two bands. */
function worse(current: HealthBand, next: HealthBand): HealthBand {
  return bandRank[next] > bandRank[current] ? next : current;
}

/** Builds the sentence the person reads under the percentage. */
function healthReason(
  band: HealthBand,
  progressPercent: number,
  expectedPercent: number | null,
  overdueMilestones: number,
  overdueTasks: number,
  estimatedDate: string | null,
  targetDate: string,
): string {
  if (band === "SIN_DATOS" || expectedPercent === null) return planContent.healthNoTasks;

  const parts = [
    planContent.healthGap
      .replace("{band}", planContent.healthPhrases[band])
      .replace("{expected}", String(expectedPercent))
      .replace("{actual}", String(progressPercent)),
  ];
  if (overdueMilestones === 1) parts.push(planContent.healthMilestone.replace("{count}", "1"));
  if (overdueMilestones > 1) {
    parts.push(planContent.healthMilestones.replace("{count}", String(overdueMilestones)));
  }
  if (overdueTasks === 1) parts.push(planContent.healthTask.replace("{count}", "1"));
  if (overdueTasks > 1) parts.push(planContent.healthTasks.replace("{count}", String(overdueTasks)));
  if (estimatedDate && estimatedDate > targetDate) {
    parts.push(planContent.healthLate.replace("{date}", formatDay(estimatedDate)));
  }
  return parts.join(" ");
}

/** Compares real progress with the date. The percentage itself is not renamed. */
export function evaluateHealth(input: HealthInput): HealthSnapshot {
  const overdueMilestones = input.overdueMilestones;
  const overdueTasks = input.overdueTasks;
  if (input.taskCount <= 0) {
    return {
      band: "SIN_DATOS",
      progressPercent: 0,
      expectedPercent: null,
      deviation: null,
      overdueMilestones,
      overdueTasks,
      estimatedDate: null,
      reason: planContent.healthNoTasks,
    };
  }

  const start = input.startDate ?? input.createdOn;
  const totalDays = Math.max(1, daysBetween(start, input.targetDate));
  const elapsed = daysBetween(start, input.today);
  const expectedPercent = Math.min(100, Math.round((Math.max(0, elapsed) / totalDays) * 100));
  const progressPercent = Math.min(100, Math.max(0, Math.round(input.progressPercent)));
  const deviation = progressPercent - expectedPercent;

  let estimatedDate: string | null = null;
  if (progressPercent > 0 && elapsed > 0) {
    const pace = progressPercent / 100 / elapsed;
    const daysRemaining = (1 - progressPercent / 100) / pace;
    estimatedDate = addDays(input.today, Math.ceil(daysRemaining - 1e-9));
  }

  let band = bandFromDeviation(deviation);
  if (overdueTasks > 0) band = worse(band, "EN_RIESGO");
  if (overdueMilestones > 0) band = worse(band, "ATRASADO");
  if (estimatedDate && estimatedDate > input.targetDate) {
    const overshoot = daysBetween(input.targetDate, estimatedDate);
    band = worse(band, overshoot > totalDays * 0.2 ? "CRITICO" : "ATRASADO");
  }

  return {
    band,
    progressPercent,
    expectedPercent,
    deviation,
    overdueMilestones,
    overdueTasks,
    estimatedDate,
    reason: healthReason(band, progressPercent, expectedPercent, overdueMilestones, overdueTasks, estimatedDate, input.targetDate),
  };
}
