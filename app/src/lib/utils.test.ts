import { describe, expect, it } from 'vitest'
import { cloudImage, statusTone, toneFor } from './utils'

describe('cloudImage', () => {
  const raw = 'https://res.cloudinary.com/demo/image/upload/v1796549838/techverse/a/b.png'

  it('asks Cloudinary for a compressed copy at the given width', () => {
    expect(cloudImage(raw, 640)).toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_640/v1796549838/techverse/a/b.png')
  })

  it('leaves already transformed, non-Cloudinary and empty URLs alone', () => {
    const shaped = 'https://res.cloudinary.com/demo/image/upload/c_scale,w_128/f_auto,q_auto/v1/logo.png'
    expect(cloudImage(shaped, 640)).toBe(shaped)
    expect(cloudImage('https://example.com/image/upload/v1/a.png', 640)).toBe('https://example.com/image/upload/v1/a.png')
    expect(cloudImage('https://res.cloudinary.com/demo/a.png', 640)).toBe('https://res.cloudinary.com/demo/a.png')
    expect(cloudImage('', 640)).toBe('')
  })
})

describe('toneFor', () => {
  it('gives the same tone for the same name regardless of case and spacing', () => {
    expect(toneFor('  Spring Boot ')).toBe(toneFor('spring boot'))
    expect(toneFor('React')).toBe(toneFor('react'))
  })

  it('spreads names across colored tones and never returns the neutral slate', () => {
    const names = ['java', 'react', 'docker', 'spring', 'kotlin', 'go', 'rust', 'python', 'devops', 'ai', 'cloud', 'sql']
    const tones = new Set(names.map(toneFor))
    expect(tones.size).toBeGreaterThanOrEqual(4)
    expect(tones.has('slate')).toBe(false)
  })

  it('maps an empty name to the first colored tone', () => {
    expect(toneFor('')).toBe('blue')
  })
})

describe('statusTone', () => {
  it.each([
    ['PUBLISHED', 'green'], ['APPROVED', 'green'],
    ['PENDING', 'amber'], ['CHANGES_REQUESTED', 'sky'],
    ['REJECTED', 'rose'], ['REMOVED', 'rose'], ['SUSPENDED', 'rose'],
    ['ACTIVE', 'green'], ['LOCKED', 'rose'],
    ['DRAFT', 'slate'], ['HIDDEN', 'slate'], ['NOT_APPLIED', 'slate'],
  ] as const)('%s → %s', (status, tone) => {
    expect(statusTone(status)).toBe(tone)
  })

  it('falls back to slate for unknown statuses', () => {
    expect(statusTone('SOMETHING_NEW')).toBe('slate')
  })
})
