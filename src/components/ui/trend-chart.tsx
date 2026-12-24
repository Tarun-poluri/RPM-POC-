import type { Trend } from "@/types/ui-type";

interface TrendChartProps extends Pick<Trend, "points" | "band" | "description"> {
  /** Width of the coordinate box the points are drawn in. */
  width?: number;
  height?: number;
  /** Rendered height in pixels. */
  displayHeight?: number;
}

/** Sparkline over a shaded "usual range" band. */
export default function TrendChart({
  points,
  band,
  description,
  width = 300,
  height = 60,
  displayHeight = 56,
}: TrendChartProps) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="block w-full"
      style={{ height: displayHeight }}
      role="img"
      aria-label={description}
    >
      <rect x="0" y={band.y} width={width} height={band.height} className="fill-band" />
      <polyline
        points={points}
        fill="none"
        className="stroke-navy"
        strokeWidth="2.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
