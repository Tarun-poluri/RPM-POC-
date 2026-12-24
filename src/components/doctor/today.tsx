import QueueRow from "@/components/staff/ui/queue-row";
import Card from "@/components/ui/card";
import Chip from "@/components/ui/chip";
import PageHeader from "@/components/ui/page-header";
import StatTile from "@/components/ui/stat-tile";
import type { QueueItem } from "@/utils/mock-data/staff";

interface DoctorTodayProps {
  needsYou: QueueItem[];
  reviews: QueueItem[];
  stats: { label: string; value: string; note?: string }[];
}

export default function DoctorToday({ needsYou, reviews, stats }: DoctorTodayProps) {
  const sections = [
    { title: "Needs you", tone: "info" as const, items: needsYou },
    { title: "Waiting for your review", tone: "gap" as const, items: reviews },
  ];

  return (
    <>
      <PageHeader
        title="Today"
        subtitle="Thursday 17 December · Pulmonary A · you're on call tonight"
        action={<p className="text-sm text-muted">Updated just now</p>}
      />
      {sections.map((section) => (
        <Card key={section.title} flush>
          <div className="flex items-center gap-2.5 px-5 py-4">
            <h2 className="text-lg font-bold">{section.title}</h2>
            <Chip tone={section.tone}>{section.items.length}</Chip>
          </div>
          {section.items.map((item) => (
            <QueueRow key={item.code} item={item} />
          ))}
        </Card>
      ))}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Care team today</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((stat) => (
            <StatTile key={stat.label} {...stat} />
          ))}
        </div>
      </section>
      <p className="text-[13px] text-muted">RPM flags readings for clinician review. Sample data.</p>
    </>
  );
}
