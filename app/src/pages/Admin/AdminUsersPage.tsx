import { managementText, statusLabel } from '../../data/managementI18n'
import type { Language } from '../../types/preferences'
import { EmptyState } from '../../components/EmptyState'
import { UserAvatar } from '../../components/UserAvatar'
import { useEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { request } from '../../services/api/client'
import { adminErrorText } from './adminErrors'
import { AdminHeader, AdminLink, adminPeopleLinks } from './AdminHeader'
import { AdminPagination } from './AdminPagination'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Eye,
  Lock,
  LockOpen,
  PenLine,
  Phone,
  RefreshCw,
  Search,
  ShieldMinus,
  ShieldPlus,
  SlidersHorizontal,
  Users,
} from 'lucide-react'
import { cn } from 'cn'
import { Badge, type BadgeTone } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { statusTone } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'

type User = { id: string; fullName: string; email: string; roles: string[]; active: boolean; createdAt?: string; authorProfileStatus?: string | null; avatarUrl?: string | null; phoneNumber?: string | null; dateOfBirth?: string | null; authorProfile?: { bio: string; status: string } | null }
type Page = { content: User[]; hasNext: boolean; totalElements?: number }
type Pending = { userIds: string[]; nextActive: boolean; title: string }
type Stats = { total: number; active: number; locked: number; authors: number }
const SIZE = 12
const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'
const fieldLabel = 'text-[11px] font-semibold uppercase tracking-[.05em] text-muted-foreground'
// One template for the header row and every user row (xl and up, where the sidebar still leaves room for 7 columns); below xl each row stacks as a card.
const columns = 'xl:grid xl:grid-cols-[2.5rem_minmax(0,1.7fr)_minmax(0,1.6fr)_7rem_minmax(0,1.3fr)_6.5rem_7.5rem] xl:items-center xl:gap-4'
// Count-only queries (size=1, read totalElements) for the statistic cards; filters match the list API.
const STAT_QUERIES: [keyof Stats, Record<string, string>][] = [['total', {}], ['active', { active: 'true' }], ['locked', { active: 'false' }], ['authors', { role: 'AUTHOR' }]]

function roleTone(value: string): BadgeTone {
  switch (value) {
    case 'ADMIN': return 'amber'
    case 'MODERATOR': return 'blue'
    case 'AUTHOR': return 'green'
    default: return 'slate'
  }
}

// Mirrors the backend rule AUTHOR_CANNOT_BE_MODERATOR: an AUTHOR role or an application that is not rejected.
function isAuthor(user: User) {
  const status = user.authorProfile?.status ?? user.authorProfileStatus
  return user.roles.includes('AUTHOR') || (status != null && status !== 'REJECTED')
}

export function AdminUsersPage({ language = 'vi' }: { language?: Language } = {}) {
  const t = (message: string) => managementText(message, language)
  const vi = language === 'vi'
  const [users, setUsers] = useState<User[]>([])
  const [selected, setSelected] = useState<User | null>(null)
  const [ids, setIds] = useState<string[]>([])
  const [keyword, setKeyword] = useState('')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState('')
  const [role, setRole] = useState('')
  const [authorStatus, setAuthorStatus] = useState('')
  const [sortBy, setSortBy] = useState('CREATED_AT')
  const [direction, setDirection] = useState('DESC')
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  // Grant (true) or remove (false) MODERATOR for `selected`; separate from `pending` so only one AlertDialog opens.
  const [pendingRole, setPendingRole] = useState<boolean | null>(null)
  const [total, setTotal] = useState<number | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)

  // Only the newest list request may update the page; an older search answering late must not overwrite it.
  const latest = useRef(0)
  const load = async () => {
    const id = ++latest.current
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page: String(page), size: String(SIZE), keyword: query, sortBy, direction })
      if (active) params.set('active', active)
      if (role) params.set('role', role)
      if (authorStatus) params.set('authorStatus', authorStatus)
      const result = await request<Page>(`/api/v1/admin/users?${params}`)
      if (id !== latest.current) return
      const last = Math.max(0, Math.ceil((result.totalElements ?? 0) / SIZE) - 1)
      if (page > last) { setPage(last); return }
      setUsers(result.content)
      setTotal(result.totalElements ?? null)
    } catch (e) {
      if (id === latest.current) setError(adminErrorText(e, language, t('Không tải được người dùng')))
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }

  // Statistics are decoration: a failed count leaves the card at "—" instead of blocking the list.
  // Only the newest stats request may write: an older one answering late would show counts from before an action.
  const latestStats = useRef(0)
  const loadStats = async () => {
    const id = ++latestStats.current
    try {
      const counts = await Promise.all(STAT_QUERIES.map(([, filter]) => request<Page>(`/api/v1/admin/users?${new URLSearchParams({ page: '0', size: '1', ...filter })}`)))
      if (id !== latestStats.current) return
      setStats(Object.fromEntries(STAT_QUERIES.map(([key], i) => [key, counts[i].totalElements ?? 0])) as Stats)
    } catch {
      if (id === latestStats.current) setStats(null)
    }
  }

  useEffect(() => { setIds([]); void load() }, [page, query, active, role, authorStatus, sortBy, direction])
  useEffect(() => { void loadStats() }, [])

  // Live search: typing updates the query after a short pause; Enter applies it at once.
  const typed = useDebouncedValue(keyword.trim())
  useEffect(() => { setPage(0); setQuery(typed) }, [typed])

  const open = async (id: string) => {
    try {
      setSelected(await request<User>(`/api/v1/admin/users/${id}`))
      setError('')
    } catch (e) {
      setError(adminErrorText(e, language, t('Không tải được chi tiết')))
    }
  }

  // Runs only after the AlertDialog is confirmed; payload and reload order are unchanged from the old window.confirm flow.
  const update = async (userIds: string[], nextActive: boolean) => {
    if (!userIds.length) return
    setLoading(true)
    setError('')
    try {
      await request('/api/v1/admin/users/bulk-status', { method: 'PATCH', body: JSON.stringify({ userIds, active: nextActive }) })
      setIds([])
      if (selected && userIds.includes(selected.id)) await open(selected.id)
      await load()
      void loadStats()
    } catch (e) {
      setError(adminErrorText(e, language, t('Không thể cập nhật')))
    } finally {
      setLoading(false)
    }
  }

  const changeRole = async (user: User, grant: boolean) => {
    setLoading(true)
    setError('')
    try {
      const changed = await request<User>(`/api/v1/admin/users/${user.id}/roles/MODERATOR`, { method: grant ? 'PUT' : 'DELETE' })
      // The admin may have closed the dialog or opened someone else while waiting.
      setSelected(current => current?.id === changed.id ? changed : current)
      refresh()
    } catch (e) {
      setError(adminErrorText(e, language, vi ? 'Không thể đổi vai trò' : 'Could not change the role'))
    } finally {
      setLoading(false)
    }
  }

  const refresh = () => { void load(); void loadStats() }
  const question = (count: number, nextActive: boolean) => vi ? `${nextActive ? 'Mở khóa' : 'Khóa'} ${count} tài khoản đã chọn?` : `${nextActive ? 'Unlock' : 'Lock'} ${count} selected accounts?`
  const date = (value?: string | null) => value ? new Date(value).toLocaleDateString(vi ? 'vi-VN' : 'en-US') : '—'
  const statusBadge = (user: User) => (
    <Badge tone={statusTone(user.active ? 'ACTIVE' : 'LOCKED')}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {user.active ? t('Hoạt động') : t('Đã khóa')}
    </Badge>
  )
  const roleBadges = (roles: string[]) => roles.map(value => (
    <Badge key={value} tone={roleTone(value)}>
      {statusLabel(value, 'role', language)}
    </Badge>
  ))
  const lockOne = (user: User) => setPending({ userIds: [user.id], nextActive: !user.active, title: user.active ? t('Khóa tài khoản') : t('Mở khóa tài khoản') })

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

  const all: [string, string] = ['', t('Tất cả')]
  const errorText = error && (
    <p role="alert" className="rounded-xl border border-tone-rose-border bg-tone-rose-bg px-4 py-3 text-sm text-danger">
      {error}
    </p>
  )
  const statCards: [keyof Stats, string, ComponentType<{ className?: string }>, string, boolean, () => void][] = [
    ['total', t('Tổng người dùng'), Users, 'bg-primary-soft text-accent-text', !active && !role, () => { setActive(''); setRole(''); setPage(0) }],
    ['active', vi ? 'Đang hoạt động' : 'Active', CheckCircle2, 'bg-tone-green-bg text-tone-green-fg', active === 'true' && !role, () => { setActive(active === 'true' ? '' : 'true'); setRole(''); setPage(0) }],
    ['locked', t('Đã khóa'), Lock, 'bg-tone-rose-bg text-tone-rose-fg', active === 'false' && !role, () => { setActive(active === 'false' ? '' : 'false'); setRole(''); setPage(0) }],
    ['authors', vi ? 'Tác giả' : 'Authors', PenLine, 'bg-tone-blue-bg text-tone-blue-fg', role === 'AUTHOR', () => { setRole(role === 'AUTHOR' ? '' : 'AUTHOR'); setActive(''); setPage(0) }],
  ]
  const statusChips: [string, string][] = [
    ['', t('Tất cả')],
    ['true', t('Hoạt động')],
    ['false', t('Đã khóa')],
  ]

  return (
    <main className="tw-page flex min-w-0 flex-1 flex-col pb-24">
      <AdminHeader
        section={vi ? 'Người dùng' : 'Users'}
        icon={Users}
        title={t('Quản lý người dùng')}
        description={vi ? 'Tra cứu tài khoản, phân lọc vai trò, xem hồ sơ tác giả và khóa hoặc mở khóa hàng loạt.' : 'Search accounts, filter roles, inspect author profiles and lock or unlock accounts.'}
        links={adminPeopleLinks(language)}
        activePath="/admin/users"
        language={language}
        actions={
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading} className={cn('h-9 rounded-full px-4 font-semibold', touch)}>
            <RefreshCw aria-hidden className={cn('size-4', loading && 'animate-spin motion-reduce:animate-none')} />
            {vi ? 'Làm mới' : 'Refresh'}
          </Button>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* Interactive KPI Strip */}
        <dl className="m-0 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {statCards.map(([key, label, Icon, iconTile, isSelected, onSelect]) => (
            <div
              key={key}
              onClick={onSelect}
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
                <Icon className="size-4" />
              </span>
            </div>
          ))}
        </dl>

        {/* Filter & Search Panel */}
        <Card className="gap-4 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5 dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-3.5">
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
              <SlidersHorizontal className="size-3.5 text-accent-text" aria-hidden />
              {vi ? 'Bộ lọc' : 'Filters'}
            </span>
            <div role="group" aria-label={t('Tài khoản')} className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-secondary/70 p-1">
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

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-6 [&_[data-slot=native-select-wrapper]]:w-full">
            <form className="flex flex-col gap-1.5 sm:col-span-2" onSubmit={e => { e.preventDefault(); setPage(0); setQuery(keyword.trim()) }}>
              <Label htmlFor="admin-user-search" className={fieldLabel}>{t('Tìm theo tên hoặc email')}</Label>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="admin-user-search"
                  type="search"
                  className="h-9 rounded-lg bg-background/70 pl-10 pointer-coarse:min-h-11"
                  maxLength={100}
                  placeholder={vi ? 'Nhập tên hoặc email…' : 'Name or email…'}
                  value={keyword}
                  onChange={e => setKeyword(e.target.value)}
                />
              </div>
            </form>
            {filter('admin-user-role', t('Role'), role, setRole, [all, ...['LEARNER', 'AUTHOR', 'MODERATOR', 'ADMIN'].map(v => [v, statusLabel(v, 'role', language)] as [string, string])])}
            {filter('admin-user-author', t('Hồ sơ Author'), authorStatus, setAuthorStatus, [all, ...['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].map(v => [v, statusLabel(v, 'author', language)] as [string, string])])}
            {filter('admin-user-sort', t('Sắp xếp'), sortBy, setSortBy, [['CREATED_AT', t('Ngày tạo')], ['FULL_NAME', t('Họ tên')], ['EMAIL', t('Email')]])}
            {filter('admin-user-direction', t('Thứ tự'), direction, setDirection, [['DESC', t('Giảm dần')], ['ASC', t('Tăng dần')]])}
          </div>
        </Card>

        {!selected && errorText}

        {/* User Directory Card */}
        <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-2xs dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/80 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="h-5 w-1 rounded-full bg-primary" />
              <div className="flex flex-col gap-0.5">
                <h2 className="text-base font-bold tracking-tight text-foreground">{t('Danh sách người dùng')}</h2>
                <p className="text-xs text-muted-foreground">{vi ? 'Chọn một tài khoản để xem chi tiết, hoặc đánh dấu nhiều tài khoản để thao tác hàng loạt.' : 'Open an account for details, or select several to lock or unlock in bulk.'}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {total !== null && (
                <Badge tone="slate" aria-live="polite" className="px-3 py-1 font-semibold tabular-nums">
                  {vi ? `${total} kết quả` : `${total} ${total === 1 ? 'result' : 'results'}`}
                </Badge>
              )}
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground pointer-coarse:min-h-11">
                <Checkbox
                  checked={users.length > 0 && ids.length === users.length}
                  disabled={!users.length}
                  onCheckedChange={checked => setIds(checked === true ? users.map(u => u.id) : [])}
                />
                {t('Chọn trang này')}
              </label>
            </div>
          </div>

          <div aria-hidden className={cn('hidden border-b border-border/70 bg-muted/40 px-6 py-3', columns, fieldLabel)}>
            <span />
            <span>{vi ? 'Người dùng' : 'User'}</span>
            <span>Email</span>
            <span>{t('Trạng thái')}</span>
            <span>{t('Role')}</span>
            <span>{t('Ngày tạo')}</span>
            <span className="text-right">{vi ? 'Thao tác' : 'Actions'}</span>
          </div>

          {loading && !users.length ? (
            <div className="flex flex-col divide-y divide-border/70" aria-busy="true" aria-label={t('Đang tải...')}>
              {[0, 1, 2, 3, 4].map(i => (
                <div key={i} className="flex items-center gap-4 px-6 py-4">
                  <Skeleton className="size-5 rounded" />
                  <Skeleton className="size-10 rounded-full" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-64 max-w-full" />
                  </div>
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
              ))}
            </div>
          ) : !users.length ? (
            <EmptyState
              className="m-6"
              icon={Users}
              title={t('Không tìm thấy người dùng.')}
              description={vi ? 'Thử đổi từ khóa hoặc bộ lọc.' : 'Try another keyword or filter.'}
            />
          ) : (
            <ul data-slot="admin-user-list" className={cn('flex flex-col divide-y divide-border/70 transition-opacity', loading && 'opacity-60')}>
              {users.map(user => (
                <li
                  key={user.id}
                  className={cn(
                    'group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-5 py-3.5 transition-colors hover:bg-muted/40 sm:px-6',
                    columns,
                    ids.includes(user.id) && 'bg-primary-soft/25',
                  )}
                >
                  <label className="-m-3.5 flex cursor-pointer p-3.5">
                    <Checkbox
                      aria-label={`${vi ? 'Chọn' : 'Select'} ${user.fullName}`}
                      checked={ids.includes(user.id)}
                      onCheckedChange={checked => setIds(checked === true ? [...ids, user.id] : ids.filter(id => id !== user.id))}
                    />
                  </label>
                  <span className="flex min-w-0 items-center gap-3">
                    <UserAvatar name={user.fullName} url={user.avatarUrl} />
                    <span className="truncate font-semibold text-foreground">{user.fullName}</span>
                  </span>
                  <span className="justify-self-end xl:hidden">{statusBadge(user)}</span>
                  <span className="col-span-3 col-start-1 truncate text-sm text-muted-foreground xl:col-span-1 xl:col-start-auto">{user.email}</span>
                  <span className="hidden xl:block">{statusBadge(user)}</span>
                  <span className="col-span-3 flex flex-wrap gap-1 xl:col-span-1">
                    {roleBadges(user.roles)}
                    {user.authorProfileStatus && (
                      <Badge tone={statusTone(user.authorProfileStatus)}>
                        {statusLabel(user.authorProfileStatus, 'author', language)}
                      </Badge>
                    )}
                  </span>
                  <span className="col-span-2 inline-flex items-center gap-1 text-sm text-muted-foreground tabular-nums xl:col-span-1">
                    <CalendarDays aria-hidden className="size-3.5 xl:hidden" />
                    {date(user.createdAt)}
                  </span>
                  <span className="flex justify-end gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg"
                      aria-label={`${vi ? 'Xem chi tiết' : 'View details of'} ${user.fullName}`}
                      onClick={() => void open(user.id)}
                    >
                      <Eye />
                      {vi ? 'Xem' : 'View'}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className={cn('rounded-lg', user.active ? 'text-danger hover:bg-tone-rose-bg hover:text-danger' : 'text-tone-green-fg hover:bg-tone-green-bg')}
                      aria-label={`${user.active ? (vi ? 'Khóa' : 'Lock') : (vi ? 'Mở khóa' : 'Unlock')} ${user.fullName}`}
                      disabled={loading}
                      onClick={() => lockOne(user)}
                    >
                      {user.active ? <Lock /> : <LockOpen />}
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

      {/* Floating Bulk Actions Pill Bar */}
      {ids.length > 0 && (
        <div
          role="region"
          aria-label={vi ? 'Thao tác hàng loạt' : 'Bulk actions'}
          className="fixed inset-x-0 bottom-6 z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] animate-in items-center gap-3 rounded-full border border-border bg-card/95 py-2 pr-2 pl-5 text-card-foreground shadow-xl backdrop-blur-md fade-in slide-in-from-bottom-4"
        >
          <span className="text-sm font-bold whitespace-nowrap tabular-nums">{vi ? `Đã chọn ${ids.length}` : `${ids.length} selected`}</span>
          <Button size="sm" variant="destructive" className="rounded-full" disabled={loading} onClick={() => setPending({ userIds: ids, nextActive: false, title: vi ? 'Khóa' : 'Lock' })}>
            <Lock />
            {vi ? 'Khóa' : 'Lock'}
          </Button>
          <Button size="sm" variant="outline" className="rounded-full" disabled={loading} onClick={() => setPending({ userIds: ids, nextActive: true, title: vi ? 'Mở khóa' : 'Unlock' })}>
            <LockOpen />
            {vi ? 'Mở khóa' : 'Unlock'}
          </Button>
        </div>
      )}

      {/* Centered Frosted-Backdrop User Detail Modal */}
      <Dialog open={selected !== null} onOpenChange={next => { if (!next) setSelected(null) }}>
        <DialogContent
          closeLabel={vi ? 'Đóng' : 'Close'}
          className="flex max-h-[88vh] w-full flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-2xl sm:max-w-lg"
        >
          {selected && (
            <>
              <DialogHeader className="tv-hero-wash flex-row items-center gap-4 border-b border-border px-6 py-5 pr-14 text-left">
                <span className="sr-only">{t('Thông tin tài khoản')}</span>
                <UserAvatar className="size-14 shrink-0 text-lg ring-2 ring-border" name={selected.fullName} url={selected.avatarUrl} />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground">{selected.fullName}</DialogTitle>
                  <DialogDescription className="truncate text-sm text-muted-foreground">{selected.email}</DialogDescription>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {roleBadges(selected.roles)}
                    {statusBadge(selected)}
                  </div>
                </div>
              </DialogHeader>

              <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
                {errorText}

                <dl className="m-0 grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1 rounded-xl border border-border bg-background/70 p-3.5 dark:bg-background/50">
                    <dt className={cn(fieldLabel, 'inline-flex items-center gap-1.5')}>
                      <Phone aria-hidden className="size-3.5 text-accent-text" />
                      {t('Điện thoại:')}
                    </dt>
                    <dd className="m-0 text-sm font-semibold text-foreground tabular-nums">{selected.phoneNumber || '—'}</dd>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl border border-border bg-background/70 p-3.5 dark:bg-background/50">
                    <dt className={cn(fieldLabel, 'inline-flex items-center gap-1.5')}>
                      <CalendarDays aria-hidden className="size-3.5 text-accent-text" />
                      {t('Ngày sinh:')}
                    </dt>
                    <dd className="m-0 text-sm font-semibold text-foreground tabular-nums">{selected.dateOfBirth || '—'}</dd>
                  </div>
                </dl>

                {selected.authorProfile && (
                  <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-background/70 p-4 dark:bg-background/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className={fieldLabel}>{t('Hồ sơ Author:')}</h3>
                      <Badge tone={statusTone(selected.authorProfile.status)}>
                        {statusLabel(selected.authorProfile.status, 'author', language)}
                      </Badge>
                    </div>
                    <p className="max-h-44 overflow-y-auto border-l-3 border-l-primary pl-3.5 text-sm leading-relaxed whitespace-pre-line text-foreground/90">
                      {selected.authorProfile.bio}
                    </p>
                    <AdminLink
                      to="/admin/author-applications"
                      className="inline-flex w-fit items-center gap-1 pt-1 text-xs font-semibold text-accent-text hover:underline"
                    >
                      {vi ? 'Mở danh sách hồ sơ tác giả' : 'Open author applications'}
                      <ArrowRight aria-hidden className="size-3.5" />
                    </AdminLink>
                  </section>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/25 px-6 py-4">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {selected.createdAt ? `${t('Ngày tạo')}: ${date(selected.createdAt)}` : ''}
                </span>
                <div className="flex w-full flex-col gap-2 sm:ml-auto sm:w-auto sm:flex-row">
                  {!selected.roles.includes('ADMIN') && (selected.roles.includes('MODERATOR') ? (
                    <Button variant="outline" disabled={loading} className={cn('text-danger hover:text-danger', touch)} onClick={() => setPendingRole(false)}>
                      <ShieldMinus />
                      {vi ? 'Gỡ quyền kiểm duyệt' : 'Remove moderator role'}
                    </Button>
                  ) : isAuthor(selected) ? (
                    <>
                      <span id="admin-author-not-moderator" className="self-center text-xs text-muted-foreground">
                        {vi ? 'Tác giả không thể làm kiểm duyệt viên.' : 'An author cannot be a moderator.'}
                      </span>
                      <Button variant="outline" disabled className={touch} aria-describedby="admin-author-not-moderator">
                        <ShieldPlus />
                        {vi ? 'Cấp quyền kiểm duyệt' : 'Grant moderator role'}
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" disabled={loading} className={touch} onClick={() => setPendingRole(true)}>
                      <ShieldPlus />
                      {vi ? 'Cấp quyền kiểm duyệt' : 'Grant moderator role'}
                    </Button>
                  ))}
                  <Button variant={selected.active ? 'destructive' : 'default'} disabled={loading} className={touch} onClick={() => lockOne(selected)}>
                    {selected.active ? <Lock /> : <LockOpen />}
                    {selected.active ? t('Khóa tài khoản') : t('Mở khóa tài khoản')}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={pending !== null} onOpenChange={next => { if (!next) setPending(null) }}>
        {pending && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{pending.title}</AlertDialogTitle>
              <AlertDialogDescription>{question(pending.userIds.length, pending.nextActive)}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{vi ? 'Hủy' : 'Cancel'}</AlertDialogCancel>
              <AlertDialogAction variant={pending.nextActive ? 'default' : 'destructive'} onClick={() => void update(pending.userIds, pending.nextActive)}>
                {pending.title}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>

      <AlertDialog open={pendingRole !== null && selected !== null} onOpenChange={next => { if (!next) setPendingRole(null) }}>
        {pendingRole !== null && selected && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pendingRole ? (vi ? 'Cấp quyền kiểm duyệt?' : 'Grant moderator role?') : (vi ? 'Gỡ quyền kiểm duyệt?' : 'Remove moderator role?')}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {pendingRole
                  ? (vi ? `${selected.fullName} sẽ có quyền kiểm duyệt nội dung và xử lý báo cáo sau khi tải lại trang hoặc đăng nhập lại.`
                    : `${selected.fullName} will be able to moderate content and handle reports after reloading the page or signing in again.`)
                  : (vi ? `${selected.fullName} sẽ mất quyền kiểm duyệt và bị đăng xuất khỏi mọi thiết bị.`
                    : `${selected.fullName} will lose moderator access and be signed out on every device.`)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{vi ? 'Hủy' : 'Cancel'}</AlertDialogCancel>
              <AlertDialogAction variant={pendingRole ? 'default' : 'destructive'} onClick={() => void changeRole(selected, pendingRole)}>
                {pendingRole ? (vi ? 'Cấp quyền' : 'Grant') : (vi ? 'Gỡ quyền' : 'Remove')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </main>
  )
}
