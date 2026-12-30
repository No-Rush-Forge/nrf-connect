import { Camera, Check, Lock, Mail, User } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { InputField, SelectField } from '../../components/common/Input';
import { ASSET_PATHS } from '../../config/mock-data';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { notificationService, userService } from '../../services';
import { formatRelativeDate } from '../../utils/meeting.utils';
import { validateResetPasswordForm } from '../../utils/validation.utils';
import type { FieldErrors } from '../../utils/validation.utils';

const AVATAR_PRESETS = [
  { label: 'Portrait A', url: ASSET_PATHS.avatarArjun },
  { label: 'Portrait B', url: ASSET_PATHS.avatarMaya },
  { label: 'Portrait C', url: ASSET_PATHS.avatarDaniel },
  { label: 'Portrait D', url: ASSET_PATHS.avatarLin },
];

export function ProfilePage() {
  useDocumentTitle('Profile');
  const { user, updateProfile } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [roleTitle, setRoleTitle] = useState(user?.roleTitle ?? '');
  const [organization, setOrganization] = useState(user?.organization ?? 'NoRush Forge');
  const [timezone, setTimezone] = useState(user?.timezone ?? 'UTC+05:30 · Asia/Kolkata');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<FieldErrors>({});
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      notificationService.error('Name required', 'Full name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    const result = await updateProfile({
      fullName,
      roleTitle,
      organization,
      timezone,
      avatarUrl,
    });
    setSavingProfile(false);
    if (result.ok) {
      notificationService.success(
        'Profile saved',
        'Changes stored in local development profile.',
      );
    } else {
      notificationService.error('Save failed', result.error);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validateResetPasswordForm(newPassword, confirmPassword);
    if (!currentPassword) {
      errs.currentPassword = 'Enter your current password.';
    }
    setPasswordErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingPassword(true);
    const result = await userService.changePassword(currentPassword, newPassword);
    setSavingPassword(false);
    if (result.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notificationService.success(
        'Password flow verified',
        'Live password updates require Supabase Auth to be configured.',
      );
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Header identity card */}
      <section className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-6 sm:flex-row sm:items-center">
        <Avatar name={fullName || user?.fullName || 'User'} src={avatarUrl} size="xl" />
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-display text-xl font-bold text-text-primary">
            {fullName || user?.fullName}
          </h2>
          <p className="text-sm text-text-secondary">
            {roleTitle || 'Team Member'} · {organization}
          </p>
          <p className="text-xs text-text-muted">
            {user?.email} · Member since {formatRelativeDate(user?.createdAt ?? new Date().toISOString())}
          </p>
        </div>
      </section>

      {/* Profile info form */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <div className="mb-6 flex items-center gap-2 border-b border-border pb-4">
          <User className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-text-primary">
            Profile information
          </h3>
        </div>

        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
              <Camera className="h-4 w-4 text-text-muted" aria-hidden="true" />
              Avatar preset
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {AVATAR_PRESETS.map((preset) => {
                const selected = avatarUrl === preset.url;
                return (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setAvatarUrl(preset.url)}
                    aria-label={`Select ${preset.label}`}
                    className={`relative rounded-full p-0.5 transition-all ${
                      selected ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface' : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <Avatar name={preset.label} src={preset.url} size="md" />
                    {selected && (
                      <span className="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <InputField
              label="Email address"
              value={user?.email ?? ''}
              disabled
              leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
              hint="Email changes require verification via Supabase Auth."
            />
            <InputField
              label="Role title"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
            />
            <InputField
              label="Organization"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
            />
          </div>

          <SelectField
            label="Timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            options={[
              { value: 'UTC+05:30 · Asia/Kolkata', label: 'UTC+05:30 · Asia/Kolkata' },
              { value: 'UTC+00:00 · Europe/London', label: 'UTC+00:00 · Europe/London' },
              { value: 'UTC+01:00 · Europe/Berlin', label: 'UTC+01:00 · Europe/Berlin' },
              { value: 'UTC-05:00 · America/New_York', label: 'UTC-05:00 · America/New_York' },
              { value: 'UTC-08:00 · America/Los_Angeles', label: 'UTC-08:00 · America/Los_Angeles' },
            ]}
          />

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={savingProfile}>
              Save changes
            </Button>
          </div>
        </form>
      </section>

      {/* Password management */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <div className="mb-6 flex items-center gap-2 border-b border-border pb-4">
          <Lock className="h-4.5 w-4.5 text-primary" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-text-primary">
            Password management
          </h3>
        </div>
        <form onSubmit={(e) => void handlePasswordSubmit(e)} noValidate className="space-y-4">
          <InputField
            label="Current password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            error={passwordErrors.currentPassword}
            allowPasswordToggle
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="New password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={passwordErrors.password}
              allowPasswordToggle
            />
            <InputField
              label="Confirm new password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={passwordErrors.confirmPassword}
              allowPasswordToggle
            />
          </div>
          <div className="flex justify-end pt-2">
            <Button type="submit" variant="secondary" loading={savingPassword}>
              Update password
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
