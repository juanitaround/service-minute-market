export function BrandMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="var(--color-accent)" />
      <path d="M9 13h14M16 13v16" stroke="var(--color-sidebar)" strokeWidth="4" strokeLinecap="round" />
      <path d="M33 16a7 7 0 1 0 0 9" stroke="var(--color-sidebar)" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}
