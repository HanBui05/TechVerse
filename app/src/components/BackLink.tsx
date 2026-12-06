import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Language } from '../types/preferences'

/** Small "back" pill above a detail page, same look as the author editors. */
export function BackLink({ to, language }: { to: string; language: Language }) {
  return <Link to={to} className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11">
    <ArrowLeft aria-hidden className="size-3.5" />{language === 'vi' ? 'Về danh sách' : 'Back to the list'}
  </Link>
}
