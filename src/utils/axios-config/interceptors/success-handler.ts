import type { AxiosResponse } from "axios";

const successHandler = (response: AxiosResponse) =>
  ({ data: response.data, success: true }) as unknown as AxiosResponse;

export default successHandler;
