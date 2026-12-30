/** A service on the status screen. `test`: nothing is connected, so nothing is really sent or received. */
export type ServiceStatus = {
  name: string;
  state: "ok" | "test" | "look";
  status: string;
  detail: string;
};

/** A message that failed, named by patient code alone (BR-42): no text, kind or recipient. */
export type FailedMessage = {
  id: string;
  patientCode: string;
  channel: string;
  createdAt: string;
  attempts: number;
};

export type SystemStatus = {
  services: ServiceStatus[];
  failures: FailedMessage[];
  /** All failed messages; `failures` holds the newest of them. */
  failedTotal: number;
  fetchedAt: number;
};

export type ScenarioResult = {
  scenario: string;
  name: string;
  expected: string;
  /** Requirement ids it covers. */
  requirements: string[];
  passed: boolean;
  failure: string | null;
};

export type ScenarioRun = {
  finishedAt: string;
  ruleVersion: string;
  thresholdVersion: number;
  /** Whether every scenario of the library was run. */
  complete: boolean;
  passed: number;
  failed: number;
  results: ScenarioResult[];
};

/** `run` is null before the first stored run. */
export type ScenarioData = { run: ScenarioRun | null };
