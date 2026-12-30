/** What every endpoint returns. */
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

/** What the axios interceptors hand back: the endpoint's reply in `data`, or why there is none. */
export interface ApiResult<T> {
  success: boolean;
  status?: number;
  message?: string;
  data?: ApiResponse<T>;
}

export type PatientAuthMode = "signin" | "signup";

/** The second argument of an endpoint under `[id]`. */
export type PatientRouteContext = { params: Promise<{ id: string }> };
