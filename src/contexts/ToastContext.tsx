import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { notificationService } from '../services';
import type { NotificationToast } from '../types';
import { cn } from '../utils/cn';

const VARIANT_META: Record<
  NotificationToast['variant'],
  { icon: typeof Info; accentClass: string }
> = {
  success: { icon: CheckCircle2, accentClass: 'text-success' },
  warning: { icon: AlertTriangle, accentClass: 'text-warning' },
  danger: { icon: AlertCircle, accentClass: 'text-danger' },
  info: { icon: Info, accentClass: 'text-info' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<NotificationToast[]>([]);

  useEffect(() => {
    const unsubscribe = notificationService.subscribe((toast) => {
      setToasts((prev) => [...prev.slice(-3), toast]);
      const delay = toast.durationMs ?? 4200;
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== toast.id));
      }, delay);
    });
    return unsubscribe;
  }, []);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 sm:right-6 sm:bottom-6"
      >
        {toasts.map((toast) => {
          const meta = VARIANT_META[toast.variant];
          const Icon = meta.icon;
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-surface-elevated p-4 text-text-primary shadow-lg transition-all duration-200',
              )}
            >
              <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', meta.accentClass)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-5">{toast.title}</p>
                {toast.description && (
                  <p className="mt-1 text-xs leading-4 text-text-secondary">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-text-muted transition-colors hover:bg-surface-secondary hover:text-text-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
