"use client";

import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Cpu,
  FileText,
  HelpCircle,
  KeyRound,
  ListChecks,
  Loader2,
  ShieldAlert,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { AnalyzingProgress } from "@/components/analyzing-progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  analyzeTask,
  MAX_TASK_LENGTH,
  MIN_TASK_LENGTH,
  PRESETS,
  type AnalyzeResponse,
  type Confidence,
  type Preset,
  type Provider,
} from "@/lib/api";
import {
  collectFormErrors,
  PROVIDER_LABELS,
  PROVIDERS,
  validateField,
  type AnalyzeFormErrors,
  type AnalyzeFormField,
  type AnalyzeFormValues,
} from "@/lib/schema";
import { cn } from "@/lib/utils";

const CONFIDENCE_VARIANT: Record<Confidence, "success" | "warning" | "destructive"> = {
  low: "destructive",
  medium: "warning",
  high: "success",
};

const CONFIDENCE_LABELS: Record<Confidence, string> = {
  low: "Low confidence",
  medium: "Medium confidence",
  high: "High confidence",
};

export function TaskReviewer() {
  const [taskText, setTaskText] = useState("");
  const [provider, setProvider] = useState<Provider>("mock");
  const [apiKey, setApiKey] = useState("");
  const [errors, setErrors] = useState<AnalyzeFormErrors>({});
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const resultRef = useRef<HTMLDivElement | null>(null);


  useEffect(() => {
    if (!result) {
      return;
    }
    const behavior = prefersReducedMotion() ? "auto" : "smooth";
    resultRef.current?.scrollIntoView({ behavior, block: "start" });
  }, [result]);

  const values: AnalyzeFormValues = { task_text: taskText, provider, api_key: apiKey };
  const trimmedLength = taskText.trim().length;
  const requiresApiKey = provider !== "mock";
  const canSubmit =
    !isLoading &&
    trimmedLength >= MIN_TASK_LENGTH &&
    trimmedLength <= MAX_TASK_LENGTH &&
    (!requiresApiKey || apiKey.trim().length > 0);

  const syncFieldError = (nextValues: AnalyzeFormValues, field: AnalyzeFormField) => {
    setErrors((current) => {
      const next = { ...current };
      const message = validateField(nextValues, field);
      if (message) {
        next[field] = message;
      } else {
        delete next[field];
      }
      return next;
    });
  };

  const handleSelectPreset = (preset: Preset) => {
    setTaskText(preset.text);
    setError(null);
    setErrors((current) => {
      const { task_text: _cleared, ...rest } = current;
      return rest;
    });
  };

  const handleTextChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value;
    setTaskText(value);
    setError(null);
    syncFieldError({ ...values, task_text: value }, "task_text");
  };

  const handleTextBlur = () => {
    syncFieldError(values, "task_text");
  };

  const handleProviderChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value as Provider;
    setProvider(value);
    setError(null);
    syncFieldError({ ...values, provider: value }, "api_key");
  };

  const handleApiKeyChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setApiKey(value);
    setError(null);
    syncFieldError({ ...values, api_key: value }, "api_key");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fieldErrors = collectFormErrors(values);
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setIsLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await analyzeTask({
        task_text: values.task_text.trim(),
        provider: values.provider,
        ...(requiresApiKey ? { api_key: values.api_key?.trim() ?? "" } : {}),
      });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unexpected error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const taskError = errors.task_text;
  const apiKeyError = errors.api_key;
  const counterTone = trimmedLength > MAX_TASK_LENGTH ? "text-destructive" : "text-muted-foreground";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8">
      <header className="space-y-5">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground shadow-sm backdrop-blur">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          AI-assisted task triage
        </span>
        <div className="space-y-3">
          <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            <span className="text-gradient">Agent Task Reviewer</span>
          </h1>
          <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
            Turn a rough task into a structured review — summary, open questions, risks, next
            steps, and an honest confidence level.
          </p>
        </div>
      </header>

      <section aria-label="Sample presets" className="space-y-2">
        <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          <Wand2 className="h-3.5 w-3.5" />
          Try a sample
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full bg-card/60 backdrop-blur transition-transform hover:-translate-y-0.5"
              onClick={() => handleSelectPreset(preset)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </section>

      <Card className="bg-card/70 shadow-sm backdrop-blur">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            Review a task
          </CardTitle>
          <CardDescription>
            Describe the work in plain language. Everything stays in your browser until you submit.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="task-text">Task description</Label>
              <Textarea
                id="task-text"
                value={taskText}
                onChange={handleTextChange}
                onBlur={handleTextBlur}
                maxLength={MAX_TASK_LENGTH}
                aria-invalid={taskError ? true : undefined}
                aria-describedby={taskError ? "task-text-error" : "task-text-hint"}
                placeholder="e.g. Migrate the legacy authentication service to OAuth2/OIDC with SSO and a rollback plan..."
              />
              {taskError ? (
                <p
                  id="task-text-error"
                  className="flex items-center gap-1.5 text-xs font-medium text-destructive"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  {taskError}
                </p>
              ) : (
                <p id="task-text-hint" className="text-xs text-muted-foreground">
                  At least {MIN_TASK_LENGTH} characters.
                </p>
              )}
              <p className={cn("text-right font-mono text-xs tabular-nums", counterTone)}>
                {trimmedLength.toLocaleString("en-US")} / {MAX_TASK_LENGTH.toLocaleString("en-US")}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="provider">Provider</Label>
              <Select
                id="provider"
                value={provider}
                onChange={handleProviderChange}
                aria-describedby="provider-hint"
              >
                {PROVIDERS.map((option) => (
                  <option key={option} value={option}>
                    {PROVIDER_LABELS[option]}
                  </option>
                ))}
              </Select>
              <p id="provider-hint" className="text-xs text-muted-foreground">
                {requiresApiKey
                  ? "Real providers call an external model. Your key is sent per request only."
                  : "Runs fully offline with deterministic output — no credentials required."}
              </p>
            </div>

            {requiresApiKey && (
              <div className="animate-fade-in space-y-2">
                <Label htmlFor="api-key">API key</Label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="api-key"
                    type="password"
                    value={apiKey}
                    autoComplete="off"
                    onChange={handleApiKeyChange}
                    aria-invalid={apiKeyError ? true : undefined}
                    aria-describedby={apiKeyError ? "api-key-error" : "api-key-hint"}
                    className="pl-9"
                    placeholder="Paste your provider key"
                  />
                </div>
                {apiKeyError ? (
                  <p
                    id="api-key-error"
                    className="flex items-center gap-1.5 text-xs font-medium text-destructive"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {apiKeyError}
                  </p>
                ) : (
                  <p id="api-key-hint" className="text-xs text-muted-foreground">
                    Held in memory only — never stored or logged.
                  </p>
                )}
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={!canSubmit}
              className="group w-full bg-gradient-to-b from-primary to-primary/90 shadow-sm transition-transform hover:-translate-y-0.5 sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze task
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {isLoading && <AnalyzingProgress />}

      {error && (
        <Alert variant="destructive" className="animate-fade-in">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {result && (
        <div ref={resultRef} className="scroll-mt-6">
          <ResultView result={result} />
        </div>
      )}
    </div>
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function ResultView({ result }: { readonly result: AnalyzeResponse }) {
  return (
    <Card
      aria-label="Analysis result"
      className="animate-result-in bg-card/80 shadow-md backdrop-blur"
    >
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Review
          </CardTitle>
          <Badge variant={CONFIDENCE_VARIANT[result.confidence]}>
            {CONFIDENCE_LABELS[result.confidence]}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="animate-step-in rounded-lg border border-border bg-secondary/50 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="h-4 w-4 text-muted-foreground" />
            Summary
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-foreground">{result.summary}</p>
        </div>

        <ResultList
          delay={60}
          icon={<HelpCircle className="h-4 w-4 text-muted-foreground" />}
          title="Open questions"
          items={result.open_questions}
        />
        <ResultList
          delay={120}
          icon={<ShieldAlert className="h-4 w-4 text-muted-foreground" />}
          title="Risks"
          items={result.risks}
        />
        <ResultList
          delay={180}
          icon={<ListChecks className="h-4 w-4 text-muted-foreground" />}
          title="Next steps"
          items={result.next_steps}
        />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-4 font-mono text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5" />
            {result.meta.provider_used}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            {result.meta.latency_ms} ms
          </span>
          {result.meta.fallback_triggered && <span>fallback applied</span>}
        </div>
      </CardContent>
    </Card>
  );
}

function ResultList({
  icon,
  title,
  items,
  delay = 0,
}: {
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly items: readonly string[];
  readonly delay?: number;
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="animate-step-in" style={{ animationDelay: `${delay}ms` }}>
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        {icon}
        {title}
      </h3>
      <ul className="mt-2 space-y-1.5 text-sm text-foreground">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
            <span className="leading-relaxed">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
