import { AlertCircle, ArrowRight, Info, Lock, Mail } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { InputField } from '../../components/common/Input';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { notificationService } from '../../services';
import { validateLoginForm } from '../../utils/validation.utils';
import type { FieldErrors } from '../../utils/validation.utils';

export function LoginPage() {
  useDocumentTitle('Sign in');
  const navigate = useNavigate();
  const { login, isMockMode } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors = validateLoginForm(email, password);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const result = await login({ email, password, rememberMe });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error ?? 'Unable to sign in. Please verify your details.');
      return;
    }

    notificationService.success(
      isMockMode ? 'Signed in (Development Mode)' : 'Signed in',
      isMockMode
        ? 'Local demo session started. Connect Supabase Auth for production sign-in.'
        : 'Welcome back to NRF Connect.',
    );
    navigate('/');
  };

  const handleDemoFill = () => {
    setEmail('arjun.mehta@norushforge.com');
    setPassword('DemoAccess#2026');
    setErrors({});
    setFormError(null);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
          Sign in to NRF Connect
        </h1>
        <p className="text-sm text-text-secondary">
          Access scheduled client reviews, meeting rooms, and history.
        </p>
      </div>

      {isMockMode && (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-secondary/70 p-3.5 text-xs leading-5 text-text-secondary">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div className="space-y-1">
            <p>
              Development mock mode is enabled. This form validates credentials locally and does not
              authenticate against a live Supabase Auth project yet.
            </p>
            <button
              type="button"
              onClick={handleDemoFill}
              className="font-medium text-primary hover:underline"
            >
              Fill sample credentials
            </button>
          </div>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft p-3.5 text-xs font-medium text-danger-foreground"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <InputField
          label="Work email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@norushforge.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
        />

        <InputField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          allowPasswordToggle
          leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
        />

        <div className="flex items-center justify-between gap-2 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-input-border accent-primary"
            />
            <span>Remember me</span>
          </label>
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          size="lg"
          loading={submitting}
          className="w-full"
          rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
        >
          Sign in
        </Button>
      </form>

      <p className="text-center text-sm text-text-secondary">
        New to NoRush Forge?{' '}
        <Link to="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
