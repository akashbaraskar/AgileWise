import { useState } from 'react';
import AlertBanner from '../components/AlertBanner';
import { useAuth } from '../hooks/useAuth';
import * as authService from '../services/authService';

export default function ProfilePage() {
  const { user, setUser } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState(null);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileNotice(null);
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({
        name: name.trim(),
        avatarUrl: avatarUrl.trim(),
      });
      setUser(updated);
      setProfileNotice({ variant: 'success', message: 'Profile updated successfully.' });
    } catch (err) {
      setProfileNotice({
        variant: 'error',
        message: err.message,
        details: err.details || [],
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPasswordNotice(null);

    if (newPassword !== confirmPassword) {
      setPasswordNotice({ variant: 'error', message: 'New passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice({ variant: 'success', message: 'Password updated successfully.' });
    } catch (err) {
      setPasswordNotice({
        variant: 'error',
        message: err.message,
        details: err.details || [],
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#F2F5F7]">
          Profile &amp; Account Security
        </h1>
        <p className="mt-1 text-sm text-[#8796A0]">
          Manage your AgileWise display identity and credentials.
        </p>
      </div>

      <section className="tw-card p-6">
        <h2 className="text-base font-semibold text-[#F2F5F7]">Profile Details</h2>
        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          {profileNotice ? (
            <AlertBanner
              variant={profileNotice.variant}
              message={profileNotice.message}
              details={profileNotice.details}
              onDismiss={() => setProfileNotice(null)}
            />
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className="block text-sm font-medium text-[#B7C3CA]">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="profile-email" className="block text-sm font-medium text-[#B7C3CA]">
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={user?.email || ''}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-avatar" className="block text-sm font-medium text-[#B7C3CA]">
              Avatar URL <span className="text-xs font-normal text-[#66757F]">(optional)</span>
            </label>
            <input
              id="profile-avatar"
              type="text"
              maxLength={500}
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://example.com/avatar.png"
              className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="tw-btn-primary px-4 py-2 text-sm disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      <section className="tw-card p-6">
        <h2 className="text-base font-semibold text-[#F2F5F7]">Change Password</h2>
        <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
          {passwordNotice ? (
            <AlertBanner
              variant={passwordNotice.variant}
              message={passwordNotice.message}
              details={passwordNotice.details}
              onDismiss={() => setPasswordNotice(null)}
            />
          ) : null}

          <div>
            <label htmlFor="cur-pwd" className="block text-sm font-medium text-[#B7C3CA]">
              Current Password
            </label>
            <input
              id="cur-pwd"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-pwd" className="block text-sm font-medium text-[#B7C3CA]">
                New Password <span className="text-xs font-normal text-[#66757F]">(min 8 chars)</span>
              </label>
              <input
                id="new-pwd"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="confirm-new-pwd" className="block text-sm font-medium text-[#B7C3CA]">
                Confirm New Password
              </label>
              <input
                id="confirm-new-pwd"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="tw-input mt-1 w-full px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPassword}
              className="tw-btn-secondary px-4 py-2 text-sm disabled:opacity-60"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
