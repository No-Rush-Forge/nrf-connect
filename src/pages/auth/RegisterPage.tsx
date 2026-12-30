import { AlertCircle, ArrowRight, Lock, Mail, User } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { InputField } from '../../components/common/Input';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { cn } from '../../utils/cn';
import { getPasswordStrength, validateRegistrationForm } from '../../utils/validation.utils';
import type { FieldErrors } from '../../utils/validation.utils';

export function RegisterPage() {
  useDocumentTitle('Create account');
  const navigate = useNavigate();
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const strength = getPasswordStrength(password);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors = validateRegistrationForm(fullName, email, password, confirmPassword);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const result = await register({ fullName, email, password });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error ?? 'Could not create your account.');
      return;
    }

    navigate(`/verify-email?email=${encodeURIComponent(result.email ?? email.trim())}`);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
          Create your account
        </h1>
        <p className="text-sm text-text-secondary">
          Provision a workspace identity for hosting and joining NRF Connect meetings.
        </p>
      </div>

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
          label="Full name"
          type="text"
          name="fullName"
          autoComplete="name"
          placeholder="Arjun Mehta"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={errors.fullName}
          leftIcon={<User className="h-4 w-4" aria-hidden="true" />}
        />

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

        <div className="space-y-2">
          <InputField
            label="Password"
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
          {password.length > 0 && (
            <div className="space-y-1">
              <div className="flex gap-1.5" aria-hidden="true">
                {[1, 2, 3, 4].map((segment) => (
                  <span
                    key={segment}
                    className={cn(
                      'h-1 flex-1 rounded-full transition-colors',
                      strength.score >= segment
                        ? strength.score <= 1
                          ? 'bg-danger'
                          : strength.score === 2
                            ? 'bg-warning'
                            : 'bg-success'
                        : 'bg-surface-tertiary',
                    )}
                  />
                ))}
              </div>
              <p className="text-xs text-text-muted">Password strength: {strength.label}</p>
            </div>
          )}
        </div>

        <InputField
          label="Confirm password"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={errors.confirmPassword}
          allowPasswordToggle
          leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
        />

        <Button
          type="submit"
          size="lg"
          loading={submitting}
          className="w-full"
          rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
        >
          Create account
        </Button>
      </form>

      <p className="text-center text-sm text-text-secondary">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
