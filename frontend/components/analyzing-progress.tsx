"use client";

import { Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

const STEPS = [
  "Reading the task",
  "Extracting requirements",
  "Identifying risks & questions",
  "Drafting your review",
] as const;

const STEP_INTERVAL_MS = 1100;

/**
 * Time-based progress affordance shown while the request is in flight. It never
 * reaches the final state on its own — the response ends it, so no false "done".
 */
export function AnalyzingProgress() {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveStep((current) => Math.min(current + 1, STEPS.length - 1));
    }, STEP_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-fade-in overflow-hidden rounded-xl border border-border bg-card shadow-sm"
    >
      <div className="h-1 w-full overflow-hidden bg-muted">
        <div className="h-full w-1/3 animate-progress rounded-full bg-gradient-to-r from-transparent via-primary to-transparent" />
      </div>

      <div className="space-y-4 p-5">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
          </span>
          Analyzing your task…
        </div>

        <ul className="space-y-2.5">
          {STEPS.map((label, index) => {
            const isDone = index < activeStep;
            const isActive = index === activeStep;
            return (
              <li key={label} className="flex items-center gap-3 text-sm">
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                    isDone && "border-primary/30 bg-primary/10 text-primary",
                    isActive && "border-primary/40 bg-primary/5 text-primary",
                    !isDone && !isActive && "border-border text-muted-foreground",
                  )}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : isActive ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  )}
                </span>
                <span
                  className={cn(
                    "transition-colors",
                    isActive ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
