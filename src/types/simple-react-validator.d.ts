/** The package ships no types. Only the members the app uses are declared. */
declare module "simple-react-validator" {
  export default class SimpleReactValidator {
    constructor(options?: {
      element?: (message: string) => React.ReactNode;
      validators?: Record<
        string,
        {
          message: string;
          rule: (value: string, params: string[]) => boolean;
          messageReplace?: (message: string, params: string[]) => string;
        }
      >;
      messages?: Record<string, string>;
      /** Redraws the form when the validator shows or hides a message itself. */
      autoForceUpdate?: { forceUpdate: () => void };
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
    /** Fields whose messages `showMessageFor` has turned on. `hideMessages` leaves them on. */
    visibleFields: string[];
  }
}
