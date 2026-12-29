import type { Service, FailedMessage, Scenario } from "@/utils/mock-data/admin";

export interface StatusProps {
  services: Service[];
  failures: FailedMessage[];
}

export interface TestsProps {
  scenarios: Scenario[];
}
