import { cn } from "@/utils/class-names";
import type { DataTableProps } from "@/types/components/ui-type";

export default function DataTable<Row>({
  columns,
  rows,
  rowKey,
  rowClassName,
  minWidth,
}: DataTableProps<Row>) {
  return (
    <>
    {/* On a phone the later columns, often the action, are off to the side. */}
    <p className="sticky left-0 w-fit px-3.5 py-2 text-[13px] text-muted sm:hidden">Swipe sideways to see more.</p>
    <table className="w-full border-separate border-spacing-0 text-[15px]" style={{ minWidth }}>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.header}
              scope="col"
              style={{ width: column.width }}
              className="border-b border-line bg-surface px-3.5 py-[11px] text-left text-[13px] font-semibold text-muted"
            >
              <span className={cn(column.hideHeader && "sr-only")}>{column.header}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)} className={cn("group", rowClassName?.(row))}>
            {columns.map((column) => (
              <td
                key={column.header}
                className="border-b border-line-soft p-3.5 align-middle group-last:border-b-0"
              >
                {column.render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </>
  );
}
