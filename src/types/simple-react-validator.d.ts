/** The package ships no types. Only the members the app uses are declared. */
declare module "simple-react-validator" {
  export default class SimpleReactValidator {
    constructor(options?: { element?: (message: string) => React.ReactNode });
    message(field: string, value: unknown, rules: string | Array<string | object>): React.ReactNode;
    allValid(): boolean;
    showMessages(): void;
    hideMessages(): void;
    purgeFields(): void;
  }
}
