import { describe, expect, it } from "vitest";

import { MAX_TASK_LENGTH } from "../lib/api";
import {
  analyzeFormSchema,
  collectFormErrors,
  PROVIDER_LABELS,
  PROVIDERS,
  providerSchema,
  validateField,
  type AnalyzeFormValues,
} from "../lib/schema";

const VALID_TASK = "We must migrate the legacy authentication service to OAuth2 and OIDC.";

function values(overrides: Partial<AnalyzeFormValues> = {}): AnalyzeFormValues {
  return { task_text: VALID_TASK, provider: "mock", api_key: "", ...overrides };
}

describe("analyzeFormSchema", () => {
  it("accepts a valid mock submission", () => {
    expect(analyzeFormSchema.safeParse(values()).success).toBe(true);
  });

  it("trims task_text before validating", () => {
    const parsed = analyzeFormSchema.parse(values({ task_text: `   ${VALID_TASK}   ` }));
    expect(parsed.task_text).toBe(VALID_TASK);
  });

  it("allows an empty api_key for the mock provider", () => {
    expect(analyzeFormSchema.safeParse(values({ provider: "mock", api_key: "" })).success).toBe(true);
  });
});

describe("validateField", () => {
  it("rejects a task shorter than the minimum", () => {
    expect(validateField(values({ task_text: "short" }), "task_text")).toMatch(
      /at least 10 characters/i,
    );
  });

  it("rejects whitespace-only task text", () => {
    expect(validateField(values({ task_text: "            " }), "task_text")).toBeDefined();
  });

  it("rejects a task longer than the maximum", () => {
    const tooLong = "x".repeat(MAX_TASK_LENGTH + 1);
    expect(validateField(values({ task_text: tooLong }), "task_text")).toMatch(/5,000/);
  });

  it("returns undefined for a field that is itself valid", () => {
    // task_text is fine even though api_key is missing for a real provider.
    const message = validateField(values({ provider: "openrouter", api_key: "" }), "task_text");
    expect(message).toBeUndefined();
  });

  it("flags a missing api_key for real providers", () => {
    expect(validateField(values({ provider: "openrouter", api_key: "" }), "api_key")).toMatch(
      /api key is required/i,
    );
  });
});

describe("collectFormErrors", () => {
  it("returns an empty object for a valid form", () => {
    expect(collectFormErrors(values())).toEqual({});
  });

  it("requires an api key for real providers", () => {
    const errors = collectFormErrors(values({ provider: "openrouter", api_key: "" }));
    expect(errors.api_key).toMatch(/api key is required/i);
  });

  it("treats a whitespace-only api key as missing", () => {
    const errors = collectFormErrors(values({ provider: "gemini", api_key: "   " }));
    expect(errors.api_key).toBeDefined();
  });

  it("accepts a real provider when an api key is present", () => {
    expect(collectFormErrors(values({ provider: "openrouter", api_key: "sk-test" }))).toEqual({});
  });
});

describe("providerSchema", () => {
  it("rejects an unsupported provider", () => {
    expect(providerSchema.safeParse("openai").success).toBe(false);
  });

  it("labels every supported provider", () => {
    for (const provider of PROVIDERS) {
      expect(PROVIDER_LABELS[provider]).toBeTruthy();
    }
  });
});
