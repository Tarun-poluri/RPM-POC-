import PatientShell from "@/components/patient/ui/patient-shell";
import type { ChildrenProps } from "@/types/components/common-type";

export default function PatientLayout({ children }: ChildrenProps) {
  return <PatientShell>{children}</PatientShell>;
}
