"use client";

import { motion, useReducedMotion } from "framer-motion";
import { authContent } from "@/lib/content/auth";

const STEP_COUNT = authContent.steps.length;
const CLIMB_S = 2.8;
const HOLD_S = 1.6;
const RESET_S = 0.45;
const CYCLE_S = CLIMB_S + HOLD_S + RESET_S;
const SEGMENT_S = CLIMB_S / Math.max(1, STEP_COUNT - 1);

interface AuthJourneyRailProps {
  /** `onBrand` = light rail for the blue sliding overlay. */
  tone?: "default" | "onBrand";
}

/** Progressive journey: steps and connectors stay lit until the cycle resets. */
export function AuthJourneyRail({ tone = "default" }: AuthJourneyRailProps) {
  const shouldReduceMotion = useReducedMotion();
  const onBrand = tone === "onBrand";
  const idleDot = onBrand ? "bg-white/25 ring-white/35" : "bg-wash ring-cta/25";
  const activeDot = onBrand ? "bg-white" : "bg-cta";
  const glow = onBrand ? "bg-white/25" : "bg-cta/25";
  const track = onBrand ? "bg-white/25" : "bg-border";
  const fill = onBrand ? "bg-white" : "bg-cta";
  const idClass = onBrand
    ? "font-mono text-sm font-semibold text-white/80"
    : "font-mono text-sm font-semibold text-cta";
  const labelClass = onBrand
    ? "text-sm font-medium text-white"
    : "text-sm font-medium text-ink";

  if (shouldReduceMotion) {
    return (
      <ol className="mt-4">
        {authContent.steps.map((step, index) => (
          <li key={step.id} className="flex gap-3">
            <div className="flex w-6 flex-col items-center self-stretch">
              <span className={`size-2.5 shrink-0 rounded-full ${activeDot}`} />
              {index < STEP_COUNT - 1 ? (
                <span className={`my-1 w-px min-h-8 flex-1 ${fill} opacity-50`} />
              ) : null}
            </div>
            <div className="pb-5 last:pb-0">
              <span className={idClass}>{step.id}</span>
              <p className={labelClass}>{step.label}</p>
            </div>
          </li>
        ))}
      </ol>
    );
  }

  const holdEnd = (CLIMB_S + HOLD_S) / CYCLE_S;

  return (
    <ol className="mt-4">
      {authContent.steps.map((step, index) => {
        const lightAt = (index * SEGMENT_S) / CYCLE_S;
        const isLast = index === STEP_COUNT - 1;

        return (
          <li key={step.id} className="flex gap-3">
            <div className="flex w-6 flex-col items-center self-stretch">
              <span className="relative z-10 mt-1 flex size-2.5 shrink-0 items-center justify-center">
                <span className={`absolute inset-0 rounded-full ring-2 ${idleDot}`} />
                <motion.span
                  aria-hidden
                  className={`absolute inset-0 rounded-full ${activeDot}`}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{
                    opacity: [0, 0, 1, 1, 0],
                    scale: [0.7, 0.7, 1.2, 1, 0.7],
                  }}
                  transition={{
                    duration: CYCLE_S,
                    ease: "easeInOut",
                    repeat: Infinity,
                    times: [0, lightAt, Math.min(lightAt + 0.04, holdEnd), holdEnd, 1],
                  }}
                />
                <motion.span
                  aria-hidden
                  className={`pointer-events-none absolute -inset-1 rounded-full ${glow}`}
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{
                    opacity: [0, 0, 1, 0.35, 0],
                    scale: [0.85, 0.85, 1.05, 1, 0.85],
                  }}
                  transition={{
                    duration: CYCLE_S,
                    ease: "easeInOut",
                    repeat: Infinity,
                    times: [0, lightAt, Math.min(lightAt + 0.04, holdEnd), holdEnd, 1],
                  }}
                />
              </span>
              {!isLast ? (
                <span className={`relative my-1 w-px min-h-8 flex-1 overflow-hidden ${track}`}>
                  <motion.span
                    aria-hidden
                    className={`absolute inset-0 origin-top ${fill}`}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: [0, 0, 1, 1, 0] }}
                    transition={{
                      duration: CYCLE_S,
                      ease: "easeInOut",
                      repeat: Infinity,
                      times: [
                        0,
                        lightAt,
                        (index * SEGMENT_S + SEGMENT_S) / CYCLE_S,
                        holdEnd,
                        1,
                      ],
                    }}
                  />
                </span>
              ) : null}
            </div>
            <motion.div
              className="pb-5 last:pb-0"
              initial={{ opacity: 0.38 }}
              animate={{ opacity: [0.38, 0.38, 1, 1, 0.38] }}
              transition={{
                duration: CYCLE_S,
                ease: "easeInOut",
                repeat: Infinity,
                times: [0, lightAt, Math.min(lightAt + 0.04, holdEnd), holdEnd, 1],
              }}
            >
              <span className={idClass}>{step.id}</span>
              <p className={labelClass}>{step.label}</p>
            </motion.div>
          </li>
        );
      })}
    </ol>
  );
}
