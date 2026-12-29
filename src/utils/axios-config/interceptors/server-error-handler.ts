import type { AxiosError, AxiosResponse } from "axios";
import type { ApiResponse } from "@/types/api-type";
import { ERROR_MESSAGE } from "@/utils/constant";

/** Turns every failed request into one shape, so nothing above has to catch axios errors. */
const serverErrorHandler = (error: AxiosError<ApiResponse<null>>) =>
  ({
    success: false,
    status: error.response?.status,
    message: error.response ? error.response.data?.message || ERROR_MESSAGE.UNKNOWN : ERROR_MESSAGE.OFFLINE,
  }) as unknown as AxiosResponse;

export default serverErrorHandler;
