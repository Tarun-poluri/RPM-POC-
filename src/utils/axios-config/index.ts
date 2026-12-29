import axios from "axios";
import { config } from "../config";
import authInterceptor from "./interceptors/auth-interceptor";
import serverErrorHandler from "./interceptors/server-error-handler";
import successHandler from "./interceptors/success-handler";

const instance = axios.create({
  // The browser calls its own origin; the server needs the full address.
  baseURL: typeof window === "undefined" ? config.APP_URL : "",
  // A full URL passed by mistake can never send the session to another host.
  allowAbsoluteUrls: false,
  // Node's default transport piles listeners onto reused sockets; fetch does not.
  adapter: typeof window === "undefined" ? "fetch" : "xhr",
});

instance.interceptors.request.use(authInterceptor);
instance.interceptors.response.use(successHandler, serverErrorHandler);

export default instance;
