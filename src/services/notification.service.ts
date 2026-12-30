import type { NotificationToast } from '../types';

type ToastListener = (toast: NotificationToast) => void;

const listeners = new Set<ToastListener>();

/**
 * Lightweight notification event bus decouples toast emission from React trees
 * so services and hooks can surface user feedback consistently.
 */
export const notificationService = {
  subscribe(listener: ToastListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  emit(input: Omit<NotificationToast, 'id'>): string {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const toast: NotificationToast = {
      durationMs: 4200,
      ...input,
      id,
    };
    listeners.forEach((listener) => listener(toast));
    return id;
  },

  success(title: string, description?: string): string {
    return this.emit({ title, description, variant: 'success' });
  },

  error(title: string, description?: string): string {
    return this.emit({ title, description, variant: 'danger', durationMs: 5600 });
  },

  warning(title: string, description?: string): string {
    return this.emit({ title, description, variant: 'warning' });
  },

  info(title: string, description?: string): string {
    return this.emit({ title, description, variant: 'info' });
  },
};
