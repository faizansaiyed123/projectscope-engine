import type {
  AnswerMap,
  CompanyConfiguration,
  DiscoveryEvaluation,
  ProjectBrief,
} from "../types/discovery";

const defaultApiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/+$/, "");

function getApiUrl(baseUrl: string | undefined, path: string): string {
  const base = (baseUrl || defaultApiBaseUrl).replace(/\/+$/, "");
  return `${base}${path}`;
}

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
        } else if (typeof detail === "object" && detail !== null) {
          if ("message" in detail && typeof detail.message === "string") {
            message = detail.message;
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
  baseUrl?: string,
): Promise<CompanyConfiguration> {
  const response = await fetch(
    getApiUrl(
      baseUrl,
      `/v1/configurations/${encodeURIComponent(configurationId)}`,
    ),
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
  baseUrl?: string,
): Promise<DiscoveryEvaluation> {
  const response = await fetch(
    getApiUrl(
      baseUrl,
      `/v1/configurations/${encodeURIComponent(configurationId)}/evaluate`,
    ),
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

export async function generateProjectBrief(
  configurationId: string,
  answers: AnswerMap,
  signal?: AbortSignal,
  baseUrl?: string,
): Promise<ProjectBrief> {
  const response = await fetch(
    getApiUrl(
      baseUrl,
      `/v1/configurations/${encodeURIComponent(configurationId)}/brief`,
    ),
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

  return readResponse<ProjectBrief>(
    response,
    "Generating your project brief",
  );
}
