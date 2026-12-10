type ApiProblem = {
  detail?: string;
  fields?: Record<string, string>;
  code?: string;
  seatsAvailable?: number;
};

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly code?: string,
    readonly seatsAvailable?: number,
  ) {
    super(message);
  }
}

export async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  if (!response.ok) {
    let problem: ApiProblem | undefined;
    if (response.headers.get("Content-Type")?.includes("application/problem+json")) {
      try {
        problem = await response.json() as ApiProblem;
      } catch {
        // The status is still useful when a proxy returns a malformed problem body.
      }
    }
    throw new HttpError(response.status, problem?.detail ?? "", problem?.fields, problem?.code, problem?.seatsAvailable);
  }
  return response.status === 204 ? undefined as T : response.json();
}
