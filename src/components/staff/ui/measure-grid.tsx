import TrendChart from "@/components/ui/trend-chart";
import type { MeasureGridProps } from "@/types/components/staff-type";
import { BASELINE } from "@/utils/constant";

/** Each watch measurement over its usual range. */
export default function MeasureGrid({ measures }: MeasureGridProps) {
  return (
    <div className="mt-3 grid gap-x-8 gap-y-6 md:grid-cols-2">
      {measures.map((measure) => (
        <div key={measure.key} role="group" aria-label={measure.label} className="flex min-w-0 flex-col gap-1.5">
          <h3 className="font-semibold">{measure.label}</h3>
          {measure.chart ? (
            <TrendChart {...measure.chart} />
          ) : (
            <p className="text-muted">No watch data in the last 14 days.</p>
          )}
          <p className="text-sm text-muted">
            {measure.usual || `No usual range yet: ${measure.validDays} of ${BASELINE.WINDOW} days with data`}
          </p>
          {measure.frozenSince && (
            <p className="text-sm text-muted">Held since {measure.frozenSince} while an alert is open.</p>
          )}
        </div>
      ))}
    </div>
  );
}
