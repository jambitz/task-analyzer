import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { analyzeTask, type AnalyzeResponse } from "../lib/api";

const SAMPLE_RESPONSE: AnalyzeResponse = {
  summary: "A concise summary of the reviewed task.",
  open_questions: ["What is the hard deadline?"],
  risks: ["Scope creep is a risk."],
  next_steps: ["Define acceptance criteria."],
  confidence: "medium",
  meta: { provider_used: "mock", latency_ms: 12, fallback_triggered: false },
};

const VALID_TASK = "We must migrate the legacy authentication service to OAuth2.";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function brokenJsonResponse(status: number): Response {
  return {
    ok: false,
    status,
    json: async () => {
      throw new Error("Unexpected token < in JSON");
    },
  } as unknown as Response;
}

describe("analyzeTask", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts the request and returns the parsed body", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(SAMPLE_RESPONSE));

    const result = await analyzeTask({ task_text: VALID_TASK, provider: "mock" });

    expect(result).toEqual(SAMPLE_RESPONSE);
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(String(url)).toContain("/api/analyze");
    expect((init as RequestInit).method).toBe("POST");
    expect((init as RequestInit).headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({
      task_text: VALID_TASK,
      provider: "mock",
    });
  });

  it("surfaces the server-provided error message", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ message: "Provider 'gemini' requires an API key." }, 400),
    );

    await expect(analyzeTask({ task_text: VALID_TASK, provider: "gemini" })).rejects.toThrow(
      "Provider 'gemini' requires an API key.",
    );
  });

  it("falls back to a generic message when the body is not JSON", async () => {
    vi.mocked(fetch).mockResolvedValue(brokenJsonResponse(502));

    await expect(analyzeTask({ task_text: VALID_TASK, provider: "openrouter" })).rejects.toThrow(
      "Request failed with status 502.",
    );
  });

  it("falls back to a generic message when no message field is present", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ error: "provider_unavailable" }, 500));

    await expect(analyzeTask({ task_text: VALID_TASK, provider: "openrouter" })).rejects.toThrow(
      "Request failed with status 500.",
    );
  });

  it("falls back to a generic message when the message is an empty string", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ message: "" }, 500));

    await expect(analyzeTask({ task_text: VALID_TASK, provider: "openrouter" })).rejects.toThrow(
      "Request failed with status 500.",
    );
  });
});
