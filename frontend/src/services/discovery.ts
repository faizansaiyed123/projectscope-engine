import type {
  AnswerMap,
  CompanyConfiguration,
  DiscoveryEvaluation,
} from "../types/discovery";

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

async function readResponse<T>(
  response: Response,
  resource: string,
): Promise<T> {
  if (!response.ok) {
    let message = `${resource} failed with status ${response.status}.`;

    try {
      const payload: unknown = await response.json();
      if (
        typeof payload === "object" &&
        payload !== null &&
        "detail" in payload
      ) {
        const detail = payload.detail;
        if (typeof detail === "string") {
          message = detail;
        } else if (Array.isArray(detail) && detail.length > 0) {
          const firstIssue = detail[0];
          if (
            typeof firstIssue === "object" &&
            firstIssue !== null &&
            "message" in firstIssue &&
            typeof firstIssue.message === "string"
          ) {
            message = firstIssue.message;
          }
        }
      }
    } catch {
      // Keep the HTTP status message when the response has no JSON body.
    }

    throw new Error(message);
  }

  return (await response.json()) as T;
}

export async function getCompanyConfiguration(
  configurationId: string,
  signal?: AbortSignal,
): Promise<CompanyConfiguration> {
  const response = await fetch(
    `${apiBaseUrl}/v1/configurations/${encodeURIComponent(configurationId)}`,
    {
      headers: { Accept: "application/json" },
      signal,
    },
  );

  return readResponse<CompanyConfiguration>(
    response,
    "Loading the company configuration",
  );
}

export async function evaluateDiscovery(
  configurationId: string,
  answers: AnswerMap,
  signal?: AbortSignal,
): Promise<DiscoveryEvaluation> {
  const response = await fetch(
    `${apiBaseUrl}/v1/configurations/${encodeURIComponent(configurationId)}/evaluate`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ answers }),
      signal,
    },
  );

  return readResponse<DiscoveryEvaluation>(
    response,
    "Validating your project answers",
  );
}
