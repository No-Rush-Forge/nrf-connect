import { MailCheck, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, buttonClasses } from '../../components/common/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { authService, notificationService } from '../../services';

export function VerifyEmailPage() {
  useDocumentTitle('Verify email');
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || 'your email address';
  const [resending, setResending] = useState(false);

  const handleResend = async () => {
    setResending(true);
    const result = await authService.resendVerificationEmail(email);
    setResending(false);
    if (result.ok) {
      notificationService.info(
        'Verification flow triggered',
        'In development mode no email is dispatched. Configure Supabase Auth to enable delivery.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
        <MailCheck className="h-6 w-6" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text-primary">
          Verify your email address
        </h1>
        <p className="text-sm leading-relaxed text-text-secondary">
          We prepared a verification step for{' '}
          <span className="font-medium text-text-primary">{email}</span>. Open the confirmation link
          sent by Supabase Auth once your backend environment is connected.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface-secondary/60 p-4 text-xs leading-5 text-text-secondary">
        Development mode is active: registration records are kept locally for UI preview and no
        external email was transmitted.
      </div>

      <div className="flex flex-col gap-3">
        <Button
          variant="secondary"
          size="lg"
          loading={resending}
          onClick={() => void handleResend()}
          leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          className="w-full"
        >
          Resend verification email
        </Button>
        <Link
          to="/login"
          className={buttonClasses({ variant: 'primary', size: 'lg', className: 'w-full' })}
        >
          Continue to sign in
        </Link>
      </div>
    </div>
  );
}
