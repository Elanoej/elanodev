import { useEffect, useRef } from 'react'
import QRCodeStyling from 'qr-code-styling'
import { buildQrStylingOptions, type QrConfig } from '../lib/qrPresets'

interface QrCanvasProps {
  data: string
  config: QrConfig
  size: number
  className?: string
}

export function QrCanvas({ data, config, size, className }: QrCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const instanceRef = useRef<QRCodeStyling | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const options = buildQrStylingOptions(data, config, size)

    if (!instanceRef.current) {
      const qr = new QRCodeStyling(options)
      instanceRef.current = qr
      container.replaceChildren()
      qr.append(container)
      return
    }

    instanceRef.current.update(options)
    if (!container.firstChild) {
      instanceRef.current.append(container)
    }
  }, [data, config, size])

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label={`QR Code para ${data}`}
    />
  )
}
