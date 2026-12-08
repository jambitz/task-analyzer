export type Provider = "mock" | "openrouter" | "gemini";
export type Confidence = "low" | "medium" | "high";

export interface AnalyzeRequest {
  readonly task_text: string;
  readonly provider: Provider;
  readonly api_key?: string | null;
}

export interface AnalyzeMeta {
  readonly provider_used: string;
  readonly latency_ms: number;
  readonly fallback_triggered: boolean;
}

export interface AnalyzeResponse {
  readonly summary: string;
  readonly open_questions: readonly string[];
  readonly risks: readonly string[];
  readonly next_steps: readonly string[];
  readonly confidence: Confidence;
  readonly meta: AnalyzeMeta;
}

export interface Preset {
  readonly id: string;
  readonly label: string;
  readonly text: string;
}

export const MIN_TASK_LENGTH = 10;
// Mirrors backend `MAX_TASK_LENGTH` so client-side validation matches what the
// server actually accepts (Pydantic remains the final source of truth).
export const MAX_TASK_LENGTH = 5_000;

export const PRESETS: readonly Preset[] = [
  {
    id: "software",
    label: "Software requirement",
    text:
      "We must migrate the legacy authentication service to OAuth2 and OIDC. It should support " +
      "SSO for enterprise users, must rotate tokens securely, and needs a security review plus " +
      "acceptance criteria and a rollback plan before rollout.",
  },
  {
    id: "procurement",
    label: "Procurement / process",
    text:
      "Onboard a new SaaS vendor (a CRM platform) for the customer support team. Run it as a " +
      "gated process: (1) Intake the request capturing the business owner, budget, and target " +
      "go-live date; (2) complete a security review covering SSO/SAML support, data residency, " +
      "current SOC 2 report, and penetration-test results; (3) legal review of the MSA, DPA, " +
      "and SLA, including liability caps, uptime commitments, renewal terms, and termination " +
      "for cause; (4) validate compliance against GDPR and our internal data-classification " +
      "policy before any production data is shared; (5) compare total cost of ownership across " +
      "the two finalist vendors, including per-seat, storage, and support tiers; and (6) define " +
      "an exit plan with guaranteed data export in a standard format and defined data-retention " +
      "and deletion timelines.",
  },
  {
    id: "ambiguous",
    label: "Ambiguous / edge case",
    text: "Make the dashboard faster before Friday",
  },
];

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (data !== null && typeof data === "object" && "message" in data) {
      const message = (data as { message?: unknown }).message;
      if (typeof message === "string" && message.length > 0) {
        return message;
      }
    }
  } catch {
    // Response was not JSON; fall back to a generic message.
  }
  return `Request failed with status ${response.status}.`;
}

export async function analyzeTask(request: AnalyzeRequest): Promise<AnalyzeResponse> {
  const response = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response));
  }

  return (await response.json()) as AnalyzeResponse;
}
