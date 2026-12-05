import { Icon } from '@iconify/react'

// Topic icons are Iconify ids '<set>:<name>' (topics.icon). The SVG is fetched on demand from the public Iconify API
// and cached by the browser; nothing is bundled. The backend also accepts simple-icons (already stored ids), but the
// picker never offers it: Iconify serves that set without brand colours, so it renders in the text colour.
export const SEARCH_SETS = ['logos', 'devicon', 'lucide']

export async function searchIconify(query: string, signal?: AbortSignal): Promise<string[]> {
  const params = new URLSearchParams({ query: query.trim(), prefixes: SEARCH_SETS.join(','), limit: '96' })
  const response = await fetch(`https://api.iconify.design/search?${params.toString().replace(/\+/g, '%20')}`, { signal })
  if (!response.ok) throw new Error(`Iconify search failed: ${response.status}`)
  return ((await response.json()) as { icons?: string[] }).icons ?? []
}

// Shown before anything is typed, so the picker is never empty. Every id was checked against the Iconify API (2026-12-06).
export const POPULAR = ('logos:javascript logos:typescript-icon logos:python logos:java logos:kotlin-icon logos:go logos:rust logos:c-plusplus logos:c '
  + 'logos:c-sharp logos:dotnet logos:php logos:ruby logos:swift logos:dart logos:scala logos:elixir logos:haskell-icon logos:lua logos:r-lang '
  + 'logos:react logos:vue logos:angular-icon logos:svelte-icon logos:nextjs-icon logos:nuxt-icon logos:astro-icon logos:tailwindcss-icon '
  + 'logos:bootstrap logos:html-5 logos:css-3 logos:sass logos:vitejs logos:webpack logos:nodejs-icon logos:deno logos:bun logos:express '
  + 'logos:nestjs logos:spring-icon logos:django-icon logos:flask logos:fastapi-icon logos:laravel logos:rails logos:graphql '
  + 'logos:postgresql logos:mysql-icon logos:mariadb-icon logos:mongodb-icon logos:redis logos:sqlite logos:elasticsearch logos:kafka-icon '
  + 'logos:rabbitmq-icon logos:docker-icon logos:kubernetes logos:terraform-icon logos:ansible logos:linux-tux logos:ubuntu logos:git-icon '
  + 'logos:github-icon logos:gitlab logos:github-actions logos:jenkins logos:nginx logos:aws logos:microsoft-azure logos:google-cloud '
  + 'logos:cloudflare-icon logos:vercel-icon logos:firebase logos:supabase-icon logos:android-icon logos:apple logos:flutter '
  + 'logos:tensorflow logos:pytorch-icon logos:jupyter logos:pandas-icon logos:numpy logos:openai-icon logos:anthropic-icon logos:figma '
  + 'logos:jest logos:vitest logos:selenium logos:postman-icon logos:jira '
  + 'lucide:code lucide:database lucide:server lucide:cloud lucide:shield lucide:cpu lucide:brain lucide:layers lucide:network '
  + 'lucide:smartphone lucide:globe lucide:terminal lucide:git-branch lucide:test-tube lucide:palette lucide:book-open').split(' ')

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '').slice(0, 2)).toUpperCase()
}

/**
 * The topic's icon in its own colours. The tile (default) sits on a neutral square with two-letter initials as fallback;
 * `compact` (chips, badges, links) is the bare icon sized by `className`, falling back to one letter in a 16 px circle.
 * Initials also show while the icon loads, when it fails to load or when the id does not exist.
 */
export function TopicIcon({ icon, name, className = 'size-11', compact = false }: { icon?: string | null; name: string; className?: string; compact?: boolean }) {
  if (compact) {
    const letter = <span aria-hidden className="flex size-4 shrink-0 items-center justify-center rounded-full bg-current/15 text-[10px] leading-none font-bold">{initials(name).slice(0, 1)}</span>
    return icon ? <Icon icon={icon} aria-hidden className={`shrink-0 ${className}`} fallback={letter} /> : letter
  }
  const fallback = <span className="text-sm font-bold text-muted-foreground">{initials(name)}</span>
  return <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/70 text-foreground dark:bg-secondary ${className}`}>
    {icon ? <Icon icon={icon} className="size-[58%]" fallback={fallback} /> : fallback}
  </span>
}
