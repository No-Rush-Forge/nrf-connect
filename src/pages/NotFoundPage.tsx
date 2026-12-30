import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonClasses } from '../components/common/Button';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center text-text-primary">
      <p className="font-mono text-sm font-medium text-primary">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-text-secondary">
        The meeting link or workspace route you requested does not exist.
      </p>
      <Link to="/" className={buttonClasses({ className: 'mt-6' })}>
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Return to dashboard</span>
      </Link>
    </div>
  );
}
