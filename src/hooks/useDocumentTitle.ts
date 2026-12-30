import { useEffect } from 'react';
import { APP_CONFIG } from '../config/app.config';

export function useDocumentTitle(pageTitle: string): void {
  useEffect(() => {
    document.title = `${pageTitle} — ${APP_CONFIG.productName}`;
  }, [pageTitle]);
}
