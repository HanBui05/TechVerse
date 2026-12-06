import { RefreshButton } from '@/components/RefreshButton'
import { managementText } from '../../data/managementI18n'
import type { Language } from '../../types/preferences'
import { EmptyState } from '../../components/EmptyState'
import { useEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { request } from '../../services/api/client'
import { adminErrorText } from './adminErrors'
import { adminContentLinks, AdminHeader } from './AdminHeader'
import { AdminPagination } from './AdminPagination'
import { BookOpen, CheckCircle2, ChevronRight, EyeOff, Hash, Layers, Plus, Power, RefreshCw, Search, SlidersHorizontal, Tag, X } from 'lucide-react'
import { cn } from 'cn'
import { POPULAR, searchIconify, TopicIcon } from './topicIcons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { statusTone } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'

type Item = { id: string; name: string; description: string | null; icon?: string | null; active: boolean }
type Page = { content: Item[]; hasNext: boolean; totalElements?: number }
type Stats = { total: number; active: number; hidden: number }
const SIZE = 12
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const fieldLabel = 'text-[11px] font-semibold uppercase tracking-[.05em] text-muted-foreground'
// Count-only queries (size=1, read totalElements) for the statistic cards.
const STAT_QUERIES: [keyof Stats, Record<string, string>][] = [['total', {}], ['active', { active: 'true' }], ['hidden', { active: 'false' }]]

export function TaxonomyPage({ kind, language = 'vi' }: { kind: 'topics' | 'tags'; language?: Language }) {
  const t = (message: string) => managementText(message, language)
  const vi = language === 'vi'
  const [items, setItems] = useState<Item[]>([])
  const [selected, setSelected] = useState<Item | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [keyword, setKeyword] = useState('')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState('')
  const [sortBy, setSortBy] = useState('CREATED_AT')
  const [direction, setDirection] = useState('DESC')
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [icon, setIcon] = useState('')
  const [iconQuery, setIconQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [total, setTotal] = useState<number | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)

  const base = `/api/v1/admin/${kind}`
  const one = vi ? (kind === 'topics' ? 'chủ đề' : 'thẻ') : (kind === 'topics' ? 'topic' : 'tag')
  const title = vi ? `Quản lý ${one}` : (kind === 'topics' ? 'Manage topics' : 'Manage tags')
  const Icon = kind === 'topics' ? BookOpen : Tag
  const topics = kind === 'topics'
  // Icon picker: a typed query searches Iconify; without one the topic name is searched and the popular set follows.
  const iconTerm = useDebouncedValue(formOpen && topics ? (iconQuery.trim() || name.trim()) : '', 300)
  const [iconSearch, setIconSearch] = useState<{ term: string; ids?: string[]; failed?: boolean }>({ term: '' })
  const [iconRetry, setIconRetry] = useState(0)
  useEffect(() => {
    if (!iconTerm) return
    const abort = new AbortController()
    setIconSearch({ term: iconTerm })
    searchIconify(iconTerm, abort.signal).then(
      ids => { if (!abort.signal.aborted) setIconSearch({ term: iconTerm, ids }) },
      () => { if (!abort.signal.aborted) setIconSearch({ term: iconTerm, failed: true }) })
    return () => abort.abort()
  }, [iconTerm, iconRetry])

  // Only the newest list request may update the page; an older search answering late must not overwrite it.
  const latest = useRef(0)
  const load = async () => {
    const id = ++latest.current
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page: String(page), size: String(SIZE), keyword: query, sortBy, direction })
      if (active) params.set('active', active)
      const result = await request<Page>(`${base}?${params}`)
      if (id !== latest.current) return
      const last = Math.max(0, Math.ceil((result.totalElements ?? 0) / SIZE) - 1)
      if (page > last) { setPage(last); return }
      setItems(result.content)
      setTotal(result.totalElements ?? null)
    } catch (e) {
      if (id === latest.current) setError(adminErrorText(e, language, t('Không tải được dữ liệu')))
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }

  // Statistics are decoration: a failed count leaves the card at "—" instead of blocking the list.
  // Like `load`, only the newest count may land: switching topics ↔ tags must not show the other kind's numbers.
  const latestStats = useRef(0)
  const loadStats = async () => {
    const id = ++latestStats.current
    try {
      const counts = await Promise.all(STAT_QUERIES.map(([, filter]) => request<Page>(`${base}?${new URLSearchParams({ page: '0', size: '1', ...filter })}`)))
      if (id !== latestStats.current) return
      setStats(Object.fromEntries(STAT_QUERIES.map(([key], i) => [key, counts[i].totalElements ?? 0])) as Stats)
    } catch {
      if (id === latestStats.current) setStats(null)
    }
  }

  useEffect(() => {
    setSelected(null)
    setName('')
    setDescription('')
    setPage(0)
    setQuery('')
    setKeyword('')
    setActive('')
    setFormOpen(false)
    setMessage('')
    setStats(null)
    void loadStats()
  }, [kind])
  useEffect(() => { void load() }, [kind, page, query, active, sortBy, direction])

  // Live search: typing updates the query after a short pause; Enter applies it at once.
  const typed = useDebouncedValue(keyword.trim())
  useEffect(() => { setPage(0); setQuery(typed) }, [typed])

  const open = async (id: string) => {
    setMessage('')
    try {
      const item = await request<Item>(`${base}/${id}`)
      setSelected(item)
      setName(item.name)
      setDescription(item.description || '')
      setIcon(item.icon || '')
      setIconQuery('')
      setError('')
      setFormOpen(true)
    } catch (e) {
      setError(adminErrorText(e, language, t('Không tải được chi tiết')))
    }
  }

  const create = () => {
    setSelected(null)
    setName('')
    setDescription('')
    setIcon('')
    setIconQuery('')
    setError('')
    setMessage('')
    setFormOpen(true)
  }

  const save = async () => {
    setLoading(true)
    setError('')
    setMessage('')
    const editing = selected !== null
    try {
      const item = await request<Item>(selected ? `${base}/${selected.id}` : base, {
        method: selected ? 'PATCH' : 'POST',
        body: JSON.stringify(topics ? { name, description, icon: icon || null } : { name, description }),
      })
      if (editing) setSelected(item)
      else { setSelected(null); setName(''); setDescription('') }
      setFormOpen(false)
      await load()
      void loadStats()
      setMessage(vi ? `${editing ? 'Đã cập nhật' : 'Đã tạo'} ${one}: ${item.name}` : `${editing ? 'Updated' : 'Created'} ${one}: ${item.name}`)
    } catch (e) {
      setError(adminErrorText(e, language, t('Không thể lưu')))
    } finally {
      setLoading(false)
    }
  }

  // Runs only after the AlertDialog is confirmed; same endpoint and payload as the old window.confirm flow.
  const toggle = async () => {
    if (!selected) return
    setLoading(true)
    setError('')
    setMessage('')
    try {
      const item = await request<Item>(`${base}/${selected.id}/status`, { method: 'PATCH', body: JSON.stringify({ active: !selected.active }) })
      setSelected(item)
      await load()
      void loadStats()
      setMessage(vi ? `${item.active ? 'Đã kích hoạt' : 'Đã ẩn'} ${one}: ${item.name}` : `${item.active ? 'Activated' : 'Hid'} ${one}: ${item.name}`)
    } catch (e) {
      setError(adminErrorText(e, language, t('Không thể cập nhật')))
    } finally {
      setLoading(false)
    }
  }

  const toggleWord = (item: Item | null) => item?.active ? (vi ? 'Ngừng hoạt động' : 'Deactivate') : (vi ? 'Kích hoạt' : 'Activate')
  const filter = (id: string, text: string, value: string, onChange: (value: string) => void, options: [string, string][]) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className={fieldLabel}>{text}</Label>
      <NativeSelect
        id={id}
        className="h-9 rounded-lg bg-background/70 pointer-coarse:min-h-11"
        value={value}
        onChange={e => { onChange(e.target.value); setPage(0) }}
      >
        {options.map(([v, option]) => <NativeSelectOption key={v} value={v}>{option}</NativeSelectOption>)}
      </NativeSelect>
    </div>
  )
  const errorText = error && (
    <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
      {error}
    </p>
  )
  const createButton = (
    <Button onClick={create} className={cn('h-9 rounded-full px-4 font-semibold', touch)}>
      <Plus />
      {t('Tạo mới')}
    </Button>
  )
  const statCards: [keyof Stats, string, ComponentType<{ className?: string }>, string, string][] = [
    ['total', vi ? `Tổng ${one}` : (kind === 'topics' ? 'Total topics' : 'Total tags'), Layers, 'bg-primary-soft text-accent-text', ''],
    ['active', vi ? 'Đang hoạt động' : 'Active', CheckCircle2, 'bg-tone-green-bg text-tone-green-fg', 'true'],
    ['hidden', vi ? 'Đang ẩn' : 'Hidden', EyeOff, 'bg-secondary text-muted-foreground', 'false'],
  ]
  const statusChips: [string, string][] = [
    ['', t('Tất cả')],
    ['true', t('Hoạt động')],
    ['false', t('Ẩn')],
  ]

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-12">
      <AdminHeader
        section={vi ? 'Nội dung' : 'Content'}
        icon={Icon}
        title={title}
        description={vi ? `Tạo, chỉnh sửa và bật tắt ${one} dùng để phân loại bài viết, khóa học và câu hỏi phỏng vấn.` : `Create, edit and toggle the ${one}s used across articles, courses and interview questions.`}
        links={adminContentLinks(language)}
        activePath={`/admin/${kind}`}
        language={language}
        actions={<div className="flex flex-wrap items-center gap-2"><RefreshButton language={language} loading={loading} onClick={() => { void load(); void loadStats() }} />{createButton}</div>}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* 3-Stat KPI Strip */}
        <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {statCards.map(([key, label, StatIcon, iconTile, targetFilter]) => {
            const isSelected = active === targetFilter
            return (
              <div
                key={key}
                onClick={() => { setActive(isSelected && targetFilter ? '' : targetFilter); setPage(0) }}
                className={cn(
                  'group flex cursor-pointer items-start justify-between gap-3 rounded-2xl border bg-card p-5 text-card-foreground shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 dark:shadow-none',
                  isSelected ? 'border-primary bg-primary-soft/30 ring-1 ring-primary/20' : 'border-border',
                )}
              >
                <div className="flex min-w-0 flex-col gap-2">
                  <dt className={fieldLabel}>{label}</dt>
                  <dd className="m-0 text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                    {stats ? stats[key].toLocaleString(vi ? 'vi-VN' : 'en-US') : '—'}
                  </dd>
                </div>
                <span aria-hidden className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105', iconTile)}>
                  <StatIcon className="size-4" />
                </span>
              </div>
            )
          })}
        </dl>

        {/* Unified Filter Bar */}
        <Card className="gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-3.5">
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              <SlidersHorizontal className="size-3.5 text-accent-text" aria-hidden />
              {vi ? 'Bộ lọc' : 'Filters'}
            </span>
            <div role="group" aria-label={t('Trạng thái')} className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1">
              {statusChips.map(([value, text]) => {
                const activeChip = active === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={activeChip}
                    onClick={() => { setActive(value); setPage(0) }}
                    className={cn(
                      'inline-flex h-7 cursor-pointer items-center rounded-lg px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
                      activeChip ? 'bg-card font-semibold text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {text}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 [&_[data-slot=native-select-wrapper]]:w-full">
            <form className="flex flex-col gap-1.5 sm:col-span-2" onSubmit={e => { e.preventDefault(); setPage(0); setQuery(keyword.trim()) }}>
              <Label htmlFor={`${kind}-search`} className={fieldLabel}>{t('Tìm kiếm')}</Label>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id={`${kind}-search`}
                  type="search"
                  className="h-9 rounded-lg bg-background/70 pl-10 pointer-coarse:min-h-11"
                  maxLength={100}
                  placeholder={vi ? `Nhập tên ${one}…` : `Search ${one}s…`}
                  value={keyword}
                  onChange={e => setKeyword(e.target.value)}
                />
              </div>
            </form>
            {filter(`${kind}-sort`, t('Sắp xếp'), sortBy, setSortBy, [['CREATED_AT', t('Ngày tạo')], ['UPDATED_AT', t('Ngày cập nhật')], ['NAME', t('Tên')]])}
            {filter(`${kind}-direction`, t('Thứ tự'), direction, setDirection, [['DESC', t('Giảm dần')], ['ASC', t('Tăng dần')]])}
          </div>
        </Card>

        {!formOpen && errorText}
        {message && (
          <p role="status" className="inline-flex items-center gap-2 self-start rounded-xl border border-tone-green-border bg-tone-green-bg px-4 py-3 text-sm font-semibold text-tone-green-fg animate-in fade-in">
            <CheckCircle2 aria-hidden className="size-4" />
            {message}
          </p>
        )}

        {/* Taxonomy Card Grid */}
        <section aria-labelledby={`${kind}-list`} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="h-6 w-1 rounded-full bg-primary" />
              <h2 id={`${kind}-list`} className="text-lg font-bold tracking-tight text-foreground">
                {vi ? `Danh sách ${one}` : (kind === 'topics' ? 'Topic list' : 'Tag list')}
              </h2>
            </div>
            {total !== null && (
              <Badge tone="slate" aria-live="polite" className="px-3 py-1 font-semibold tabular-nums">
                {vi ? `${total} kết quả` : `${total} ${total === 1 ? 'result' : 'results'}`}
              </Badge>
            )}
          </div>

          {loading && !items.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label={t('Đang tải...')}>
              {[0, 1, 2, 3, 4, 5].map(i => (
                <div key={i} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-11 rounded-xl" />
                    <Skeleton className="h-4 w-28" />
                  </div>
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              ))}
            </div>
          ) : !items.length ? (
            <EmptyState
              icon={Icon}
              title={t('Chưa có dữ liệu.')}
              description={vi ? `Tạo ${one} đầu tiên để tác giả gắn vào bài viết.` : 'Create the first one for authors to use.'}
              action={createButton}
            />
          ) : (
            <ul data-slot="taxonomy-grid" className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3 transition-opacity', loading && 'opacity-60')}>
              {items.map(item => (
                <li key={item.id} className="flex">
                  <button
                    type="button"
                    data-slot="taxonomy-card"
                    onClick={() => void open(item.id)}
                    className={cn(
                      'group flex w-full cursor-pointer flex-col gap-3.5 rounded-2xl border border-border bg-card p-5 text-left text-card-foreground shadow-2xs outline-none transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:shadow-none',
                      !item.active && 'opacity-70',
                    )}
                  >
                    <span className="flex w-full items-start gap-3">
                      {topics ? (
                        <TopicIcon icon={item.icon} name={item.name} />
                      ) : (
                        <span
                          aria-hidden
                          className={cn(
                            'flex size-11 shrink-0 items-center justify-center rounded-xl border',
                            item.active
                              ? 'border-primary-soft-border bg-primary-soft text-accent-text'
                              : 'border-border bg-secondary text-muted-foreground',
                          )}
                        >
                          <Hash className="size-5" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1 self-center text-base font-bold text-foreground transition-colors [overflow-wrap:anywhere] group-hover:text-accent-text">
                        {item.name}
                      </span>
                      <Badge tone={statusTone(item.active ? 'ACTIVE' : 'HIDDEN')}>
                        {item.active ? t('Hoạt động') : t('Ẩn')}
                      </Badge>
                    </span>
                    <span className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {item.description || (vi ? 'Chưa có mô tả.' : 'No description yet.')}
                    </span>
                    <span
                      aria-hidden
                      className="mt-auto inline-flex items-center gap-1 self-end text-xs font-semibold text-accent-text opacity-70 transition-all group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      {vi ? 'Chỉnh sửa' : 'Edit'}
                      <ChevronRight className="size-3.5" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <AdminPagination language={language} page={page} size={SIZE} total={total ?? 0} loading={loading} onPageChange={setPage} />
        </section>
      </div>

      {/* Centered Frosted-Backdrop Create/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          closeLabel={vi ? 'Đóng' : 'Close'}
          className="flex max-h-[88vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-lg"
        >
          <form className="flex min-h-0 flex-1 flex-col" onSubmit={e => { e.preventDefault(); void save() }}>
            <DialogHeader className="tv-hero-wash border-b border-border px-6 py-5 pr-14 text-left">
              <DialogTitle className="flex flex-wrap items-center gap-2 text-lg font-extrabold tracking-tight">
                {selected ? (
                  <>
                    <span>{vi ? 'Chỉnh sửa' : 'Edit'}:</span>
                    <Badge tone="slate" className="text-sm font-bold">{selected.name}</Badge>
                  </>
                ) : (
                  vi ? `Tạo ${one} mới` : `Create ${one}`
                )}
              </DialogTitle>
              <DialogDescription>
                {selected
                  ? (selected.active ? t('Hoạt động') : t('Ẩn'))
                  : (vi ? `Tên ${one} hiển thị cho tác giả và người đọc trên toàn nền tảng.` : `The name authors and readers will see across the platform.`)}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
              {errorText}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${kind}-name`} className={fieldLabel}>{t('Tên')}</Label>
                <Input
                  id={`${kind}-name`}
                  className="h-9 rounded-lg bg-background/70 pointer-coarse:min-h-11"
                  required
                  maxLength={100}
                  value={name}
                  onChange={e => setName(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${kind}-description`} className={fieldLabel}>{t('Mô tả')}</Label>
                <Textarea
                  id={`${kind}-description`}
                  rows={3}
                  className="max-h-44 overflow-y-auto rounded-lg bg-background/70"
                  maxLength={500}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                />
              </div>
              {topics && (
                <fieldset className="m-0 flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-background/60 p-4">
                  <legend className={`px-1 ${fieldLabel}`}>Icon</legend>
                  <div className="flex items-center gap-3">
                    <TopicIcon icon={icon} name={name || '?'} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {icon || (vi ? 'Chưa chọn — hiện chữ cái đầu' : 'None — initials are shown')}
                    </span>
                    {icon && (
                      <Button type="button" size="sm" variant="ghost" className="pointer-coarse:min-h-11 pointer-coarse:min-w-11" onClick={() => setIcon('')}>
                        <X />
                        {vi ? 'Bỏ icon' : 'Remove'}
                      </Button>
                    )}
                  </div>
                  <div className="relative">
                    <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      aria-label={vi ? 'Tìm icon' : 'Search icons'}
                      type="search"
                      className="h-9 rounded-lg bg-card pl-9 pointer-coarse:min-h-11"
                      placeholder={vi ? 'Tìm icon: java, docker, database…' : 'Search icons: java, docker, database…'}
                      value={iconQuery}
                      onChange={e => setIconQuery(e.target.value)}
                    />
                  </div>
                  {(() => {
                    const typed = iconQuery.trim()
                    const term = typed || name.trim()
                    const pending = !!term && (iconSearch.term !== term || (!iconSearch.ids && !iconSearch.failed))
                    const failed = !pending && !!term && iconSearch.failed
                    const found = term && !pending && !failed && iconSearch.term === term ? iconSearch.ids ?? [] : []
                    const ids = typed ? found : [...new Set([...found, ...POPULAR])].slice(0, 96)
                    return <>
                      {failed && (
                        <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-danger">
                          {vi ? 'Không tải được danh sách icon. Bạn vẫn có thể lưu chủ đề.' : 'Could not load icons. You can still save the topic.'}
                          <Button type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11 pointer-coarse:min-w-11" onClick={() => setIconRetry(n => n + 1)}>
                            <RefreshCw />
                            {vi ? 'Thử lại' : 'Retry'}
                          </Button>
                        </div>
                      )}
                      {typed && pending ? (
                        <>
                          <p aria-live="polite" className="text-xs text-muted-foreground">{vi ? 'Đang tìm icon…' : 'Searching icons…'}</p>
                          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className={cn('h-12 rounded-xl', i >= 4 && 'max-sm:hidden')} />)}
                          </div>
                        </>
                      ) : typed && !failed && !ids.length ? (
                        <p aria-live="polite" className="text-xs text-muted-foreground">
                          {vi ? 'Không tìm thấy icon phù hợp. Thử từ khóa tiếng Anh, ví dụ "database".' : 'No matching icons. Try an English keyword, e.g. "database".'}
                        </p>
                      ) : ids.length > 0 && (
                        <>
                          <p aria-live="polite" className="text-xs text-muted-foreground">
                            {typed
                              ? (vi ? `${ids.length} kết quả` : `${ids.length} results`)
                              : (vi ? 'Gợi ý theo tên chủ đề · gõ để tìm trong hàng nghìn icon (logos, devicon, lucide)' : 'Suggested from the topic name · type to search thousands of icons (logos, devicon, lucide)')}
                          </p>
                          <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto p-0.5 sm:grid-cols-6">
                            {ids.map(id => (
                              <Button
                                key={id}
                                type="button"
                                variant={icon === id ? 'default' : 'outline'}
                                title={id}
                                aria-label={id}
                                aria-pressed={icon === id}
                                className="h-12 rounded-xl pointer-coarse:min-h-12 pointer-coarse:min-w-11"
                                onClick={() => setIcon(id)}
                              >
                                <TopicIcon icon={id} name={id.split(':')[1]} className="size-8 border-0 bg-transparent dark:bg-transparent" />
                              </Button>
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  })()}
                </fieldset>
              )}
            </div>

            <DialogFooter className="gap-2 border-t border-border bg-muted/25 px-6 py-4 sm:justify-between">
              {selected ? (
                <Button type="button" variant={selected.active ? 'destructive' : 'outline'} disabled={loading} className={touch} onClick={() => setConfirming(true)}>
                  {selected.active ? <EyeOff /> : <Power />}
                  {toggleWord(selected)}
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" disabled={loading} className={touch}>
                {selected ? t('Lưu thay đổi') : t('Tạo mới')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        {selected && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{toggleWord(selected)}</AlertDialogTitle>
              <AlertDialogDescription>
                {vi ? `Thay đổi trạng thái ${selected.name}?` : `Change the status of ${selected.name}?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{vi ? 'Hủy' : 'Cancel'}</AlertDialogCancel>
              <AlertDialogAction variant={selected.active ? 'destructive' : 'default'} onClick={() => void toggle()}>
                {toggleWord(selected)}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </main>
  )
}
