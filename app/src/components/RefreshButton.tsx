import { RefreshCw } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import type { Language } from '../types/preferences'

/** Header "Refresh" pill, same look as the staff pages; the caller's onClick must refetch from the server. */
export function RefreshButton({ onClick, loading = false, language }: { onClick: () => void; loading?: boolean; language: Language }) {
  return <Button type="button" variant="outline" size="sm" onClick={onClick} disabled={loading} className="h-9 rounded-full bg-card/85 px-4 font-semibold pointer-coarse:min-h-11 pointer-coarse:min-w-11">
    <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin motion-reduce:animate-none')} />
    {language === 'vi' ? 'Làm mới' : 'Refresh'}
  </Button>
}
