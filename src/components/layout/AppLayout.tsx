import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PlusSquare,
  Settings,
  Sun,
  UserCircle,
  Video,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { APP_CONFIG } from '../../config/app.config';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { notificationService } from '../../services';
import { cn } from '../../utils/cn';
import { Avatar } from '../common/Avatar';
import { BrandLogo } from '../common/BrandLogo';
import { buttonClasses } from '../common/Button';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
  { label: 'Meetings', to: '/meetings', icon: Video, end: true },
  { label: 'Meeting History', to: '/history', icon: History },
  { label: 'Create Meeting', to: '/meetings/create', icon: PlusSquare },
  { label: 'Settings', to: '/settings', icon: Settings },
  { label: 'Profile', to: '/profile', icon: UserCircle },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/meetings': 'Meetings',
  '/meetings/create': 'Create Meeting',
  '/meetings/join': 'Join Meeting',
  '/history': 'Meeting History',
  '/settings': 'Settings',
  '/profile': 'Profile',
};

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, isMockMode, isLoading, isAuthenticated } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const currentTitle =
    ROUTE_TITLES[location.pathname] ??
    (location.pathname.startsWith('/meetings/join') ? 'Join Meeting' : 'Workspace');

  const handleLogout = async () => {
    await logout();
    notificationService.info('Signed out', 'You have exited your current session.');
    navigate('/login');
  };

  if (!APP_CONFIG.isMockMode && !isLoading && !isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const renderNavContent = (isMobileDrawer = false) => {
    const isCollapsed = isMobileDrawer ? false : collapsed;
    return (
      <div className="flex h-full flex-col bg-sidebar-bg text-sidebar-text">
        <div
          className={cn(
            'flex h-16 items-center border-b border-sidebar-border px-4',
            isCollapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="inline-flex items-center overflow-hidden rounded-lg focus-visible:outline-accent"
          >
            <BrandLogo variant="light" collapsed={isCollapsed} />
          </Link>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-sidebar-text-muted transition-colors hover:bg-sidebar-surface hover:text-sidebar-text"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150',
                    isCollapsed && 'justify-center px-0',
                    isActive
                      ? 'bg-sidebar-active-bg text-sidebar-active-text'
                      : 'text-sidebar-text-muted hover:bg-sidebar-surface hover:text-sidebar-text',
                  )
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                {!isCollapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          {!isCollapsed && (
            <Link
              to="/meetings/join"
              onClick={() => setMobileOpen(false)}
              className="mb-3 flex h-10 items-center justify-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-surface px-3 text-xs font-medium text-sidebar-text transition-colors hover:border-accent/40 hover:text-sidebar-active-text"
            >
              <CalendarClock className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>Join with meeting code</span>
            </Link>
          )}

          <div
            className={cn(
              'flex items-center gap-3 rounded-lg p-2',
              isCollapsed && 'justify-center',
            )}
          >
            <Avatar name={user?.fullName ?? 'Guest'} src={user?.avatarUrl} size="sm" />
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-sidebar-text">
                  {user?.fullName ?? 'Guest User'}
                </p>
                <p className="truncate text-xs text-sidebar-text-muted">
                  {user?.organization ?? APP_CONFIG.organizationName}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            title={isCollapsed ? 'Log out' : undefined}
            className={cn(
              'mt-1 flex h-9 w-full items-center gap-3 rounded-lg px-3 text-xs font-medium text-sidebar-text-muted transition-colors hover:bg-sidebar-surface hover:text-sidebar-text',
              isCollapsed && 'justify-center px-0',
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCollapsed && <span>Log out</span>}
          </button>

          {!isMobileDrawer && (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={cn(
                'mt-1 flex h-8 w-full items-center gap-2 rounded-lg px-3 text-xs text-sidebar-text-muted transition-colors hover:bg-sidebar-surface hover:text-sidebar-text',
                isCollapsed && 'justify-center px-0',
              )}
            >
              {isCollapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Collapse sidebar</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-bg text-text-primary">
      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen',
          collapsed ? 'lg:w-[72px]' : 'lg:w-[252px]',
        )}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile slide-over navigation */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-overlay backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[82vw] shadow-lg">
            {renderNavContent(true)}
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-panel sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-text-primary transition-colors hover:bg-surface-secondary lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-text-muted sm:inline">NoRush Forge</span>
              <span className="hidden text-text-muted sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-display text-base font-semibold text-text-primary sm:text-lg">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {isMockMode && (
              <span
                className="hidden text-xs text-text-muted md:inline"
                title="Mock development services are active until Supabase and Cloudflare Workers URLs are configured."
              >
                Development mode
              </span>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <Link
              to="/meetings/create"
              className={buttonClasses({ size: 'sm' })}
            >
              <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">New meeting</span>
              <span className="sm:hidden">New</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
