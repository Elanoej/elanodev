import { describe, expect, it } from 'bun:test'
import {
  SEED_LINKS,
  SHORT_DOMAIN,
  createShortLink,
  generateCode,
  loadLinks,
  normalizeUrl,
  saveLinks,
  validateAlias,
} from './links'

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    get length() {
      return data.size
    },
    clear() {
      data.clear()
    },
    getItem(key: string) {
      return data.get(key) ?? null
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null
    },
    removeItem(key: string) {
      data.delete(key)
    },
    setItem(key: string, value: string) {
      data.set(key, value)
    },
  }
}

describe('normalizeUrl', () => {
  it('adds https:// when missing protocol', () => {
    expect(normalizeUrl('elanodev.com.br/projetos')).toEqual({
      ok: true,
      url: 'https://elanodev.com.br/projetos',
    })
  })

  it('accepts valid http and https URLs', () => {
    expect(normalizeUrl('https://github.com/Elanoej/elanodev')).toEqual({
      ok: true,
      url: 'https://github.com/Elanoej/elanodev',
    })
    expect(normalizeUrl('http://localhost:3000/test')).toEqual({
      ok: true,
      url: 'http://localhost:3000/test',
    })
  })

  it('rejects empty input, javascript:, and invalid hostnames', () => {
    expect(normalizeUrl('   ').ok).toBe(false)
    expect(normalizeUrl('javascript:alert(1)').ok).toBe(false)
    expect(normalizeUrl('ftp://example.com').ok).toBe(false)
    expect(normalizeUrl('not a url').ok).toBe(false)
  })
})

describe('validateAlias', () => {
  it('normalizes slashes, spaces, and case into a valid slug', () => {
    expect(validateAlias('/Meu Link/')).toEqual({
      ok: true,
      code: 'meu-link',
    })
  })

  it('rejects accents or invalid symbols', () => {
    expect(validateAlias('ação!').ok).toBe(false)
    expect(validateAlias('a').ok).toBe(false)
  })

  it('returns empty code when optional alias is omitted', () => {
    expect(validateAlias('')).toEqual({ ok: true, code: '' })
  })
})

describe('generateCode', () => {
  it('returns a Base62 code with requested length', () => {
    const code = generateCode(6)
    expect(code).toMatch(/^[0-9A-Za-z]{6}$/)
  })
})

describe('createShortLink', () => {
  it('creates a short link with custom alias', () => {
    const result = createShortLink(
      { url: 'elanodev.com.br', alias: 'portfolio' },
      SEED_LINKS,
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.link.code).toBe('portfolio')
      expect(result.link.shortUrl).toBe(`https://${SHORT_DOMAIN}/portfolio`)
      expect(result.link.originalUrl).toBe('https://elanodev.com.br')
      expect(result.link.clicks).toBe(0)
    }
  })

  it('rejects duplicate aliases', () => {
    const result = createShortLink(
      { url: 'https://example.com', alias: SEED_LINKS[0].code },
      SEED_LINKS,
    )
    expect(result.ok).toBe(false)
  })
})

describe('localStorage helpers', () => {
  it('falls back to SEED_LINKS when storage is empty or corrupted', () => {
    expect(loadLinks(createMemoryStorage())).toEqual(SEED_LINKS)
    expect(
      loadLinks(createMemoryStorage({ 'elanodev.shortener.links': '{broken' })),
    ).toEqual(SEED_LINKS)
  })

  it('persists and reloads valid links', () => {
    const storage = createMemoryStorage()
    const created = createShortLink(
      { url: 'https://go.elanodev.com.br', alias: 'novo-link' },
      [],
    )
    expect(created.ok).toBe(true)
    if (!created.ok) return
    saveLinks([created.link], storage)
    expect(loadLinks(storage)).toEqual([created.link])
  })
})
