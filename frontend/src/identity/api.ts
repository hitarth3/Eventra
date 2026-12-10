import { HttpError, requestJson } from "../shared/http";

export type User = {
  id: string;
  email: string;
  role: "attendee" | "admin";
};

type Credentials = { email: string; password: string };
type FieldErrors = Partial<Record<keyof Credentials, string>>;

export type Session = {
  accessToken: string;
  expiresIn: number;
  user: User;
};

export class AuthError extends Error {
  constructor(message: string, readonly fields: FieldErrors = {}) {
    super(message);
  }
}

async function authRequest<T>(path: string, options?: RequestInit): Promise<T> {
  try {
    return await requestJson<T>(`/api/auth/${path}`, options);
  } catch (issue) {
    if (issue instanceof HttpError) {
      throw new AuthError(issue.message || "Eventra is temporarily unavailable. Please try again.", issue.fields);
    }
    throw issue;
  }
}

function postCredentials<T>(path: "login" | "register", credentials: Credentials) {
  return authRequest<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  });
}

export function registerAccount(credentials: Credentials) {
  return postCredentials<User>("register", credentials);
}

export async function signIn(credentials: Credentials): Promise<Session> {
  const session = await postCredentials<Session>("login", credentials);
  const user = await authRequest<User>("me", {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  return { ...session, user };
}
