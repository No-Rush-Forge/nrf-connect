import { cn } from '../../utils/cn';

interface BrandLogoProps {
  variant?: 'light' | 'dark' | 'auto';
  collapsed?: boolean;
  className?: string;
}

export function BrandLogo({ variant = 'auto', collapsed = false, className }: BrandLogoProps) {
  const textClass =
    variant === 'light'
      ? 'text-sidebar-text'
      : variant === 'dark'
        ? 'text-text-primary'
        : 'text-text-primary';

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="9" fill="var(--color-primary)" />
        <path
          d="M10.5 23.5V12.5H13.6L19.4 20.1V12.5H22.2V23.5H19.1L13.3 15.9V23.5H10.5Z"
          fill="var(--color-primary-foreground)"
        />
        <path
          d="M23.5 14.5C25.9853 14.5 28 16.5147 28 19C28 21.4853 25.9853 23.5 23.5 23.5"
          stroke="var(--color-accent)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      {!collapsed && (
        <span
          className={cn(
            'font-display text-lg font-bold tracking-tight whitespace-nowrap',
            textClass,
          )}
        >
          NRF Connect
        </span>
      )}
    </span>
  );
}
