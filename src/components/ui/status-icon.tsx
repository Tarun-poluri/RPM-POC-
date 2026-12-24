interface StatusIconProps {
  status: "success" | "warning";
  /** Accessible name. Omit for decorative icons. */
  label?: string;
  size?: number;
}

export default function StatusIcon({ status, label, size = 24 }: StatusIconProps) {
  const isSuccess = status === "success";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="flex-none"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <circle cx="12" cy="12" r="11" className={isSuccess ? "fill-ok" : "fill-urgent"} />
      <path
        d={isSuccess ? "M7 12.5l3.2 3.2L17 9" : "M12 6.5v7M12 17v.5"}
        fill="none"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
