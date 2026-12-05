import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ArrowRight, BookCheck, ChevronDown, FileText, GraduationCap, Heart, MessageSquareQuote, PlayCircle, Receipt, LogOut, Settings, UserRound, UserRoundPlus, Wallet, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { messagingNavItem, navItems, settingsItems } from '../../data/navigation'
import { messagingText } from '../../data/messagingI18n'
import { messagingService } from '../../services/messagingService'
import type { Language } from '../../types/preferences'
import type { Translation } from '../../data/i18n'
import { Brand } from '../brand/Brand'
import { AccountIdentity } from './AccountIdentity'
import type { UserProfile } from '../../services/profileService'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sidebar as UiSidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarSeparator, SidebarTrigger, useSidebar,
} from '@/components/ui/sidebar'

// NavLink sets aria-current on the active route; SidebarFrame floats a pure-GPU gliding highlight pill underneath.
export const activeLink = "relative z-10 transition-colors duration-150 active:scale-[0.98] [&_svg]:transition-colors [&_svg]:duration-150 aria-[current=page]:bg-transparent aria-[current=page]:hover:bg-transparent aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-accent-foreground aria-[current=page]:[&_svg]:text-sidebar-accent-foreground"
// Clean monochrome icons in the sidebar; warm orange highlight on hover & active.
const cleanIcon = 'text-muted-foreground transition-colors duration-150 group-hover/menu-button:text-accent-text'
export const toneText: Record<string, string> = { blue: cleanIcon, green: cleanIcon, violet: cleanIcon, purple: cleanIcon, amber: cleanIcon, rose: cleanIcon, cyan: cleanIcon, sky: cleanIcon }

// Collapse state (desktop) and the mobile sheet live in the SidebarProvider that App controls.
export function useSidebarNav() {
  const { isMobile, state, setOpenMobile } = useSidebar()
  return { iconOnly: !isMobile && state === 'collapsed', close: () => setOpenMobile(false) }
}

type IndicatorRect = { top: number; left: number; width: number; height: number }

type FrameProps = { mobileTitle: string; toggleLabel: string; closeLabel: string; footer: ReactNode; footerClassName?: string; children: ReactNode }
// Shared shell for the user, admin and moderator sidebars: brand + toggle, scrollable menu with GPU-only gliding active pill, footer.
export function SidebarFrame({ mobileTitle, toggleLabel, closeLabel, footer, footerClassName, children }: FrameProps) {
  const { isMobile, setOpenMobile } = useSidebar()
  const { iconOnly } = useSidebarNav()
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)
  const [activeRect, setActiveRect] = useState<IndicatorRect | null>(null)
  const [animatePill, setAnimatePill] = useState(false)

  const syncActive = useCallback(() => {
    const nav = navRef.current
    if (!nav) return
    const current = nav.querySelector<HTMLElement>('[aria-current="page"]')
    if (!current) {
      setActiveRect(null)
      return
    }
    const navBox = nav.getBoundingClientRect()
    const elBox = current.getBoundingClientRect()
    if (elBox.width === 0 || elBox.height === 0) {
      setActiveRect(null)
      return
    }
    setActiveRect({
      top: elBox.top - navBox.top,
      left: elBox.left - navBox.left,
      width: elBox.width,
      height: elBox.height,
    })
  }, [])

  useLayoutEffect(() => {
    syncActive()
    const raf = requestAnimationFrame(() => {
      syncActive()
      setAnimatePill(true)
    })
    const timer = window.setTimeout(syncActive, 260)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [pathname, iconOnly, syncActive])

  useEffect(() => {
    const nav = navRef.current
    if (!nav || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => syncActive())
    ro.observe(nav)
    return () => ro.disconnect()
  }, [syncActive])

  return <UiSidebar collapsible="icon" mobileTitle={mobileTitle}>
    <SidebarHeader className="h-16 flex-row items-center justify-between border-b border-sidebar-border px-3 group-data-[collapsible=icon]:h-auto group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:py-3 pointer-coarse:group-data-[collapsible=icon]:px-0.5">
      <Brand compact={iconOnly} />
      {isMobile
        ? <Button variant="ghost" size="icon" onClick={() => setOpenMobile(false)} aria-label={closeLabel}><X /></Button>
        : <SidebarTrigger label={toggleLabel} className="size-8 text-muted-foreground" />}
    </SidebarHeader>
    <SidebarContent>
      <nav ref={navRef} className="relative flex flex-1 flex-col">
        {/* Pure-GPU gliding active pill + warm-orange left accent bar */}
        <span
          aria-hidden
          className={animatePill
            ? 'pointer-events-none absolute top-0 left-0 z-0 rounded-lg border border-primary-soft-border bg-sidebar-accent transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform'
            : 'pointer-events-none absolute top-0 left-0 z-0 rounded-lg border border-primary-soft-border bg-sidebar-accent will-change-transform'}
          style={activeRect ? {
            transform: `translate3d(${activeRect.left}px, ${activeRect.top}px, 0)`,
            width: activeRect.width,
            height: activeRect.height,
            opacity: 1,
          } : { opacity: 0, width: 0, height: 0 }}
        >
          <span className="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
        </span>
        {children}
      </nav>
    </SidebarContent>
    <SidebarFooter className={`border-t border-sidebar-border group-data-[collapsible=icon]:px-1 ${footerClassName ?? ''}`}>{footer}</SidebarFooter>
  </UiSidebar>
}

type SettingsLink = { path: string; icon: LucideIcon; tone: string; label: string }
// Collapsed by default; opens whenever the current page is one of its links so the active link stays visible.
export function SettingsMenu({ label, links, className, icon: Icon = Settings, tone = 'amber', prefix }: { label: string; links: SettingsLink[]; className?: string; icon?: LucideIcon; tone?: string; prefix?: string }) {
  const { pathname } = useLocation()
  const { iconOnly, close } = useSidebarNav()
  const { setOpen } = useSidebar()
  const inSettings = links.some(link => prefix ? pathname.startsWith(prefix) : link.path === pathname)
  const [open, setSettingsOpen] = useState(inSettings)
  useEffect(() => { if (inSettings) setSettingsOpen(true) }, [inSettings])
  return <SidebarGroup className={className}>
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton tooltip={label} aria-expanded={open} className="transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]" onClick={() => { if (iconOnly) { setOpen(true); setSettingsOpen(true) } else setSettingsOpen(!open) }}>
          <Icon className={toneText[tone]} data-tone={tone} /><span>{label}</span><ChevronDown className={`ml-auto transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${open ? 'rotate-180 text-accent-text' : ''}`} />
        </SidebarMenuButton>
        {open && !iconOnly && <SidebarMenuSub className="tv-submenu-enter">
          {links.map(({ path, icon: Icon, tone, label }) => <SidebarMenuSubItem key={path}><SidebarMenuSubButton asChild className={activeLink}><NavLink to={path} onClick={close}><Icon className={toneText[tone]} data-tone={tone} /><span>{label}</span></NavLink></SidebarMenuSubButton></SidebarMenuSubItem>)}
        </SidebarMenuSub>}
      </SidebarMenuItem>
    </SidebarMenu>
  </SidebarGroup>
}

export function SidebarAccount({ profile, onLogout, logoutLabel }: { profile: UserProfile | null; onLogout: () => void; logoutLabel: string }) {
  return <div className="flex min-w-0 items-center gap-2 rounded-xl border border-sidebar-border bg-background/60 p-1.5 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
    <AccountIdentity profile={profile} />
    <Button variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground hover:text-foreground" onClick={onLogout} aria-label={logoutLabel}><LogOut /></Button>
  </div>
}

type Props = { language: Language; t: Translation; authenticated: boolean; roles: string[]; profile: UserProfile | null; onLogout: () => void }
export function Sidebar({ language, t, authenticated, roles, profile, onLogout }: Props) {
  const { iconOnly, close } = useSidebarNav()
  const isAuthor = roles.includes('AUTHOR')
  const isReader = Boolean(authenticated && profile && !roles.some(role => role === 'ADMIN' || role === 'MODERATOR'))
  const [unreadCount, setUnreadCount] = useState(0)
  const mt = messagingText(language)

  useEffect(() => {
    if (!isReader) {
      setUnreadCount(0)
      return
    }
    return messagingService.subscribeUnread(setUnreadCount)
  }, [isReader])

  const subLinks = [
    ...(authenticated ? [{ path: '/profile', icon: UserRound, tone: 'blue', label: language === 'vi' ? 'Thông tin cá nhân' : 'Personal information' }] : []),
    ...settingsItems.map(({ path, icon, key, tone }) => ({ path, icon, tone, label: t[key as 'appearance' | 'language'] })),
  ]
  const authorLinks = [
    { path: '/author/blogs', icon: FileText, tone: 'green', label: language === 'vi' ? 'Bài viết của tôi' : 'My articles' },
    { path: '/author/courses', icon: GraduationCap, tone: 'blue', label: language === 'vi' ? 'Khóa học' : 'Courses' },
    { path: '/author/exercises', icon: BookCheck, tone: 'violet', label: language === 'vi' ? 'Bài tập' : 'Exercises' },
    { path: '/author/interview-questions', icon: MessageSquareQuote, tone: 'sky', label: language === 'vi' ? 'Câu hỏi phỏng vấn' : 'Interview questions' },
    { path: '/author/revenue', icon: Wallet, tone: 'green', label: language === 'vi' ? 'Doanh thu' : 'Revenue' },
  ]
  const footer = authenticated
    ? <SidebarAccount profile={profile} onLogout={onLogout} logoutLabel="Log out" />
    : <SidebarMenu className="gap-1.5 sm:hidden">
      <SidebarMenuItem><SidebarMenuButton asChild tooltip={t.login} className="rounded-lg bg-primary font-semibold text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"><Link to="/login" onClick={close}><ArrowRight /><span>{t.login}</span></Link></SidebarMenuButton></SidebarMenuItem>
      <SidebarMenuItem><SidebarMenuButton asChild variant="outline" tooltip={t.signup} className="rounded-lg"><Link to="/register" onClick={close}><UserRoundPlus /><span>{t.signup}</span></Link></SidebarMenuButton></SidebarMenuItem>
    </SidebarMenu>
  return <SidebarFrame mobileTitle={t.mainMenu} toggleLabel={iconOnly ? 'Expand menu' : 'Collapse menu'} closeLabel="Close menu" footer={footer} footerClassName={!authenticated ? 'sm:hidden' : undefined}>
    <SidebarGroup>
      <SidebarGroupLabel className="uppercase tracking-[.05em]">{t.mainMenu}</SidebarGroupLabel>
      <SidebarMenu>
        {navItems.map(({ path, icon: Icon, label, tone }) => <SidebarMenuItem key={path}><SidebarMenuButton asChild tooltip={label[language]} className={activeLink}><NavLink to={path} end={path === '/'} onClick={close}><Icon className={toneText[tone]} data-tone={tone} /><span>{label[language]}</span></NavLink></SidebarMenuButton></SidebarMenuItem>)}
        {isReader && (
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip={messagingNavItem.label[language]} className={activeLink}>
              <NavLink to={messagingNavItem.path} onClick={close} className="relative">
                <messagingNavItem.icon className={toneText[messagingNavItem.tone]} data-tone={messagingNavItem.tone} />
                <span>{messagingNavItem.label[language]}</span>
                {unreadCount > 0 && (
                  iconOnly ? (
                    <span
                      aria-label={mt('unreadConversations', { n: unreadCount })}
                      className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary"
                    />
                  ) : (
                    <Badge
                      tone="blue"
                      aria-label={mt('unreadConversations', { n: unreadCount })}
                      className="ml-auto rounded-full px-1.5 py-0 text-[11px] font-semibold"
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Badge>
                  )
                )}
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
        {authenticated && !isAuthor && <SidebarMenuItem><SidebarMenuButton asChild tooltip={language === 'vi' ? 'Tác giả' : 'Author'} className={activeLink}><NavLink to="/author/apply" onClick={close}><UserRound className={toneText.violet} data-tone="violet" /><span>{language === 'vi' ? 'Tác giả' : 'Author'}</span></NavLink></SidebarMenuButton></SidebarMenuItem>}
      </SidebarMenu>
    </SidebarGroup>
    {/* Fixed group (no collapse, no overview); waits for loaded roles so a management account never sees it, even during session restore. */}
    {authenticated && profile && !roles.some(role => role === 'ADMIN' || role === 'MODERATOR') && <SidebarGroup>
      <SidebarGroupLabel className="uppercase tracking-[.05em]">{language === 'vi' ? 'Góc của tôi' : 'My corner'}</SidebarGroupLabel>
      <SidebarMenu>
        <SidebarMenuItem><SidebarMenuButton asChild tooltip={language === 'vi' ? 'Bài đã lưu' : 'Saved articles'} className={activeLink}><NavLink to="/me/saved-articles" onClick={close}><Heart className={toneText.rose} data-tone="rose" /><span>{language === 'vi' ? 'Bài đã lưu' : 'Saved articles'}</span></NavLink></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton asChild tooltip={language === 'vi' ? 'Khóa học của tôi' : 'My courses'} className={activeLink}><NavLink to="/me/courses" onClick={close}><PlayCircle className={toneText.amber} data-tone="amber" /><span>{language === 'vi' ? 'Khóa học của tôi' : 'My courses'}</span></NavLink></SidebarMenuButton></SidebarMenuItem>
        <SidebarMenuItem><SidebarMenuButton asChild tooltip={language === 'vi' ? 'Đơn hàng của tôi' : 'My orders'} className={activeLink}><NavLink to="/me/orders" onClick={close}><Receipt className={toneText.sky} data-tone="sky" /><span>{language === 'vi' ? 'Đơn hàng của tôi' : 'My orders'}</span></NavLink></SidebarMenuButton></SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>}
    {/* Collapsed group for Authors only; opens itself on any /author/* route so the active link stays visible. */}
    {authenticated && isAuthor && <SettingsMenu label={language === 'vi' ? 'Tác giả' : 'Author'} icon={UserRound} tone="violet" prefix="/author/" links={authorLinks} />}
    {authenticated && <SidebarSeparator />}
    <SettingsMenu label={t.settings} links={subLinks} />
  </SidebarFrame>
}
