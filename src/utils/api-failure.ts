import type { ApiResponse } from "@/types/api-type";

/** The reply an action gives when its call failed, so the component can show why. */
export const apiFailure = (error: unknown): ApiResponse<never> => ({
  success: false,
  message: (error as Error).message,
  data: null,
});
