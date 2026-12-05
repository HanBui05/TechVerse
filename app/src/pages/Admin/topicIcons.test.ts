import { afterEach, describe, expect, it, vi } from 'vitest'
import { initials, POPULAR, searchIconify } from './topicIcons'

afterEach(() => vi.unstubAllGlobals())

describe('searchIconify', () => {
  it('queries the coloured logo sets plus lucide (never simple-icons) and returns the ids', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ icons: ['logos:java', 'devicon:java'], total: 2 })))
    vi.stubGlobal('fetch', fetchMock)
    expect(await searchIconify(' spring boot ')).toEqual(['logos:java', 'devicon:java'])
    expect(String((fetchMock.mock.calls[0] as unknown[])[0]))
      .toBe('https://api.iconify.design/search?query=spring%20boot&prefixes=logos%2Cdevicon%2Clucide&limit=96')
  })
  it('returns an empty list when the answer has no icons', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ total: 0 }))))
    expect(await searchIconify('zzz')).toEqual([])
  })
  it('throws when Iconify does not answer 200', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 503 })))
    await expect(searchIconify('java')).rejects.toThrow('503')
  })
})

describe('POPULAR', () => {
  it('lists unique Iconify ids from the allowed sets', () => {
    expect(new Set(POPULAR).size).toBe(POPULAR.length)
    for (const id of POPULAR) expect(id).toMatch(/^(logos|devicon|lucide|simple-icons):[a-z0-9]+(-[a-z0-9]+)*$/)
  })
})

describe('initials', () => {
  it('uses the first letters of the first two words, or two letters of a single word', () => {
    expect(initials('Cơ sở dữ liệu')).toBe('CS')
    expect(initials('Kotlin')).toBe('KO')
    expect(initials('  ai  ')).toBe('AI')
    expect(initials('C')).toBe('C')
  })
})
