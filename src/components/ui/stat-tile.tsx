interface StatTileProps {
  label: React.ReactNode;
  value: React.ReactNode;
  note?: string;
}

export default function StatTile({ label, value, note }: StatTileProps) {
  return (
    <div className="rounded-[14px] border border-line bg-white px-[18px] py-4">
      <div className="text-sm font-semibold text-muted">{label}</div>
      <b className="mt-1.5 block text-[28px] leading-[1.1]">{value}</b>
      {note && <span className="text-[13px] text-muted">{note}</span>}
    </div>
  );
}
