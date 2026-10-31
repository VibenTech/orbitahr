import Image from 'next/image'

/** Approved artwork; CSS selects the wordmark for the current surface mode. */
export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`brand-logo ${className}`}>
      <Image className="brand-logo-light" src="/brand/orbithr-primary-website-logo-2000x600.png" alt="OrbitaHR" width={2000} height={600} priority />
      <Image className="brand-logo-dark" src="/brand/orbithr-dark-mode-website-logo-2000x600.png" alt="OrbitaHR" width={2000} height={600} priority />
    </span>
  )
}
