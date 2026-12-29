import { Button, TextButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import type { Column } from "@/types/components/ui-type";
import PageHeader from "@/components/ui/page-header";
import type { Scenario } from "@/utils/mock-data/admin";
import type { TestsProps } from "@/types/components/platform-admin-type";

const COLUMNS: Column<Scenario>[] = [
  {
    header: "Scenario",
    width: "40%",
    render: (scenario) =>
      scenario.failure ? (
        <>
          <b>{scenario.name}</b>
          <span className="block text-[13px]">{scenario.failure}</span>
        </>
      ) : (
        scenario.name
      ),
  },
  { header: "Expected", width: "38%", render: (scenario) => scenario.expected },
  {
    header: "Result",
    width: "12%",
    render: (scenario) => (
      <Chip tone={scenario.failure ? "urgent" : "ok"}>{scenario.failure ? "Fail" : "Pass"}</Chip>
    ),
  },
  {
    header: "Action",
    width: "10%",
    hideHeader: true,
    render: (scenario) => <TextButton>{scenario.failure ? "Details" : "Run"}</TextButton>,
  },
];

export default function Tests({ scenarios }: TestsProps) {
  const passed = scenarios.filter((scenario) => !scenario.failure).length;

  return (
    <>
      <PageHeader
        title="Scenario tests"
        subtitle={
          <>
            Simulated patients only · last full run 06:00 today ·{" "}
            <b className="text-navy">{passed} of {scenarios.length} passed</b>
          </>
        }
        action={<Button>Run all {scenarios.length}</Button>}
      />
      <Card flush>
        <DataTable
          columns={COLUMNS}
          rows={scenarios}
          rowKey={(scenario) => scenario.name}
          rowClassName={(scenario) => (scenario.failure ? "bg-urgent-soft text-urgent-dark" : undefined)}
          minWidth={860}
        />
      </Card>
      <p className="text-[13px] text-muted">Tests use the simulator and the ROOK sandbox, never real patients. Sample data.</p>
    </>
  );
}
