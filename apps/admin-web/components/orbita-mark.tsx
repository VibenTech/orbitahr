export function OrbitaMark({ className = "" }: { className?: string }) {
  return (
    <span className={`orbita-mark ${className}`} aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none" focusable="false">
        <ellipse cx="16" cy="16" rx="11.5" ry="5.4" transform="rotate(-38 16 16)" stroke="currentColor" strokeWidth="1.8" />
        <ellipse cx="16" cy="16" rx="11.5" ry="5.4" transform="rotate(38 16 16)" stroke="currentColor" strokeWidth="1.8" opacity=".72" />
        <circle cx="16" cy="16" r="2.3" fill="currentColor" />
      </svg>
    </span>
  )
}
