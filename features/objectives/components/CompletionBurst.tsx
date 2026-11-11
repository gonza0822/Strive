"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

const PAPER = ["#2454eb", "#91abff", "#19765d", "#0369a1", "#e8b84a"] as const;

const PARTICLE_COUNT = 100;
const LAUNCH_VELOCITY = 70;
const SPREAD = 200;
const PHONE_SPREAD = 70;
const PARTICLE_SIZE = 1.2;
const TICKS = 200;
const SAMPLE_EVERY = 8;
const TIMES = Array.from({ length: TICKS / SAMPLE_EVERY + 1 }, (_, index) => (index * SAMPLE_EVERY) / TICKS);
const DURATION = TICKS / 60;

interface Scrap {
  id: number;
  color: string;
  circle: boolean;
  width: number;
  height: number;
  x: number[];
  y: number[];
  rotate: number[];
  opacity: number[];
}

/** Spread for this screen. Phones use a tighter fan so the burst stays on the page. */
function spreadForScreen(): number {
  return window.matchMedia("(min-width: 640px)").matches ? SPREAD : PHONE_SPREAD;
}

/** Classic burst: straight up from the middle, spread wide, then gravity and drag. */
function buildScraps(): Scrap[] {
  const radAngle = (90 * Math.PI) / 180;
  const radSpread = (spreadForScreen() * Math.PI) / 180;
  const size = 10 * PARTICLE_SIZE;

  return Array.from({ length: PARTICLE_COUNT }, (_, id) => {
    let velocity = LAUNCH_VELOCITY * 0.5 + Math.random() * LAUNCH_VELOCITY;
    const angle = -radAngle + (radSpread / 2 - Math.random() * radSpread);
    const stepX = Math.cos(angle);
    const stepY = Math.sin(angle);
    const tilt = (Math.random() * 0.5 + 0.25) * Math.PI;
    let x = 0;
    let y = 0;
    const xs: number[] = [];
    const ys: number[] = [];
    const rotate: number[] = [];
    const opacity: number[] = [];

    for (let tick = 0; tick <= TICKS; tick += 1) {
      if (tick % SAMPLE_EVERY === 0) {
        xs.push(x);
        ys.push(y);
        rotate.push(((tilt + tick * 0.1) * 180) / Math.PI);
        opacity.push(1 - tick / TICKS);
      }
      x += stepX * velocity;
      y += stepY * velocity + 3;
      velocity *= 0.9;
    }

    const circle = id % 2 === 0;
    return {
      id,
      color: PAPER[id % PAPER.length],
      circle,
      width: circle ? size : size * 0.72,
      height: circle ? size : size * 1.15,
      x: xs,
      y: ys,
      rotate,
      opacity,
    };
  });
}

/** One classic burst when a finished objective is closed. */
export function CompletionBurst({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const [scraps] = useState(buildScraps);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (reduce === null) return;
    if (reduce) {
      onDoneRef.current();
      return;
    }
    const timer = window.setTimeout(() => onDoneRef.current(), DURATION * 1000 + 120);
    return () => window.clearTimeout(timer);
  }, [reduce]);

  if (reduce !== false) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      {scraps.map((scrap) => (
        <motion.span
          key={scrap.id}
          className={scrap.circle ? "absolute rounded-full" : "absolute rounded-[2px]"}
          style={{
            left: "50%",
            top: "60%",
            width: scrap.width,
            height: scrap.height,
            marginLeft: -scrap.width / 2,
            marginTop: -scrap.height / 2,
            backgroundColor: scrap.color,
          }}
          initial={{ x: 0, y: 0, rotate: scrap.rotate[0], opacity: 1 }}
          animate={{ x: scrap.x, y: scrap.y, rotate: scrap.rotate, opacity: scrap.opacity }}
          transition={{ duration: DURATION, times: TIMES, ease: "linear" }}
        />
      ))}
    </div>
  );
}
