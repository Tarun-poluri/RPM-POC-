/** `whole_between:low,high`, for `simple-react-validator`. */
export const WHOLE_BETWEEN = {
  message: ":attribute must be a whole number from :low to :high",
  rule: (value: string, params: string[]) =>
    /^\d+$/.test(value) && Number(value) >= Number(params[0]) && Number(value) <= Number(params[1]),
  messageReplace: (message: string, params: string[]) => message.replace(":low", params[0]).replace(":high", params[1]),
};
