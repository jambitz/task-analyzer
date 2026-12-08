import { z } from "zod";

import { MAX_TASK_LENGTH, MIN_TASK_LENGTH } from "./api";

export const PROVIDERS = ["mock", "openrouter", "gemini"] as const;

export const providerSchema = z.enum(PROVIDERS);

export const PROVIDER_LABELS: Record<(typeof PROVIDERS)[number], string> = {
  mock: "Mock (offline, no key)",
  openrouter: "OpenRouter",
  gemini: "Gemini",
};

/**
 * Client-side mirror of the server contract. Pydantic remains the final
 * source of truth; this schema only powers fast, field-level UX feedback.
 */
export const analyzeFormSchema = z
  .object({
    task_text: z
      .string()
      .trim()
      .min(MIN_TASK_LENGTH, {
        message: `Please describe the task in at least ${MIN_TASK_LENGTH} characters.`,
      })
      .max(MAX_TASK_LENGTH, {
        message: `Keep it under ${MAX_TASK_LENGTH.toLocaleString("en-US")} characters.`,
      }),
    provider: providerSchema,
    api_key: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    const requiresKey = value.provider !== "mock";
    if (requiresKey && (value.api_key ?? "").trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["api_key"],
        message: "An API key is required for real providers.",
      });
    }
  });

export type AnalyzeFormValues = z.infer<typeof analyzeFormSchema>;
export type AnalyzeFormField = keyof AnalyzeFormValues;
export type AnalyzeFormErrors = Partial<Record<AnalyzeFormField, string>>;


export function validateField(
  values: AnalyzeFormValues,
  field: AnalyzeFormField,
): string | undefined {
  const result = analyzeFormSchema.safeParse(values);
  if (result.success) {
    return undefined;
  }
  const issue = result.error.issues.find((candidate) => candidate.path[0] === field);
  return issue?.message;
}

export function collectFormErrors(values: AnalyzeFormValues): AnalyzeFormErrors {
  const result = analyzeFormSchema.safeParse(values);
  if (result.success) {
    return {};
  }
  const errors: AnalyzeFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as AnalyzeFormField] = issue.message;
    }
  }
  return errors;
}
