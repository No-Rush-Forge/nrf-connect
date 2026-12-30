import { CheckCircle2, Lock } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button, buttonClasses } from '../../components/common/Button';
import { InputField } from '../../components/common/Input';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { authService } from '../../services';
import { validateResetPasswordForm } from '../../utils/validation.utils';
import type { FieldErrors } from '../../utils/validation.utils';

export function ResetPasswordPage() {
  useDocumentTitle('Set new password');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validateResetPasswordForm(password, confirmPassword);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const result = await authService.resetPassword(password);
    setSubmitting(false);

    if (result.ok) {
      setCompleted(true);
    } else {
      setErrors({ password: result.error ?? 'Unable to update password.' });
    }
  };

  if (completed) {
    return (
      <div className="space-y-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success-soft text-success">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-text-primary">Password updated</h1>
          <p className="text-sm text-text-secondary">
            Development validation passed. Once Supabase Auth is enabled, this action will persist
            your new password securely.
          </p>
        </div>
        <Link
          to="/login"
          className={buttonClasses({ size: 'lg', className: 'w-full' })}
        >
          Return to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text-primary">
          Set a new password
        </h1>
        <p className="text-sm text-text-secondary">
          Choose a strong password with at least 8 characters.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <InputField
          label="New password"
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          allowPasswordToggle
          leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
        />

        <InputField
          label="Confirm new password"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={errors.confirmPassword}
          allowPasswordToggle
          leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
        />

        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Update password
        </Button>
      </form>
    </div>
  );
}
