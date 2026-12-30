export function SakuinLogo({
  size = 32,
  showWordmark = false,
  className = "",
}: {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#0B1120" />
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="14.5"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.5"
        />
        <path
          d="M42.5 20.25H27.75C22.089 20.25 17.5 24.28 17.5 29.25C17.5 34.22 22.089 38.25 27.75 38.25H36.25C41.911 38.25 46.5 42.28 46.5 47.25"
          stroke="#FFFFFF"
          strokeWidth="4.25"
          strokeLinecap="round"
        />
        <path
          d="M21.5 43.75H36.25C41.911 43.75 46.5 39.72 46.5 34.75C46.5 29.78 41.911 25.75 36.25 25.75H27.75C22.089 25.75 17.5 21.72 17.5 16.75"
          stroke="#3B82F6"
          strokeWidth="3.25"
          strokeLinecap="round"
          strokeOpacity="0.92"
        />
        <circle cx="44.5" cy="18.5" r="2.5" fill="#EAB393" />
      </svg>
      {showWordmark && (
        <span className="text-[17px] font-medium leading-none tracking-tight text-[var(--color-text-primary)]">
          Sakuin
        </span>
      )}
    </span>
  );
}
