import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AnalyzingProgress } from "../components/analyzing-progress";

const STEPS = [
  "Reading the task",
  "Extracting requirements",
  "Identifying risks & questions",
  "Drafting your review",
];

const STEP_INTERVAL_MS = 1100;

describe("AnalyzingProgress", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders a live status region listing every phase", () => {
    render(<AnalyzingProgress />);

    expect(screen.getByRole("status")).toBeInTheDocument();
    for (const label of STEPS) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("starts on the first phase and advances over time", () => {
    render(<AnalyzingProgress />);

    expect(screen.getByText("Reading the task").className).toContain("text-foreground");

    act(() => {
      vi.advanceTimersByTime(STEP_INTERVAL_MS);
    });

    expect(screen.getByText("Extracting requirements").className).toContain("text-foreground");
    expect(screen.getByText("Reading the task").className).toContain("text-muted-foreground");
  });

  it("never completes on its own — the last phase stays active", () => {
    render(<AnalyzingProgress />);

    act(() => {
      vi.advanceTimersByTime(STEP_INTERVAL_MS * 10);
    });

    const lastStep = screen.getByText("Drafting your review");
    // The final phase is still active, never marked as done.
    expect(lastStep.className).toContain("text-foreground");
    // Earlier phases moved on from the active state.
    expect(screen.getByText("Reading the task").className).toContain("text-muted-foreground");
  });
});
