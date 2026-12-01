import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { buildShareLink } from '@/lib/share'

export function QR({ value, size = 220, label }: { value: string; size?: number; label?: string }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    QRCode.toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: 'M', color: { dark: '#0E0F11', light: '#FFFFFF' } })
      .then((u) => live && setSrc(u))
      .catch(() => live && setSrc(null))
    return () => {
      live = false
    }
  }, [value, size])
  return (
    <div className="inline-flex rounded-2xl bg-white p-3" style={{ width: size + 24, height: size + 24 }}>
      {src ? <img src={src} alt={label ?? 'QR code'} width={size} height={size} /> : <div className="skeleton h-full w-full !bg-neutral-200" />}
    </div>
  )
}

/** Resolves a share-safe absolute link once (never from window.location). Null until ready. */
export function useShareLink(path: string | null): string | null {
  const [res, setRes] = useState<{ path: string; link: string } | null>(null)
  useEffect(() => {
    let live = true
    if (path) void buildShareLink(path).then((l) => live && setRes({ path, link: l }))
    return () => {
      live = false
    }
  }, [path])
  return path && res?.path === path ? res.link : null
}
