import type { NavItem, Tone, KeyValue, Trend } from "@/types/ui-type";

export interface AppNavProps {
  /** For a blue background. */
  inverted?: boolean;
  className?: string;
  label: string;
  items: NavItem[];
}

export interface BrandProps {
  /** Word after "RPM", e.g. "Care". */
  product: string;
  /** For a blue background. */
  inverted?: boolean;
}

export type ButtonVariant = "primary" | "ghost" | "danger" | "sky" | "inverse" | "outline-light";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonStyleProps {
  /** Colour style. */
  variant?: ButtonVariant;
  /** `lg` is full width. */
  size?: ButtonSize;
  className?: string;
}

export interface CardProps {
  children: React.ReactNode;
  /** Optional heading shown at the top. */
  title?: React.ReactNode;
  /** Content aligned to the right of the title. */
  aside?: React.ReactNode;
  /** Removes padding so tables and rows can reach the edges. */
  flush?: boolean;
  className?: string;
}

export interface ChipProps {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}

export interface ChoiceRowProps extends React.InputHTMLAttributes<HTMLInputElement> {
  type: "radio" | "checkbox";
  label: string;
  description?: string;
  className?: string;
}

export type Column<Row> = {
  header: string;
  /** Column width, e.g. "20%". */
  width: string;
  /** Keeps the header for screen readers only. */
  hideHeader?: boolean;
  render: (row: Row) => React.ReactNode;
};

export interface DataTableProps<Row> {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  rowClassName?: (row: Row) => string | undefined;
  /** Width in pixels below which the table scrolls sideways. */
  minWidth: number;
}

export interface FieldProps {
  label: React.ReactNode;
  hint?: React.ReactNode;
}

export interface KeyValueListProps {
  items: KeyValue[];
}

export interface NoticeProps {
  tone: "info" | "warning" | "success" | "danger";
  icon?: React.ReactNode;
  children: React.ReactNode;
  role?: "status" | "alert";
  className?: string;
}

export interface OptionCardProps extends React.InputHTMLAttributes<HTMLInputElement> {
  type: "radio" | "checkbox";
  label: React.ReactNode;
  /** Second line under the label. */
  description?: string;
  /** Highlights in red when selected. */
  danger?: boolean;
  compact?: boolean;
}

export interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  /** Button or status shown on the right. */
  action?: React.ReactNode;
  className?: string;
}

export interface StatTileProps {
  label: React.ReactNode;
  value: React.ReactNode;
  note?: string;
}

export interface StatusIconProps {
  status: "success" | "warning";
  /** Accessible name. Omit for decorative icons. */
  label?: string;
  size?: number;
}

export interface TrendChartProps extends Pick<Trend, "points" | "band" | "description"> {
  /** Width of the coordinate box the points are drawn in. */
  width?: number;
  height?: number;
  /** Rendered height in pixels. */
  displayHeight?: number;
}


export type InlineSelectProps = { options: string[]; invalid?: boolean } & React.SelectHTMLAttributes<HTMLSelectElement>;

export interface AppSidebarProps {
  product: string;
  badge?: string;
  items: AppNavProps["items"];
  /** Who is signed in, at the bottom of the menu. */
  account?: React.ReactNode;
  children: React.ReactNode;
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export interface PaginationProps {
  /** Starts at 1. */
  page: number;
  pageSize: number;
  total: number;
  /** Page size choices, smallest first. */
  sizes: number[];
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}
