import { managementText, statusLabel } from '../../data/managementI18n'
import type { Language } from '../../types/preferences'
import { EmptyState } from '../../components/EmptyState'
import { UserAvatar } from '../../components/UserAvatar'
import { useEffect, useRef, useState } from 'react'
import { request } from '../../services/api/client'
import { adminErrorText } from './adminErrors'
import { AdminHeader, AdminLink, adminPeopleLinks } from './AdminHeader'
import { AdminPagination } from './AdminPagination'
import type { ComponentType } from 'react'
import {
  ArrowRight,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  History,
  PauseCircle,
  Quote,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { statusTone } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'

type Review = { decision: string; reviewNote?: string | null; reviewedAt?: string | null; reviewerNameSnapshot?: string | null }
type Application = { id: string; fullName: string; email: string; avatarUrl?: string | null; expertise: string; status: string; version: number; active?: boolean; createdAt?: string; bio?: string; portfolioUrl?: string | null; reviewNote?: string | null; suspensionReason?: string | null; reviewHistory?: Review[] }
type Page = { content: Application[]; hasNext: boolean; totalElements?: number }
type Kind = 'APPROVED' | 'REJECTED' | 'suspend' | 'restore'
type Stats = Record<'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED', number>
const SIZE = 12
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
// Same 6-column frame as the user list from xl up; below xl each application stacks as a card.
const columns = 'xl:grid xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1.6fr)_minmax(0,1.6fr)_7.5rem_6.5rem_6rem] xl:items-center xl:gap-4'
const base = '/api/v1/admin/author-applications'
const fieldLabel = 'text-[11px] font-semibold uppercase tracking-[.05em] text-muted-foreground'
// Expertise is free text the applicant types (e.g. "Java, Spring Boot"); split it into one chip per skill.
const skills = (expertise: string) => [...new Set(expertise.split(/[,;\n]/).map(skill => skill.trim()).filter(Boolean))]

export function AuthorApplicationsPage({ language = 'vi' }: { language?: Language } = {}) {
  const t = (message: string) => managementText(message, language)
  const vi = language === 'vi'
  const [items, setItems] = useState<Application[]>([])
  const [selected, setSelected] = useState<Application | null>(null)
  const [status, setStatus] = useState('PENDING')
  const [keyword, setKeyword] = useState('')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState('')
  const [sortBy, setSortBy] = useState('CREATED_AT')
  const [direction, setDirection] = useState('DESC')
  const [page, setPage] = useState(0)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState<{ kind: Kind; title: string } | null>(null)
  const [noteError, setNoteError] = useState(false)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const [total, setTotal] = useState<number | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)

  // Only the newest list request may update the page; an older search answering late must not overwrite it.
  const latest = useRef(0)
  const load = async () => {
    const id = ++latest.current
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page: String(page), size: String(SIZE), sortBy, direction })
      if (status) params.set('status', status)
      if (active) params.set('active', active)
      if (query) params.set('keyword', query)
      const result = await request<Page>(`${base}?${params}`)
      if (id !== latest.current) return
      const last = Math.max(0, Math.ceil((result.totalElements ?? 0) / SIZE) - 1)
      if (page > last) { setPage(last); return }
      setItems(result.content)
      setTotal(result.totalElements ?? null)
    } catch (e) {
      if (id === latest.current) setError(adminErrorText(e, language, t('Không tải được hồ sơ')))
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }

  // Statistics are decoration: a failed count leaves the card at "—" instead of blocking the list.
  const latestStats = useRef(0)
  const loadStats = async () => {
    const id = ++latestStats.current
    const keys = ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const
    try {
      const counts = await Promise.all(keys.map(key => request<Page>(`${base}?${new URLSearchParams({ page: '0', size: '1', status: key })}`)))
      if (id !== latestStats.current) return
      setStats(Object.fromEntries(keys.map((key, i) => [key, counts[i].totalElements ?? 0])) as Stats)
    } catch {
      if (id === latestStats.current) setStats(null)
    }
  }

  useEffect(() => { void load() }, [page, status, active, query, sortBy, direction])
  useEffect(() => { void loadStats() }, [])

  // Live search: typing updates the query after a short pause; Enter applies it at once.
  const typed = useDebouncedValue(keyword.trim())
  useEffect(() => { setPage(0); setQuery(typed) }, [typed])

  const open = async (id: string) => {
    setError('')
    try {
      setSelected(await request<Application>(`${base}/${id}`))
      setNote('')
      setNoteError(false)
    } catch (e) {
      setError(adminErrorText(e, language, t('Không tải được chi tiết')))
    }
  }

  // Runs only after the AlertDialog is confirmed; payloads are unchanged from the old window.confirm flow.
  const action = async (kind: Kind) => {
    if (!selected || (kind !== 'APPROVED' && !note.trim())) return
    setLoading(true)
    setError('')
    try {
      const review = kind === 'APPROVED' || kind === 'REJECTED'
      const payload = review
        ? { decision: kind, reviewNote: note.trim(), expectedVersion: selected.version }
        : kind === 'suspend'
          ? { reason: note.trim(), expectedVersion: selected.version }
          : { note: note.trim(), expectedVersion: selected.version }
      const updated = await request<Application>(`${base}/${selected.id}/${review ? 'review' : kind}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      setSelected(updated)
      setNote('')
      await load()
      void loadStats()
    } catch (e) {
      setError(adminErrorText(e, language, t('Không thể cập nhật hồ sơ')))
    } finally {
      setLoading(false)
    }
  }

  const date = (value?: string | null) => value ? new Date(value).toLocaleDateString(vi ? 'vi-VN' : 'en-US') : '—'

  const filter = (id: string, label: string, value: string, onChange: (value: string) => void, options: [string, string][]) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className={fieldLabel}>{label}</Label>
      <NativeSelect
        id={id}
        className="h-9 rounded-lg bg-background/70 pointer-coarse:min-h-11"
        value={value}
        onChange={e => { onChange(e.target.value); setPage(0) }}
      >
        {options.map(([v, text]) => <NativeSelectOption key={v} value={v}>{text}</NativeSelectOption>)}
      </NativeSelect>
    </div>
  )

  const chips: [string, string][] = [
    ['', t('Tất cả')],
    ['PENDING', t('Chờ duyệt')],
    ['APPROVED', t('Đã duyệt')],
    ['REJECTED', t('Từ chối')],
    ['SUSPENDED', t('Tạm ngưng')],
  ]
  const refresh = () => { void load(); void loadStats() }
  const statCards: [keyof Stats, ComponentType<{ className?: string }>, string][] = [
    ['PENDING', Clock, 'bg-primary-soft text-accent-text'],
    ['APPROVED', CheckCircle2, 'bg-tone-green-bg text-tone-green-fg'],
    ['REJECTED', XCircle, 'bg-tone-rose-bg text-tone-rose-fg'],
    ['SUSPENDED', PauseCircle, 'bg-secondary text-muted-foreground'],
  ]
  const errorText = error && (
    <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
      {error}
    </p>
  )
  const needsNote = !note.trim()
  // Reject/suspend/restore need a reason (backend rule): explain on the field instead of a silently disabled button.
  const ask = (kind: Kind, title: string) => {
    if (kind !== 'APPROVED' && needsNote) {
      setNoteError(true)
      noteRef.current?.focus()
      return
    }
    setPending({ kind, title })
  }

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <AdminHeader
        section={vi ? 'Người dùng' : 'Users'}
        icon={UserCheck}
        title={t('Hồ sơ đăng ký Author')}
        description={vi ? 'Xem hồ sơ, duyệt hoặc từ chối, đình chỉ và khôi phục quyền tác giả trên nền tảng.' : 'Review applications, approve or reject, suspend and restore author access.'}
        links={adminPeopleLinks(language)}
        activePath="/admin/author-applications"
        language={language}
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading} className={cn('h-9 rounded-full px-4 font-semibold', touch)}>
            <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin motion-reduce:animate-none')} />
            {vi ? 'Làm mới' : 'Refresh'}
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* Interactive Status Summary KPI Strip */}
        <dl className="m-0 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {statCards.map(([key, Icon, iconTile]) => {
            const isSelected = status === key
            const count = stats ? stats[key] : null
            const highlightPending = key === 'PENDING' && typeof count === 'number' && count > 0
            return (
              <div
                key={key}
                onClick={() => { setStatus(isSelected ? '' : key); setPage(0) }}
                className={cn(
                  'group flex cursor-pointer items-start justify-between gap-3 rounded-2xl border bg-card p-5 text-card-foreground shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 dark:shadow-none',
                  isSelected
                    ? 'border-primary bg-primary-soft/35 ring-1 ring-primary/25'
                    : highlightPending
                      ? 'border-primary-soft-border bg-primary-soft/20'
                      : 'border-border',
                )}
              >
                <div className="flex min-w-0 flex-col gap-2">
                  <dt className={fieldLabel}>{chips.find(([value]) => value === key)![1]}</dt>
                  <dd className={cn('m-0 text-2xl font-extrabold tracking-tight tabular-nums', highlightPending ? 'text-accent-text' : 'text-foreground')}>
                    {count !== null ? count.toLocaleString(vi ? 'vi-VN' : 'en-US') : '—'}
                  </dd>
                </div>
                <span aria-hidden className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105', iconTile)}>
                  <Icon className="size-4" />
                </span>
              </div>
            )
          })}
        </dl>

        {/* Unified Filter & Search Bar */}
        <Card className="gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-3.5">
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              <SlidersHorizontal className="size-3.5 text-accent-text" aria-hidden />
              {vi ? 'Bộ lọc' : 'Filters'}
            </span>
            <div role="group" aria-label={t('Hồ sơ')} className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1">
              {chips.map(([value, label]) => {
                const activeChip = status === value
                return (
                  <button
                    key={value || 'all'}
                    type="button"
                    aria-pressed={activeChip}
                    onClick={() => { setStatus(value); setPage(0) }}
                    className={cn(
                      'inline-flex h-7 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
                      activeChip ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5 [&_[data-slot=native-select-wrapper]]:w-full">
            <form className="flex flex-col gap-1.5 sm:col-span-2" onSubmit={e => { e.preventDefault(); setPage(0); setQuery(keyword.trim()) }}>
              <Label htmlFor="author-app-search" className={fieldLabel}>{t('Tìm kiếm')}</Label>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="author-app-search"
                  type="search"
                  className="h-9 rounded-lg bg-background/70 pl-10 pointer-coarse:min-h-11"
                  maxLength={100}
                  placeholder={vi ? 'Nhập tên hoặc email…' : 'Name or email…'}
                  value={keyword}
                  onChange={e => setKeyword(e.target.value)}
                />
              </div>
            </form>
            {filter('author-app-active', t('Tài khoản'), active, setActive, [['', t('Tất cả')], ['true', t('Hoạt động')], ['false', t('Đã khóa')]])}
            {filter('author-app-sort', t('Sắp xếp'), sortBy, setSortBy, [['CREATED_AT', t('Ngày tạo')], ['UPDATED_AT', t('Ngày cập nhật')], ['FULL_NAME', t('Họ tên')], ['EMAIL', t('Email')]])}
            {filter('author-app-direction', t('Thứ tự'), direction, setDirection, [['DESC', t('Giảm dần')], ['ASC', t('Tăng dần')]])}
          </div>
        </Card>

        {!selected && errorText}

        {/* Applications Table Card */}
        <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-2xs dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/80 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
              <div className="flex flex-col gap-0.5">
                <h2 className="text-base font-bold tracking-tight text-foreground">{t('Danh sách hồ sơ')}</h2>
                <p className="text-xs text-muted-foreground">{vi ? 'Chọn một hồ sơ để mở cửa sổ xem chi tiết, lịch sử duyệt và thao tác.' : 'Select an application to inspect details, review history and take action.'}</p>
              </div>
            </div>
            {total !== null && (
              <Badge tone="slate" aria-live="polite" className="px-3 py-1 font-semibold tabular-nums">
                {vi ? `${total} kết quả` : `${total} ${total === 1 ? 'result' : 'results'}`}
              </Badge>
            )}
          </div>

          <div aria-hidden className={cn('hidden border-b border-border/70 bg-muted/40 px-6 py-3', columns, fieldLabel)}>
            <span>{vi ? 'Người nộp' : 'Applicant'}</span>
            <span>Email</span>
            <span>{vi ? 'Chuyên môn' : 'Expertise'}</span>
            <span>{t('Trạng thái')}</span>
            <span>{vi ? 'Ngày nộp' : 'Submitted'}</span>
            <span className="text-right">{vi ? 'Thao tác' : 'Actions'}</span>
          </div>

          {loading && !items.length ? (
            <div className="flex flex-col divide-y divide-border/70" aria-busy="true" aria-label={t('Đang tải...')}>
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="flex items-center gap-4 px-6 py-4">
                  <Skeleton className="size-10 rounded-full" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-72 max-w-full" />
                  </div>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
              ))}
            </div>
          ) : !items.length ? (
            <EmptyState
              className="m-6"
              icon={UserCheck}
              title={t('Không có hồ sơ phù hợp.')}
              description={vi ? 'Chọn trạng thái khác hoặc đổi từ khóa tìm kiếm.' : 'Pick another status or change the keyword.'}
            />
          ) : (
            <ul data-slot="author-app-list" className={cn('flex flex-col divide-y divide-border/70 transition-opacity', loading && 'opacity-60')}>
              {items.map(item => (
                <li
                  key={item.id}
                  onClick={e => { if (!(e.target as Element).closest('button,a')) void open(item.id) }}
                  className={cn(
                    'group grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-5 py-3.5 transition-colors hover:bg-muted/40 sm:px-6',
                    columns,
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <UserAvatar name={item.fullName} url={item.avatarUrl} />
                    <span className="truncate font-semibold text-foreground transition-colors group-hover:text-accent-text">
                      {item.fullName}
                    </span>
                  </span>
                  <span className="flex items-center justify-end gap-1.5 xl:hidden">
                    {item.active === false && <Badge tone="slate">{t('Đã khóa')}</Badge>}
                    <Badge tone={statusTone(item.status)}>
                      <span aria-hidden className="size-1.5 rounded-full bg-current" />
                      {statusLabel(item.status, 'author', language)}
                    </Badge>
                  </span>
                  <span className="col-span-2 truncate text-sm text-muted-foreground xl:col-span-1">{item.email}</span>
                  <span className="col-span-2 flex flex-wrap gap-1.5 xl:col-span-1">
                    {skills(item.expertise).slice(0, 3).map(skill => (
                      <Badge key={skill} tone="slate" className="max-w-full whitespace-normal [overflow-wrap:anywhere]">
                        {skill}
                      </Badge>
                    ))}
                    {skills(item.expertise).length > 3 && <Badge tone="slate">+{skills(item.expertise).length - 3}</Badge>}
                  </span>
                  <span className="hidden flex-wrap items-center gap-1.5 xl:flex">
                    <Badge tone={statusTone(item.status)}>
                      <span aria-hidden className="size-1.5 rounded-full bg-current" />
                      {statusLabel(item.status, 'author', language)}
                    </Badge>
                    {item.active === false && <Badge tone="slate">{t('Đã khóa')}</Badge>}
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
                    <CalendarDays aria-hidden className="size-3.5 xl:hidden" />
                    {date(item.createdAt)}
                  </span>
                  <span className="flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg"
                      aria-label={`${vi ? 'Xem hồ sơ' : 'View application of'} ${item.fullName}`}
                      onClick={() => void open(item.id)}
                    >
                      <Eye />
                      {vi ? 'Xem' : 'View'}
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {!!total && (
            <div className="border-t border-border/80 px-5 py-4 sm:px-6">
              <AdminPagination language={language} page={page} size={SIZE} total={total ?? 0} loading={loading} onPageChange={setPage} />
            </div>
          )}
        </Card>
      </div>

      {/* Centered Frosted-Backdrop Application Detail Modal */}
      <Dialog open={selected !== null} onOpenChange={next => { if (!next) setSelected(null) }}>
        <DialogContent
          closeLabel={vi ? 'Đóng' : 'Close'}
          className="flex max-h-[88vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-2xl"
        >
          {selected && (
            <>
              <DialogHeader className="tv-hero-wash flex-row items-center gap-4 border-b border-border px-6 py-5 pr-14 text-left">
                <UserAvatar className="size-14 shrink-0 text-lg ring-2 ring-border" name={selected.fullName} url={selected.avatarUrl} />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground">{selected.fullName}</DialogTitle>
                    <Badge tone={statusTone(selected.status)}>
                      <span aria-hidden className="size-1.5 rounded-full bg-current" />
                      {statusLabel(selected.status, 'author', language)}
                    </Badge>
                    {selected.active === false && <Badge tone="slate">{t('Đã khóa')}</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <DialogDescription className="truncate text-sm text-muted-foreground">{selected.email}</DialogDescription>
                    {selected.createdAt && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarDays aria-hidden className="size-3.5" />
                        {date(selected.createdAt)}
                      </span>
                    )}
                  </div>
                </div>
              </DialogHeader>

              <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
                <span className="sr-only">{t('Chi tiết hồ sơ')}</span>
                {errorText}

                {/* Expertise */}
                <section className="flex flex-col gap-3 rounded-xl border border-border bg-background/70 p-4 dark:bg-background/50">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
                      <span aria-hidden className="flex size-7 items-center justify-center rounded-lg bg-primary-soft text-accent-text">
                        <Briefcase className="size-3.5" />
                      </span>
                      {vi ? 'Chuyên môn' : 'Expertise'}
                    </h3>
                    <span className="text-xs font-medium text-muted-foreground">
                      {skills(selected.expertise).length} {vi ? 'kỹ năng' : skills(selected.expertise).length === 1 ? 'skill' : 'skills'}
                    </span>
                  </div>
                  <ul data-slot="expertise-list" aria-label={vi ? 'Chuyên môn' : 'Expertise'} className="flex flex-wrap gap-2">
                    {skills(selected.expertise).map(skill => (
                      <li key={skill}>
                        <Badge tone="slate" className="max-w-full whitespace-normal px-3 py-1 text-xs font-semibold [overflow-wrap:anywhere]">
                          {skill}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Bio */}
                <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-background/70 p-4 dark:bg-background/50">
                  <h3 className={cn(fieldLabel, 'inline-flex items-center gap-2')}>
                    <Quote aria-hidden className="size-3.5 text-accent-text" />
                    {t('Giới thiệu:')}
                  </h3>
                  <div className="flex flex-col gap-2 border-l-3 border-l-primary pl-4 text-sm leading-relaxed text-foreground/90 [overflow-wrap:anywhere]">
                    {(selected.bio || '—').split(/\n+/).filter(Boolean).map((line, index) => <p key={index}>{line}</p>)}
                  </div>
                </section>

                {/* Portfolio */}
                {selected.portfolioUrl && (
                  <a
                    href={selected.portfolioUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-background/70 px-4 py-3 text-sm transition-colors hover:border-primary/45 hover:bg-muted/40 dark:bg-background/50"
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-semibold text-foreground transition-colors group-hover:text-accent-text">
                        {vi ? 'Xem portfolio' : 'View portfolio'}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{selected.portfolioUrl}</span>
                    </span>
                    <ExternalLink aria-hidden className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-accent-text" />
                  </a>
                )}

                {/* Existing Review / Suspension Note */}
                {(selected.reviewNote || selected.suspensionReason) && (
                  <section className="flex flex-col gap-1.5 rounded-xl border border-tone-amber-border bg-tone-amber-bg px-4 py-3.5 text-tone-amber-fg">
                    <h3 className="text-[11px] font-bold tracking-[.05em] uppercase">{t('Ghi chú:')}</h3>
                    <p className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">{selected.suspensionReason || selected.reviewNote}</p>
                  </section>
                )}

                {/* Review History Timeline */}
                {!!selected.reviewHistory?.length && (
                  <section className="flex flex-col gap-3">
                    <h3 className={cn(fieldLabel, 'inline-flex items-center gap-2')}>
                      <History aria-hidden className="size-3.5 text-accent-text" />
                      {vi ? 'Lịch sử duyệt' : 'Review history'}
                    </h3>
                    <ol data-slot="review-history" className="flex flex-col gap-3.5 border-l-2 border-border pl-5">
                      {selected.reviewHistory.map((review, index) => (
                        <li key={index} className="relative flex flex-col gap-1">
                          <span aria-hidden className="absolute top-1.5 -left-[26px] size-2.5 rounded-full border-2 border-card bg-primary" />
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={statusTone(review.decision)}>{statusLabel(review.decision, 'author', language)}</Badge>
                            <span className="text-xs text-muted-foreground">
                              {[review.reviewerNameSnapshot, date(review.reviewedAt)].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                          {review.reviewNote && (
                            <p className="text-sm whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{review.reviewNote}</p>
                          )}
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                {/* Decision & Action Form */}
                {['PENDING', 'APPROVED', 'SUSPENDED'].includes(selected.status) && (
                  <section className="flex flex-col gap-3 rounded-xl border border-border bg-muted/35 p-4">
                    <Label htmlFor="author-app-note" className={fieldLabel}>{t('Ghi chú / lý do')}</Label>
                    <Textarea
                      ref={noteRef}
                      id="author-app-note"
                      rows={3}
                      className="max-h-44 overflow-y-auto rounded-lg bg-card"
                      maxLength={2000}
                      placeholder={vi ? 'Nhập ghi chú phản hồi hoặc lý do thao tác…' : 'Write review feedback or reason…'}
                      value={note}
                      aria-invalid={noteError && needsNote}
                      aria-describedby="author-app-note-hint"
                      onChange={e => { setNote(e.target.value); setNoteError(false) }}
                    />
                    <p
                      id="author-app-note-hint"
                      className={noteError && needsNote ? 'text-xs font-medium text-danger' : 'text-xs text-muted-foreground'}
                    >
                      {noteError && needsNote
                        ? (vi ? 'Nhập lý do trước khi thực hiện thao tác này.' : 'Enter a reason before this action.')
                        : (vi ? 'Bắt buộc khi từ chối, tạm ngưng hoặc khôi phục.' : 'Required to reject, suspend or restore.')}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <AdminLink
                        to="/admin/users"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-accent-text"
                      >
                        {vi ? 'Đi tới quản lý tài khoản' : 'Open user management'}
                        <ArrowRight aria-hidden className="size-3.5" />
                      </AdminLink>
                      <div className="flex flex-wrap gap-2">
                        {selected.status === 'PENDING' && (
                          <>
                            <Button variant="destructive" disabled={loading} className={touch} onClick={() => ask('REJECTED', t('Từ chối'))}>
                              <X />
                              {t('Từ chối')}
                            </Button>
                            <Button disabled={loading} className={touch} onClick={() => ask('APPROVED', t('Phê duyệt'))}>
                              <Check />
                              {t('Phê duyệt')}
                            </Button>
                          </>
                        )}
                        {selected.status === 'APPROVED' && (
                          <Button variant="destructive" disabled={loading} className={touch} onClick={() => ask('suspend', t('Tạm ngưng'))}>
                            <PauseCircle />
                            {t('Tạm ngưng')}
                          </Button>
                        )}
                        {selected.status === 'SUSPENDED' && (
                          <Button disabled={loading} className={touch} onClick={() => ask('restore', t('Khôi phục'))}>
                            <RotateCcw />
                            {t('Khôi phục')}
                          </Button>
                        )}
                      </div>
                    </div>
                  </section>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={pending !== null} onOpenChange={next => { if (!next) setPending(null) }}>
        {pending && selected && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{pending.title}</AlertDialogTitle>
              <AlertDialogDescription>
                {vi ? `Xác nhận thao tác với hồ sơ ${selected.fullName}?` : `Confirm action for ${selected.fullName}'s application?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{vi ? 'Hủy' : 'Cancel'}</AlertDialogCancel>
              <AlertDialogAction
                variant={pending.kind === 'REJECTED' || pending.kind === 'suspend' ? 'destructive' : 'default'}
                onClick={() => void action(pending.kind)}
              >
                {pending.title}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </main>
  )
}
