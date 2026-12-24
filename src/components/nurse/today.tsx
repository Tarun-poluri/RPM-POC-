import QueueRow from "@/components/staff/ui/queue-row";
import { ButtonLink } from "@/components/ui/button";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import PageHeader from "@/components/ui/page-header";
import StatTile from "@/components/ui/stat-tile";
import { NURSE_PATH } from "@/utils/constant";
import type { QueueGroup } from "@/utils/mock-data/staff";

interface NurseTodayProps {
  queue: QueueGroup[];
}

export default function NurseToday({ queue }: NurseTodayProps) {
  return (
    <>
      <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-[14px] bg-urgent px-[18px] py-3.5 text-white">
        <b>New Urgent alert</b>
        <span className="flex-[1_1_320px] text-[15px]">
          P-0042 Ramesh Kumar · check-in: breathing much worse · just now
        </span>
        <ButtonLink href={NURSE_PATH.ALERT} variant="inverse" size="sm">
          Open
        </ButtonLink>
      </div>
      <PageHeader
        title="Today"
        subtitle="Thursday 17 December · Pulmonary A · working hours 9:00–18:00"
        action={<p className="text-sm text-muted">Updated just now</p>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {queue.map((group) => (
          <StatTile
            key={group.label}
            label={<Chip tone={group.tone}>{group.label}</Chip>}
            value={group.items.length}
          />
        ))}
        <StatTile label="Patients monitored" value="24" />
      </div>
      <Card flush>
        {queue.map((group) => (
          <section key={group.label}>
            <h2 className="flex items-center gap-2.5 border-t border-line bg-surface px-5 py-3.5 text-[15px] font-bold first:border-t-0">
              <Chip tone={group.tone}>{group.label}</Chip>
              {group.title}
            </h2>
            {group.items.map((item) => (
              <QueueRow key={item.code} item={item} />
            ))}
          </section>
        ))}
      </Card>
      <p className="text-[13px] text-muted">
        RPM flags readings for clinician review. It is not an emergency service. Sample data.
      </p>
    </>
  );
}
