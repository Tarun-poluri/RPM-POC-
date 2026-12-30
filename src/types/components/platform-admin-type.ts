import type { ScenarioData, ServiceStatus, SystemStatus } from "@/types/system-type";

export interface StatusProps {
  initialData: SystemStatus;
}

export type ServiceCardProps = ServiceStatus;

export interface TestsProps {
  data: ScenarioData;
}
