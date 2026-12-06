import type { BadgeTone } from '@/components/ui/badge'

// Slate is reserved for neutral statuses, so names only hash into the colored tones.
const NAME_TONES: BadgeTone[] = ['blue', 'green', 'purple', 'amber', 'rose', 'sky', 'cyan']

/** Stable tone for a category/topic/tag name: same name, same tone on every page and language. */
export function toneFor(name: string): BadgeTone {
  let hash = 0
  for (const char of name.trim().toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return NAME_TONES[hash % NAME_TONES.length]
}

const STATUS_TONES: Record<string, BadgeTone> = {
  PUBLISHED: 'green',
  // Account states shown on admin pages (derived from `active`, not an API enum).
  ACTIVE: 'green',
  LOCKED: 'rose',
  APPROVED: 'green',
  PENDING: 'amber',
  CHANGES_REQUESTED: 'sky',
  REJECTED: 'rose',
  REMOVED: 'rose',
  SUSPENDED: 'rose',
  DRAFT: 'slate',
  HIDDEN: 'slate',
  NOT_APPLIED: 'slate',
}

/** Semantic tone for an article/author status code. */
export function statusTone(status: string): BadgeTone {
  return STATUS_TONES[status] ?? 'slate'
}

/**
 * Big KPI number that never wraps: it shrinks with its tile from 1.5rem down to 14px (`1.234.567.890 ₫` still
 * fits a 130px-wide tile). The tile needs the `@container` class.
 */
export const kpiNumber = 'whitespace-nowrap text-[length:clamp(0.875rem,12cqi,1.5rem)] leading-tight font-extrabold tracking-tight tabular-nums'

/** Display-only: serve an untransformed Cloudinary upload as WebP/AVIF at `width` px (stored URLs stay the originals). */
export const cloudImage = (url: string, width: number) =>
  url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/)/, `$1f_auto,q_auto,w_${width}/$2`)
