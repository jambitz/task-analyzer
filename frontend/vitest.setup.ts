import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom does not implement scrollIntoView, which the reviewer calls when a
// result arrives. Stub it so the effect runs safely under test.
Element.prototype.scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
});
