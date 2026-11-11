"use client";

import { motion, useReducedMotion } from "framer-motion";
import { authContent } from "@/lib/content/auth";
import { cn } from "@/lib/utils/cn";

interface RouteIllustrationProps {
  tone?: "light" | "dark";
}

const CLIMB_S = 2.8;
const HOLD_S = 1.6;
const RESET_S = 0.45;
const CYCLE_S = CLIMB_S + HOLD_S + RESET_S;

const TRAIL =
  "M1.5 131.5H83.5C100.833 131.5 109.5 122.833 109.5 105.5V72.5C109.5 57.1667 118.167 49.5 135.5 49.5H226.5C244.5 49.5 253.5 40.1667 253.5 21.5V1.5H338.5";

const stops = [
  { left: "10%", top: "79%" },
  { left: "32%", top: "46%" },
  { left: "61%", top: "33%" },
  { left: "88%", top: "12%", destination: true },
] as const;

/** Draws the trail and lights each stop in order, then resets like the old journey rail. */
export function RouteIllustration({ tone = "light" }: RouteIllustrationProps) {
  const shouldReduceMotion = useReducedMotion();
  const holdEnd = (CLIMB_S + HOLD_S) / CYCLE_S;
  const segment = CLIMB_S / (stops.length - 1) / CYCLE_S;

  if (shouldReduceMotion) {
    return <RouteStill tone={tone} />;
  }

  return (
    <div className="relative mx-auto aspect-[380/180] w-full max-w-[380px]" aria-hidden>
      <svg viewBox="0 0 380 180" className="absolute inset-0 h-full w-full" fill="none">
        <g transform="translate(18 22)">
          <path d={TRAIL} stroke="#7190F8" strokeWidth="3" strokeLinecap="round" opacity="0.28" />
          <motion.path
            d={TRAIL}
            stroke="#7190F8"
            strokeWidth="3"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: [0, 1, 1, 0] }}
            transition={{
              duration: CYCLE_S,
              ease: "easeInOut",
              repeat: Infinity,
              times: [0, CLIMB_S / CYCLE_S, holdEnd, 1],
            }}
          />
        </g>
      </svg>
      {stops.map((stop, index) => {
        const lightAt = index * segment;
        const pulse = {
          duration: CYCLE_S,
          ease: "easeInOut" as const,
          repeat: Infinity,
          times: [0, lightAt, Math.min(lightAt + 0.04, holdEnd), holdEnd, 1],
        };
        const destination = "destination" in stop && stop.destination;

        return (
          <span
            key={`${stop.left}-${stop.top}`}
            className="absolute size-5 -translate-x-1/2 -translate-y-1/2"
            style={{ left: stop.left, top: stop.top }}
          >
            <span className="absolute inset-0 rounded-full border-2 border-[#7190F8] bg-white" />
            <motion.span
              className={cn(
                "absolute inset-0 rounded-full",
                destination ? "bg-[#2454eb]" : "bg-[#7190F8]",
              )}
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: [0, 0, 1, 1, 0], scale: [0.7, 0.7, 1.15, 1, 0.7] }}
              transition={pulse}
            />
            <motion.span
              className="absolute -inset-1 rounded-full bg-[#91abff]/40"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: [0, 0, 1, 0.35, 0], scale: [0.85, 0.85, 1.05, 1, 0.85] }}
              transition={pulse}
            />
          </span>
        );
      })}
      <motion.span
        className={cn(
          "absolute rounded-md px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap",
          tone === "dark" ? "bg-white/10 text-brand-muted" : "bg-white text-cta",
        )}
        style={{ right: "4%", top: "22%" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, 1, 1, 0] }}
        transition={{
          duration: CYCLE_S,
          ease: "easeInOut",
          repeat: Infinity,
          times: [0, (stops.length - 1) * segment, Math.min((stops.length - 1) * segment + 0.04, holdEnd), holdEnd, 1],
        }}
      >
        {authContent.destination}
      </motion.span>
    </div>
  );
}

/** Full trail when the user prefers no motion. */
function RouteStill({ tone }: { tone: "light" | "dark" }) {
  return (
    <div className="relative mx-auto aspect-[380/180] w-full max-w-[380px]" aria-hidden>
      <svg viewBox="0 0 380 180" className="absolute inset-0 h-full w-full" fill="none">
        <g transform="translate(18 22)">
          <path d={TRAIL} stroke="#7190F8" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
      {stops.map((stop) => {
        const destination = "destination" in stop && stop.destination;
        return (
          <span
            key={`${stop.left}-${stop.top}`}
            className={cn(
              "absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2",
              destination ? "border-[#2454eb] bg-[#2454eb]" : "border-[#7190F8] bg-white",
            )}
            style={{ left: stop.left, top: stop.top }}
          />
        );
      })}
      <span
        className={cn(
          "absolute rounded-md px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap",
          tone === "dark" ? "bg-white/10 text-brand-muted" : "bg-white text-cta",
        )}
        style={{ right: "4%", top: "22%" }}
      >
        {authContent.destination}
      </span>
    </div>
  );
}
