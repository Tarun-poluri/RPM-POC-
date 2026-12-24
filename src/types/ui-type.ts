export type Tone = "urgent" | "review" | "gap" | "ok" | "info";

export type NavItem = {
  label: string;
  href: string;
};

export type KeyValue = {
  label: string;
  value: React.ReactNode;
};

export type Trend = {
  label: string;
  value: string;
  usual: string;
  /** SVG polyline points in a 0..width by 0..60 box. */
  points: string;
  band: { y: number; height: number };
  description: string;
};
