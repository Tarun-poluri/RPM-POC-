import { cn } from "@/utils/class-names";

export type Column<Row> = {
  header: string;
  /** Column width, e.g. "20%". */
  width: string;
  /** Keeps the header for screen readers only. */
  hideHeader?: boolean;
  render: (row: Row) => React.ReactNode;
};

interface DataTableProps<Row> {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  rowClassName?: (row: Row) => string | undefined;
  /** Width in pixels below which the table scrolls sideways. */
  minWidth: number;
}

export default function DataTable<Row>({
  columns,
  rows,
  rowKey,
  rowClassName,
  minWidth,
}: DataTableProps<Row>) {
  return (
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
  );
}
