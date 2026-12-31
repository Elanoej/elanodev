export const SHORT_DOMAIN = 'go.elanodev.com.br'
const STORAGE_KEY = 'elanodev.shortener.links'
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

export interface ShortLink {
  id: string
  code: string
  originalUrl: string
  shortUrl: string
  clicks: number
  createdAt: string
}

export const SEED_LINKS: ShortLink[] = [
  {
    id: 'seed-easybus',
    code: 'easybus',
    originalUrl: 'https://elanodev.com.br/projetos/easybus',
    shortUrl: `https://${SHORT_DOMAIN}/easybus`,
    clicks: 312,
    createdAt: '2026-12-29T14:20:00.000Z',
  },
  {
    id: 'seed-adr-qr',
    code: 'adr-qr',
    originalUrl:
      'https://github.com/Elanoej/elanodev/blob/main/docs/adr/0002-geracao-qrcode-client-side.md',
    shortUrl: `https://${SHORT_DOMAIN}/adr-qr`,
    clicks: 148,
    createdAt: '2026-12-30T10:15:00.000Z',
  },
  {
    id: 'seed-status',
    code: 'status',
    originalUrl: 'https://status.elanodev.com.br',
    shortUrl: `https://${SHORT_DOMAIN}/status`,
    clicks: 64,
    createdAt: '2026-12-31T09:00:00.000Z',
  },
]

export function normalizeUrl(
  input: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = input.trim()
  if (!trimmed) {
    return { ok: false, error: 'Cole uma URL para encurtar.' }
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  const candidate = hasScheme ? trimmed : `https://${trimmed}`

  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        ok: false,
        error: 'Use apenas endereços iniciados por http:// ou https://.',
      }
    }
    if (!parsed.hostname || !parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
      return {
        ok: false,
        error: 'Endereço inválido. Confira o domínio informado.',
      }
    }
    // Avoid appending trailing slash to bare domain inputs like "elanodev.com.br"
    const normalized =
      parsed.pathname === '/' && !trimmed.endsWith('/') && !parsed.search && !parsed.hash
        ? `${parsed.protocol}//${parsed.host}`
        : parsed.toString()
    return { ok: true, url: normalized }
  } catch {
    return {
      ok: false,
      error: 'URL inválida. Exemplo: https://elanodev.com.br/projetos',
    }
  }
}

export function validateAlias(
  input: string,
): { ok: true; code: string } | { ok: false; error: string } {
  const cleaned = input
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-')

  if (!cleaned) {
    return { ok: true, code: '' }
  }

  if (cleaned.length < 2 || cleaned.length > 32) {
    return {
      ok: false,
      error: 'O apelido precisa ter entre 2 e 32 caracteres.',
    }
  }

  if (!/^[a-z0-9][a-z0-9-_]*[a-z0-9]$/.test(cleaned)) {
    return {
      ok: false,
      error: 'Use apenas letras sem acento, números, hífen ou underscore.',
    }
  }

  return { ok: true, code: cleaned }
}

export function generateCode(length = 6): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let code = ''
  for (let i = 0; i < length; i++) {
    code += BASE62[bytes[i] % BASE62.length]
  }
  return code
}

export function createShortLink(
  input: { url: string; alias?: string },
  existing: ShortLink[],
): { ok: true; link: ShortLink } | { ok: false; error: string } {
  const urlResult = normalizeUrl(input.url)
  if (!urlResult.ok) return urlResult

  const aliasResult = validateAlias(input.alias ?? '')
  if (!aliasResult.ok) return aliasResult

  const existingCodes = new Set(existing.map((item) => item.code.toLowerCase()))

  let code = aliasResult.code
  if (code) {
    if (existingCodes.has(code)) {
      return {
        ok: false,
        error: `O código "${code}" já está em uso. Escolha outro apelido.`,
      }
    }
  } else {
    do {
      code = generateCode(6)
    } while (existingCodes.has(code.toLowerCase()))
  }

  return {
    ok: true,
    link: {
      id: `${Date.now()}-${code}`,
      code,
      originalUrl: urlResult.url,
      shortUrl: `https://${SHORT_DOMAIN}/${code}`,
      clicks: 0,
      createdAt: new Date().toISOString(),
    },
  }
}

export function formatShortDisplay(code: string): string {
  return `${SHORT_DOMAIN}/${code}`
}

export function loadLinks(storage?: Storage): ShortLink[] {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
  if (!target) return SEED_LINKS

  try {
    const raw = target.getItem(STORAGE_KEY)
    if (!raw) return SEED_LINKS
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_LINKS
    const valid = parsed.filter(
      (item): item is ShortLink =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as ShortLink).id === 'string' &&
        typeof (item as ShortLink).code === 'string' &&
        typeof (item as ShortLink).originalUrl === 'string' &&
        typeof (item as ShortLink).shortUrl === 'string' &&
        typeof (item as ShortLink).clicks === 'number',
    )
    return valid.length > 0 ? valid : SEED_LINKS
  } catch {
    return SEED_LINKS
  }
}

export function saveLinks(links: ShortLink[], storage?: Storage): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
  if (!target) return
  try {
    target.setItem(STORAGE_KEY, JSON.stringify(links))
  } catch {
    // Ignore quota or private mode failures
  }
}
