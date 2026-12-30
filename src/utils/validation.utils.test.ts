import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getPasswordStrength,
  isValidEmail,
  validateCreateMeetingForm,
  validateLoginForm,
  validateRegistrationForm,
} from './validation.utils';

test('isValidEmail validates common email patterns', () => {
  assert.equal(isValidEmail('arjun@norushforge.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidEmail('a@b'), false);
});

test('getPasswordStrength scores complexity tiers accurately', () => {
  assert.equal(getPasswordStrength('abc').label, 'Weak');
  assert.equal(getPasswordStrength('abcdefgh').label, 'Weak');
  assert.equal(getPasswordStrength('Abcdefgh').label, 'Fair');
  assert.equal(getPasswordStrength('Abcdefg1').label, 'Good');
  assert.equal(getPasswordStrength('Abcdefg1!').label, 'Strong');
});

test('validateLoginForm catches empty and malformed credentials', () => {
  const empty = validateLoginForm('', '');
  assert.ok(empty.email);
  assert.ok(empty.password);

  const valid = validateLoginForm('arjun@norushforge.com', 'secret123');
  assert.equal(Object.keys(valid).length, 0);
});

test('validateRegistrationForm checks matching passwords and minimum length', () => {
  const mismatch = validateRegistrationForm('Arjun', 'arjun@norushforge.com', 'Strong#123', 'Other#123');
  assert.equal(mismatch.confirmPassword, 'Passwords do not match.');

  const ok = validateRegistrationForm('Arjun', 'arjun@norushforge.com', 'Strong#123', 'Strong#123');
  assert.equal(Object.keys(ok).length, 0);
});

test('validateCreateMeetingForm enforces date and time for scheduled meetings', () => {
  const scheduledMissing = validateCreateMeetingForm({
    title: 'Client Sync',
    type: 'scheduled',
    settings: {
      waitingRoomEnabled: true,
      defaultMicMuted: false,
      defaultCameraOff: false,
      allowScreenShare: true,
      allowChat: true,
      accessLevel: 'invite-only',
    },
  });
  assert.ok(scheduledMissing.scheduledDate);
  assert.ok(scheduledMissing.scheduledTime);

  const instantValid = validateCreateMeetingForm({
    title: 'Quick Review',
    type: 'instant',
    settings: {
      waitingRoomEnabled: false,
      defaultMicMuted: false,
      defaultCameraOff: false,
      allowScreenShare: true,
      allowChat: true,
      accessLevel: 'organization',
    },
  });
  assert.equal(Object.keys(instantValid).length, 0);
});
