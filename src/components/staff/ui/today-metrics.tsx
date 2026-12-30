import Card from "@/components/ui/card";
import KeyValueList from "@/components/ui/key-value-list";
import StatTile from "@/components/ui/stat-tile";
import type { TodayMetricsProps } from "@/types/components/staff-type";
import { RESPONSE_TARGETS } from "@/utils/constant";

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");

export default function TodayMetrics({ metrics }: TodayMetricsProps) {
  const { acknowledged, medianMinutes, urgentDue, urgentInTime, rules } = metrics;
  return (
    <section aria-label="Response figures" className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">Care team response</h2>
      <p className="text-sm text-muted">All alerts so far for this care team. Simulated patients are not counted.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatTile
          label={`Urgent acknowledged in ${RESPONSE_TARGETS.ACK_MINUTES} min`}
          value={percent(urgentInTime, urgentDue)}
          note={`${urgentInTime} of ${urgentDue} · target ${RESPONSE_TARGETS.ACK_PERCENT}%`}
        />
        <StatTile
          label="Median time to acknowledge"
          value={medianMinutes === null ? "–" : `${Math.round(medianMinutes)} min`}
          note={`From opening, over ${acknowledged} acknowledged`}
        />
      </div>
      <Card title="False-alarm rate by rule">
        <p className="mt-1 text-sm text-muted">
          Share of resolved alerts marked false alarm or device problem. Target under{" "}
          {RESPONSE_TARGETS.FALSE_ALARM_PERCENT}%.
        </p>
        {rules.length ? (
          <KeyValueList
            items={rules.map((row) => ({
              label: row.label,
              value: `${percent(row.falseAlarms, row.resolved)} (${row.falseAlarms} of ${row.resolved})`,
            }))}
          />
        ) : (
          <p className="mt-2 text-muted">No resolved alerts yet.</p>
        )}
      </Card>
    </section>
  );
}
