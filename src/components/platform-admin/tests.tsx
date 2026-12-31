import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import DataTable from "@/components/ui/data-table";
import PageHeader from "@/components/ui/page-header";
import type { TestsProps } from "@/types/components/platform-admin-type";
import { NO_DATA } from "@/utils/constant";
import type { Column } from "@/types/components/ui-type";
import type { ScenarioResult } from "@/types/system-type";

const COLUMNS: Column<ScenarioResult>[] = [
  {
    header: "Scenario",
    width: "40%",
    render: (result) => (
      <>
        {result.failure ? <b>{result.name}</b> : result.name}
        <span className="block text-[13px] text-muted">{result.requirements.join(", ")}</span>
        {result.failure && <span className="block break-words text-[13px]">{result.failure}</span>}
      </>
    ),
  },
  { header: "Expected", width: "48%", render: (result) => result.expected },
  {
    header: "Result",
    width: "12%",
    render: (result) => <Chip tone={result.passed ? "ok" : "urgent"}>{result.passed ? "Pass" : "Fail"}</Chip>,
  },
];

export default function Tests({ data: { run } }: TestsProps) {
  return (
    <>
      <PageHeader
        title="Scenario tests"
        subtitle={
          run ? (
            <>
              Simulated patients only · last run {run.finishedAt} ·{" "}
              <b className="text-navy">
                {run.passed} of {run.passed + run.failed} passed
              </b>
              <span className="block text-sm">
                Rules {run.ruleVersion} · thresholds version {run.thresholdVersion}
                {!run.complete && " · only some scenarios were run"}
              </span>
            </>
          ) : (
            "Simulated patients only"
          )
        }
      />
      <Card flush>
        {run ? (
          <DataTable
            columns={COLUMNS}
            rows={run.results}
            rowKey={(result) => result.scenario}
            rowClassName={(result) => (result.passed ? undefined : "bg-urgent-soft text-urgent-dark")}
            minWidth={720}
          />
        ) : (
          <p className="px-5 py-4 text-muted">{NO_DATA}</p>
        )}
      </Card>
      <p className="text-[13px] text-muted">
        Run them with <code>npm run test:scenarios</code>. Each run is stored here.
      </p>
    </>
  );
}
