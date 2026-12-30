/** The package ships no types. Only the members the app uses are declared. */
declare module "simple-react-validator" {
  export default class SimpleReactValidator {
    constructor(options?: {
      element?: (message: string) => React.ReactNode;
      validators?: Record<string, { message: string; rule: (value: string) => boolean }>;
      messages?: Record<string, string>;
    });
    message(
      field: string,
      value: unknown,
      rules: string | Array<string | object>,
      options?: { messages?: Record<string, string> },
    ): React.ReactNode;
    allValid(): boolean;
    showMessages(): void;
    showMessageFor(field: string): void;
    hideMessages(): void;
    purgeFields(): void;
  }
}
