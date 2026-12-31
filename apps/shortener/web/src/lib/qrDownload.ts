import QRCodeStyling from 'qr-code-styling'
import { buildQrStylingOptions, type QrConfig } from './qrPresets'

export async function downloadQrCode(
  data: string,
  config: QrConfig,
  code: string,
  extension: 'svg' | 'png',
): Promise<void> {
  const exportSize = extension === 'png' ? 1024 : 512
  const instance = new QRCodeStyling({
    ...buildQrStylingOptions(data, config, exportSize),
    type: extension === 'png' ? 'canvas' : 'svg',
  })
  await instance.download({
    name: `go-elanodev-${code}`,
    extension,
  })
}
