import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TaskReviewer } from "../components/TaskReviewer";
import type { AnalyzeResponse } from "../lib/api";

const SAMPLE_RESPONSE: AnalyzeResponse = {
  summary: "A concise summary of the reviewed task.",
  open_questions: ["What is the hard deadline?"],
  risks: ["Scope creep is a risk."],
  next_steps: ["Define acceptance criteria."],
  confidence: "medium",
  meta: { provider_used: "mock", latency_ms: 12, fallback_triggered: false },
};

const SAMPLE_TASK = "We must migrate the legacy authentication service to OAuth2.";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe("TaskReviewer", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows a loading state while in flight and renders the full review", async () => {
    let resolveFetch: (value: Response) => void = () => undefined;
    const pending = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.mocked(fetch).mockReturnValue(pending);

    render(<TaskReviewer />);

    await userEvent.type(screen.getByLabelText(/task description/i), SAMPLE_TASK);
    await userEvent.click(screen.getByRole("button", { name: /analyze task/i }));

    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /analyzing/i })).toBeDisabled();

    resolveFetch(jsonResponse(SAMPLE_RESPONSE));

    expect(await screen.findByText(SAMPLE_RESPONSE.summary)).toBeInTheDocument();
    expect(screen.getByText(SAMPLE_RESPONSE.open_questions[0])).toBeInTheDocument();
    expect(screen.getByText(SAMPLE_RESPONSE.risks[0])).toBeInTheDocument();
    expect(screen.getByText(SAMPLE_RESPONSE.next_steps[0])).toBeInTheDocument();
    expect(screen.getByText(/medium confidence/i)).toBeInTheDocument();
  });

  it("submits the task text and provider", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(SAMPLE_RESPONSE));

    render(<TaskReviewer />);
    await userEvent.type(screen.getByLabelText(/task description/i), SAMPLE_TASK);
    await userEvent.click(screen.getByRole("button", { name: /analyze task/i }));

    await screen.findByText(SAMPLE_RESPONSE.summary);
    const [, init] = vi.mocked(fetch).mock.calls[0];
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body.provider).toBe("mock");
    expect(body.task_text).toBe(SAMPLE_TASK);
  });

  it("renders a visible error alert and preserves the input when the API fails", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("Upstream provider timed out."));

    render(<TaskReviewer />);
    const textarea = screen.getByLabelText(/task description/i);
    await userEvent.type(textarea, SAMPLE_TASK);
    await userEvent.click(screen.getByRole("button", { name: /analyze task/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/upstream provider timed out/i);
    expect(textarea).toHaveValue(SAMPLE_TASK);
  });

  it("disables submission until the input meets the minimum length", async () => {
    render(<TaskReviewer />);

    const submitButton = screen.getByRole("button", { name: /analyze task/i });
    expect(submitButton).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/task description/i), SAMPLE_TASK);
    expect(submitButton).toBeEnabled();
  });

  it("validates fields client-side and clears field errors in real time", async () => {
    render(<TaskReviewer />);

    const textarea = screen.getByLabelText(/task description/i);
    await userEvent.type(textarea, "short");
    await userEvent.tab();

    expect(textarea).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/please describe the task/i)).toBeInTheDocument();

    await userEvent.type(textarea, " but now long enough to pass validation");
    expect(textarea).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText(/please describe the task/i)).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText(/provider/i), "openrouter");
    const apiKey = screen.getByLabelText(/api key/i);
    expect(apiKey).toHaveAttribute("aria-invalid", "true");

    await userEvent.type(apiKey, "sk-test-key");
    expect(apiKey).not.toHaveAttribute("aria-invalid", "true");
  });
});
