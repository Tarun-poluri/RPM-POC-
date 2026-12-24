import type { KeyValue } from "@/types/ui-type";

interface KeyValueListProps {
  items: KeyValue[];
}

/** Label on the left, value on the right, divided rows. */
export default function KeyValueList({ items }: KeyValueListProps) {
  return (
    <dl className="mt-1.5 divide-y divide-line-soft">
      {items.map(({ label, value }) => (
        <div key={label} className="flex justify-between gap-3 py-3 text-[15px]">
          <dt>{label}</dt>
          <dd className="text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
