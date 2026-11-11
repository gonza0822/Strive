"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { authContent } from "@/lib/content/auth";
import { BrandLockup } from "@/components/layout/BrandLockup";
import { Icon } from "@/components/layout/Icon";
import { RouteIllustration } from "@/components/layout/RouteIllustration";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { RegisterForm } from "@/features/auth/components/RegisterForm";

interface AuthExperienceProps {
  googleEnabled: boolean;
}

/** Resolves login vs register from the current path. */
function screenFromPath(pathname: string) {
  return pathname.includes("/register") ? "register" : "login";
}

/** Split sign-in: brand story on the left, the form on the right. */
export function AuthExperience({ googleEnabled }: AuthExperienceProps) {
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const isRegister = screenFromPath(pathname) === "register";

  const formFallback = (
    <div className="h-40 animate-pulse rounded-lg bg-wash" aria-hidden />
  );

  const form = isRegister ? (
    <RegisterForm googleEnabled={googleEnabled} />
  ) : (
    <Suspense fallback={formFallback}>
      <LoginForm googleEnabled={googleEnabled} />
    </Suspense>
  );

  return (
    <main className="flex min-h-svh flex-1 flex-col bg-surface lg:flex-row">
      <section className="flex flex-col gap-8 bg-brand px-6 py-8 text-white sm:px-10 lg:w-[46%] lg:max-w-[660px] lg:justify-between lg:px-16 lg:py-16">
        <BrandLockup href="/login" tone="onBrand" />
        <div className="hidden flex-col gap-6 lg:flex">
          <p className="text-[11px] font-semibold tracking-wide text-brand-muted uppercase">
            {authContent.storyEyebrow}
          </p>
          <h2 className="text-4xl leading-[1.07] font-bold xl:text-[3.5rem]">
            {authContent.storyTitleLead}{" "}
            <span className="text-signal">{authContent.storyTitleAccent}</span>
          </h2>
          <p className="max-w-md text-base leading-relaxed text-brand-muted">{authContent.storyBody}</p>
          <RouteIllustration tone="dark" />
          <p className="text-[11px] text-brand-muted uppercase">{authContent.storyStepsTitle}</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5">
            {authContent.storySteps.map((step) => (
              <div key={step.id}>
                <p className="text-[11px] font-bold text-signal">{step.id}</p>
                <p className="mt-2 text-[15px] font-semibold">{step.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-brand-muted">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-1 flex-col justify-between px-6 py-8 sm:px-12 lg:px-24 lg:py-12">
        <p className="text-right text-[13px] text-muted">
          {isRegister ? authContent.loginPrompt : authContent.registerPrompt}{" "}
          <Link
            href={isRegister ? "/login" : "/register"}
            className="cursor-pointer font-semibold text-cta hover:text-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
          >
            {isRegister ? authContent.loginLink : authContent.registerLink}
          </Link>
        </p>

        <motion.div
          className="mx-auto w-full max-w-md py-6 lg:py-10"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="flex size-[46px] items-center justify-center rounded-xl bg-wash text-cta">
            <Icon name="arrowUpRight" className="h-6 w-6" />
          </span>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink">
            {isRegister ? authContent.registerHeading : authContent.loginHeading}
          </h1>
          <p className="mt-2 text-[15px] leading-6 text-muted">
            {isRegister ? authContent.registerLead : authContent.loginLead}
          </p>
          <div className="mt-7">{form}</div>
          {!isRegister ? (
            <p className="mt-5 text-center text-[13px] leading-6 text-muted">{authContent.registerHint}</p>
          ) : null}
        </motion.div>

        <p className="text-[11px] text-faint">{authContent.copyright}</p>
      </section>
    </main>
  );
}
