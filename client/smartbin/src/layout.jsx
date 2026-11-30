import React, { useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, NavLink } from 'react-router-dom';
import {
  Home, LayoutDashboard, Map, ScanQrCode, Trophy, Info, LogOut, Moon, Sun, ShieldCheck, Download, Languages, Check, Store,
  UserRound, Settings, Monitor, ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import PageTransition from '@/components/PageTransition';
import { cn } from '@/lib/utils';
import { DURATION, indicatorTransition } from '@/lib/motion';
import { prefetchProps } from './routes';
import { useAuth } from './authContext';
import { useTheme } from './themeContext';
import { useI18n, LANGUAGES, tk } from './i18n';
import { useInstallPrompt } from './pwa';
import { Logo, BRAND_NAME, CONTACT_EMAIL } from './brand';
import { BackButton } from './nav';
import { useLogout } from './logout';
import { ROLE_LABELS, initialsOf } from './account';

export function ThemeToggle({ className = '' }) {
  const { resolved, toggle } = useTheme();
  const { t } = useI18n();
  const dark = resolved === 'dark';
  const label = dark ? t('Switch to light theme') : t('Switch to dark theme');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon" shape="pill" onClick={toggle} aria-label={label} className={className}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={dark ? 'sun' : 'moon'}
              initial={{ opacity: 0, rotate: -60, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 60, scale: 0.7 }}
              transition={{ duration: DURATION.fast }}
              className="inline-flex"
            >
              {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
            </motion.span>
          </AnimatePresence>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{dark ? t('Light theme') : t('Dark theme')}</TooltipContent>
    </Tooltip>
  );
}

// English / ಕನ್ನಡ / हिन्दी. The choice is remembered on this device.
export function LanguageSwitcher({ className = '', tone = 'default' }) {
  const { lang, setLang, t } = useI18n();
  const currentLang = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          shape="pill"
          aria-label={t('Language')}
          title={t('Language')}
          className={cn('px-2.5', tone === 'light' && 'text-white hover:bg-white/10 hover:text-white', className)}
        >
          <Languages size={20} aria-hidden="true" />
          <span className="hidden sm:inline">{currentLang.native}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-xl">
        <DropdownMenuLabel className="text-xs text-muted-foreground">{t('Language')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={lang} onValueChange={setLang}>
          {LANGUAGES.map((l) => (
            <DropdownMenuRadioItem key={l.code} value={l.code} lang={l.code} className="rounded-lg cursor-pointer">
              <span className="font-semibold">{l.native}</span>
              {l.code !== 'en' && <span className="text-muted-foreground">&nbsp;· {l.label}</span>}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Avatar({ name, email, size = 36, className = '' }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={`inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground font-bold select-none flex-shrink-0 ${className}`}
    >
      {initialsOf(name, email)}
    </span>
  );
}

// Light / Dark / System segmented control with a sliding highlight.
export function ThemeChooser({ className = '' }) {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();
  const groupId = useId();
  const opts = [
    { id: 'light', label: tk('Light'), icon: Sun },
    { id: 'dark', label: tk('Dark'), icon: Moon },
    { id: 'system', label: tk('System'), icon: Monitor },
  ];
  return (
    <div role="radiogroup" aria-label={t('Theme')} className={`grid grid-cols-3 gap-1 p-1 rounded-xl bg-muted ${className}`}>
      {opts.map((o) => {
        const active = theme === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(o.id)}
            className={`relative flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors ${active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {active && (
              <motion.span layoutId={`theme-pill-${groupId}`} transition={indicatorTransition} className="absolute inset-0 rounded-lg bg-card shadow-sm" aria-hidden="true" />
            )}
            <span className="relative flex items-center gap-1.5"><o.icon size={14} aria-hidden="true" /> {t(o.label)}</span>
          </button>
        );
      })}
    </div>
  );
}

// Top-right account button: avatar opens a menu with the user's name, shortcuts and sign out.
function AccountMenu() {
  const { user, profile, home } = useAuth();
  const { t } = useI18n();
  const logout = useLogout();

  const name = profile?.name || user?.email?.split('@')[0] || '';
  const email = profile?.email || user?.email || '';
  const role = profile?.role;
  const homeLabel = role === 'admin' ? tk('Operations console') : role === 'vendor' ? tk('Payment counter') : tk('Dashboard');
  const HomeIcon = role === 'admin' ? ShieldCheck : role === 'vendor' ? Store : LayoutDashboard;
  const item = 'gap-3 px-3 py-2.5 rounded-lg cursor-pointer text-sm';
  const links = [
    { to: '/profile', icon: UserRound, label: tk('My profile') },
    { to: home, icon: HomeIcon, label: homeLabel },
    { to: '/settings', icon: Settings, label: tk('Settings') },
    { to: '/about#contact', icon: Info, label: tk('Help & contact') },
  ];

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('Account menu')}
          title={name}
          className="group inline-flex items-center gap-1 p-1 rounded-full hover:bg-accent transition-colors"
        >
          <Avatar name={profile?.name} email={email} size={32} />
          <ChevronDown size={14} className="hidden sm:block text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-72 max-w-[calc(100vw-2rem)] rounded-2xl p-1.5">
        <div className="flex items-center gap-3 px-2.5 py-3">
          <Avatar name={profile?.name} email={email} size={44} />
          <div className="min-w-0">
            <p className="font-bold text-foreground truncate">{name}</p>
            <p className="text-xs text-muted-foreground truncate">{email}</p>
            {role && <Badge variant="secondary" className="mt-1 text-[11px] text-primary">{t(ROLE_LABELS[role] || role)}</Badge>}
          </div>
        </div>
        <DropdownMenuSeparator />
        {links.map((l) => (
          <DropdownMenuItem key={l.to + l.label} asChild className={item}>
            <Link to={l.to} {...prefetchProps(l.to)}><l.icon size={18} className="text-muted-foreground" aria-hidden="true" /> {t(l.label)}</Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <div className="px-2.5 py-2">
          <p className="text-xs font-semibold text-muted-foreground mb-2">{t('Theme')}</p>
          <ThemeChooser />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => logout()} className={`${item} text-destructive focus:text-destructive focus:bg-destructive/10`}>
          <LogOut size={18} aria-hidden="true" /> {t('Log out')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Navigation entries depend on who is signed in.
function useNavItems() {
  const { status, profile } = useAuth();
  const signedIn = status === 'signedIn';
  const role = profile?.role;
  const homeItem = !signedIn
    ? { to: '/', label: tk('Home'), short: tk('Home'), icon: Home, end: true }
    : role === 'admin'
      ? { to: '/admin', label: tk('Operations'), short: tk('Ops'), icon: ShieldCheck }
      : role === 'vendor'
        ? { to: '/counter', label: tk('Counter'), short: tk('Counter'), icon: Store }
        : { to: '/dashboard', label: tk('Dashboard'), short: tk('Home'), icon: LayoutDashboard };
  return {
    signedIn,
    canScan: signedIn && role === 'user',
    items: [
      homeItem,
      { to: '/map', label: tk('Bin Map'), short: tk('Map'), icon: Map },
      { to: '/leagues', label: tk('Leagues'), short: tk('Leagues'), icon: Trophy },
      { to: '/about', label: tk('About'), short: tk('About'), icon: Info },
    ],
  };
}

const desktopLink = ({ isActive }) =>
  `relative block px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${isActive
    ? 'text-primary'
    : 'text-muted-foreground hover:text-foreground hover:bg-accent/60'}`;

function Navbar() {
  const { t } = useI18n();
  const { signedIn, canScan, items } = useNavItems();

  return (
    <header className="sticky top-0 z-40 bg-card/80 backdrop-blur-md border-b border-border pt-[env(safe-area-inset-top)]">
      <nav aria-label={t('Main')} className="max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-4 px-4 h-16">
        <div className="flex items-center gap-1 min-w-0">
          <BackButton />
          <Link to="/" aria-label={t('{brand} home', { brand: BRAND_NAME })} className="rounded-lg flex-shrink-0">
            <Logo size={32} />
          </Link>
        </div>

        <ul className="hidden md:flex items-center gap-1">
          {items.map((it) => (
            <li key={it.to}>
              <NavLink to={it.to} end={it.end} className={desktopLink} {...prefetchProps(it.to)}>
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="nav-active" transition={indicatorTransition} className="absolute inset-0 rounded-lg bg-primary/10" aria-hidden="true" />}
                    <span className="relative">{t(it.label)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-0.5 sm:gap-2">
          <LanguageSwitcher />
          {!signedIn && <ThemeToggle />}
          {signedIn ? (
            <>
              {canScan && (
                <Button asChild shape="pill" className="hidden md:inline-flex font-bold">
                  <Link to="/scan" {...prefetchProps('/scan')}><ScanQrCode size={18} aria-hidden="true" /> {t('Scan')}</Link>
                </Button>
              )}
              <AccountMenu />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" shape="pill" className="px-2 sm:px-3 text-foreground">
                <Link to="/login" {...prefetchProps('/login')}>{t('Log in')}</Link>
              </Button>
              <Button asChild shape="pill" className="hidden sm:inline-flex font-bold">
                <Link to="/register" {...prefetchProps('/register')}>{t('Sign up')}</Link>
              </Button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

// Thumb-reach navigation on phones. Users get a raised Scan button in the middle.
function BottomNav() {
  const { t } = useI18n();
  const { canScan, items } = useNavItems();
  const [home, map, board, about] = items;
  const tabs = canScan ? [home, map, null, board, about] : [home, map, board, about];

  const tabClass = ({ isActive }) =>
    `relative flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-semibold transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground'}`;

  return (
    <nav
      aria-label={t('Quick navigation')}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-card/90 backdrop-blur-md border-t border-border pb-[env(safe-area-inset-bottom)]"
    >
      <ul className={`grid h-16 ${tabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'}`}>
        {tabs.map((it) =>
          it ? (
            <li key={it.to}>
              <NavLink to={it.to} end={it.end} className={tabClass} {...prefetchProps(it.to)}>
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="bottom-nav-active" transition={indicatorTransition} className="absolute top-0 h-0.5 w-8 rounded-full bg-primary" aria-hidden="true" />}
                    <motion.span animate={{ y: isActive ? -1 : 0, scale: isActive ? 1.08 : 1 }} transition={{ duration: DURATION.fast }} className="inline-flex">
                      <it.icon size={22} aria-hidden="true" />
                    </motion.span>
                    <span className="truncate max-w-full px-1">{t(it.short)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ) : (
            <li key="scan" className="flex justify-center">
              <NavLink
                to="/scan"
                aria-label={t('Scan a bin')}
                {...prefetchProps('/scan')}
                className="-mt-6 w-16 h-16 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background flex items-center justify-center hover:bg-primary/90 active:scale-95 transition"
              >
                <ScanQrCode size={28} aria-hidden="true" />
              </NavLink>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}

export function InstallAppButton({ className = '' }) {
  const { canInstall, install } = useInstallPrompt();
  const { t } = useI18n();
  if (!canInstall) return null;
  return (
    <Button type="button" variant="soft" shape="pill" onClick={install} className={cn('font-bold', className)}>
      <Download size={16} aria-hidden="true" /> {t('Install the app')}
    </Button>
  );
}

function Footer() {
  const { t } = useI18n();
  const year = new Date().getFullYear();
  return (
    <footer className="bg-card border-t border-border mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-10 grid gap-8 sm:grid-cols-3">
        <div>
          <Logo size={28} textClassName="text-lg" />
          <p className="mt-3 text-sm text-gray-500 max-w-xs">
            {t('Scan. Sort. Earn.')} {t('AI-assisted waste sorting that rewards every correctly binned item.')}
          </p>
          <InstallAppButton className="mt-4" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-gray-800 mb-3">{t('Explore')}</h2>
          <ul className="space-y-2 text-sm">
            <li><Link to="/map" {...prefetchProps('/map')} className="text-muted-foreground hover:text-primary transition-colors">{t('Find a bin')}</Link></li>
            <li><Link to="/leagues" {...prefetchProps('/leagues')} className="text-muted-foreground hover:text-primary transition-colors">{t('Campus leagues')}</Link></li>
            <li><Link to="/about" {...prefetchProps('/about')} className="text-muted-foreground hover:text-primary transition-colors">{t('About us')}</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-bold text-gray-800 mb-3">{t('Contact')}</h2>
          <ul className="space-y-2 text-sm">
            <li><a href={`mailto:${CONTACT_EMAIL}`} className="text-muted-foreground hover:text-primary transition-colors break-all">{CONTACT_EMAIL}</a></li>
            <li><Link to="/about#contact" className="text-muted-foreground hover:text-primary transition-colors">{t('Send us a message')}</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t border-gray-100 py-4 text-center text-xs text-gray-500">
        © {year} {BRAND_NAME}. {t('Built at Dr. Ambedkar Institute of Technology, Bengaluru.')}
      </p>
    </footer>
  );
}

// Shared page frame: skip link, navbar, page content, footer and the phone bottom bar.
// fullHeight: the page fills the viewport below the navbar (map, scanner) and has no footer.
export default function AppShell({ children, footer = true, fullHeight = false, className = '' }) {
  const { t } = useI18n();
  return (
    <div className={`flex flex-col bg-background ${fullHeight ? 'h-dvh' : 'min-h-dvh'}`}>
      <a href="#main" className="skip-link">{t('Skip to content')}</a>
      <Navbar />
      <main
        id="main"
        tabIndex={-1}
        className={`flex-1 outline-none ${fullHeight ? 'min-h-0 flex flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0' : ''} ${className}`}
      >
        <PageTransition className={fullHeight ? 'flex-1 min-h-0 flex flex-col' : ''}>{children}</PageTransition>
      </main>
      {footer && !fullHeight && <Footer />}
      {!fullHeight && <div className="h-[calc(4rem+env(safe-area-inset-bottom))] md:hidden" aria-hidden="true" />}
      <BottomNav />
    </div>
  );
}
