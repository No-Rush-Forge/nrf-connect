import { Moon, Sun } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { APP_CONFIG } from '../../config/app.config';
import { ASSET_PATHS } from '../../config/mock-data';
import { useTheme } from '../../contexts/ThemeContext';
import { BrandLogo } from '../common/BrandLogo';

export function AuthLayout() {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="grid min-h-screen grid-cols-1 bg-bg text-text-primary lg:grid-cols-12">
      {/* Left architectural showcase panel */}
      <div className="relative hidden overflow-hidden bg-sidebar-bg lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src={ASSET_PATHS.authBackdrop}
          alt="NoRush Forge glass conference room at dusk"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-sidebar-bg via-sidebar-bg/70 to-sidebar-bg/45"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="inline-flex">
            <BrandLogo variant="light" />
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="text-xs font-medium tracking-wide text-accent">
            NoRush Forge · Collaboration Suite
          </p>
          <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-sidebar-text">
            Focused video rooms built for client delivery and engineering reviews.
          </h2>
          <p className="text-sm leading-relaxed text-sidebar-text-muted">
            Direct peer-to-peer WebRTC meetings for 2–4 participants with screen sharing,
            host controls, and an architecture ready for Supabase Auth and Cloudflare Durable Objects.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-sidebar-border pt-5 text-xs text-sidebar-text-muted">
            <span className="whitespace-nowrap">Peer-to-peer WebRTC</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">Screen sharing</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">Light &amp; dark themes</span>
          </div>
        </div>
      </div>

      {/* Right form column */}
      <div className="relative flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Link to="/">
              <BrandLogo variant="dark" />
            </Link>
          </div>
          <div className="ml-auto flex items-center gap-3">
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
          </div>
        </div>

        <div className="mx-auto my-10 w-full max-w-[420px]">
          <Outlet />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
          <span>© {new Date().getFullYear()} NoRush Forge</span>
          {APP_CONFIG.isMockMode && (
            <span>Development mode active until Supabase is linked</span>
          )}
        </div>
      </div>
    </div>
  );
}
