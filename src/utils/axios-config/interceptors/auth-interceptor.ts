import type { InternalAxiosRequestConfig } from "axios";

/**
 * The session lives in httpOnly cookies. The browser sends them by itself; during a server
 * render they are copied from the incoming request.
 */
const authInterceptor = async (config: InternalAxiosRequestConfig) => {
  if (typeof window === "undefined") {
    // Imported here so that `next/headers` stays out of the browser bundle.
    const { cookies } = await import("next/headers");
    config.headers.set("cookie", (await cookies()).toString());
  }
  return config;
};

export default authInterceptor;
