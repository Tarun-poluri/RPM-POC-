/** Watch with a tick, shown next to the sync status. */
export default function WatchIcon() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none stroke-ok"
    >
      <rect x="6" y="6" width="12" height="12" rx="3" />
      <path d="M9 6V3h6v3M9 18v3h6v-3M10 12l1.5 1.5L14.5 10" />
    </svg>
  );
}
