import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button, buttonClasses } from '../../components/common/Button';
import { InputField } from '../../components/common/Input';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { authService } from '../../services';
import { isValidEmail } from '../../utils/validation.utils';

export function ForgotPasswordPage() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim()) {
      setError('Enter the email associated with your account.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }

    setError(undefined);
    setSubmitting(true);
    const result = await authService.requestPasswordReset(email);
    setSubmitting(false);

    if (result.ok) {
      setSubmittedEmail(email.trim());
    } else {
      setError(result.error ?? 'Unable to process reset request.');
    }
  };

  if (submittedEmail) {
    return (
      <div className="space-y-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success-soft text-success">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-text-primary">Check your inbox</h1>
          <p className="text-sm leading-relaxed text-text-secondary">
            In development mode, no real email is sent. Once Supabase Auth is connected, reset
            instructions will be delivered to{' '}
            <span className="font-medium text-text-primary">{submittedEmail}</span>.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <Link
            to="/reset-password"
            className={buttonClasses({ variant: 'primary', size: 'lg', className: 'w-full' })}
          >
            Preview reset password form
          </Link>
          <Link
            to="/login"
            className={buttonClasses({ variant: 'outline', size: 'lg', className: 'w-full' })}
          >
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text-primary">
          Reset your password
        </h1>
        <p className="text-sm text-text-secondary">
          Enter your work email and we will prepare a password recovery link.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <InputField
          label="Work email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@norushforge.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
          leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
        />

        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Send reset link
        </Button>
      </form>

      <Link
        to="/login"
        className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to sign in</span>
      </Link>
    </div>
  );
}
