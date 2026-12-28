// FoodSetu mark: a bridge (setu) with a small sun/plate above it.
export function LogoMark({ size = 32, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="9" fill="#1F6547" />
      <path
        d="M6 21.5C6 13 26 13 26 21.5"
        stroke="#F6F7F3"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M4.5 22.5H27.5" stroke="#F6F7F3" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="16" cy="10" r="2.9" fill="#F2B21D" />
    </svg>
  );
}

export default function Logo({ size = 30, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className="font-display text-[1.15rem] font-extrabold tracking-tight">
        FoodBridge
      </span>
    </span>
  );
}
