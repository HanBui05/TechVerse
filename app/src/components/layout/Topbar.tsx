import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Globe, Menu, Moon, Sun } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { useSidebar } from '@/components/ui/sidebar'
import { Brand } from '../brand/Brand'
import { UserAvatar } from '../UserAvatar'
import type { Translation } from '../../data/i18n'
import type { UserProfile } from '../../services/profileService'
import type { Language, Theme } from '../../types/preferences'

type Props = {
  theme: Theme
  onToggleTheme: () => void
  language: Language
  onToggleLanguage: () => void
  t: Translation
  authenticated: boolean
  profile: UserProfile | null
}

const touch = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11'

/** Global sticky 64px topbar (desktop + mobile): 1-click theme/language toggle and account controls. */
export function Topbar({ theme, onToggleTheme, language, onToggleLanguage, t, authenticated, profile }: Props) {
  const { setOpenMobile } = useSidebar()
  const { pathname } = useLocation()

  // Any route change closes the mobile sidebar sheet cleanly.
  useEffect(() => { setOpenMobile(false) }, [pathname, setOpenMobile])

  const themeLabel = language === 'vi'
    ? (theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối')
    : (theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme')
  const langLabel = language === 'vi' ? 'Chuyển ngôn ngữ sang tiếng Anh' : 'Switch language to Vietnamese'

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/92 px-4 backdrop-blur-md transition-colors sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        <Button variant="ghost" size="icon" className={cn('md:hidden', touch)} onClick={() => setOpenMobile(true)} aria-label="Open menu">
          <Menu />
        </Button>
        <div className="md:hidden">
          <Brand compact />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleTheme}
          aria-label={themeLabel}
          title={themeLabel}
          className={cn('group rounded-full text-muted-foreground hover:bg-secondary hover:text-accent-text', touch)}
        >
          {theme === 'dark'
            ? <Sun className="size-4.5 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-45 group-hover:scale-110" aria-hidden />
            : <Moon className="size-4.5 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-rotate-12 group-hover:scale-110" aria-hidden />}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onToggleLanguage}
          aria-label={langLabel}
          title={langLabel}
          className={cn('h-8 gap-1.5 rounded-full px-3 text-xs font-semibold text-foreground', touch)}
        >
          <Globe className="size-3.5 text-muted-foreground transition-colors group-hover:text-accent-text" aria-hidden />
          <span>{language.toUpperCase()}</span>
        </Button>

        {authenticated && profile ? (
          <Link
            to="/profile"
            className={cn(
              'ml-1 inline-flex items-center gap-2 rounded-full border border-border bg-background/70 py-1 pr-3 pl-1 text-xs font-semibold text-foreground transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-px hover:border-primary-soft-border hover:bg-secondary hover:shadow-xs active:translate-y-0 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-ring',
              touch,
            )}
          >
            <UserAvatar name={profile.fullName} url={profile.avatarUrl} className="size-7 text-[11px]" />
            <span className="hidden max-w-36 truncate sm:inline">{profile.fullName}</span>
          </Link>
        ) : !authenticated ? (
          <div className="ml-1 hidden items-center gap-2 sm:flex">
            <Button asChild variant="ghost" size="sm" className={cn('rounded-full px-3.5 font-medium', touch)}>
              <Link to="/login">{t.login}</Link>
            </Button>
            <Button asChild size="sm" className={cn('rounded-full px-4 font-semibold', touch)}>
              <Link to="/register">{t.signup}</Link>
            </Button>
          </div>
        ) : null}
      </div>
    </header>
  )
}
