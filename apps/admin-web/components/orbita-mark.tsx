import Image from 'next/image'

export function OrbitaMark({ className = '' }: { className?: string }) {
  return (
    <span className={`orbita-mark ${className}`} aria-hidden="true">
      <Image src="/brand/orbithr-standalone-symbol-transparent-1024x1024.png" alt="" width={1024} height={1024} />
    </span>
  )
}
