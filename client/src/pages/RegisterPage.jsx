import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import { useAuth } from '../hooks/useAuth';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError({ message: 'Passwords do not match', details: [] });
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError({ message: err.message, details: err.details || [] });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-[#F2F5F7]">Create your account</h2>
        <p className="mt-1 text-sm text-[#8796A0]">
          Join AgileWise to start managing requirements and projects.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <AlertBanner variant="error" message={error.message} details={error.details} />
        ) : null}

        <div>
          <label htmlFor="reg-name" className="block text-sm font-medium text-[#B7C3CA]">
            Full Name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="tw-input mt-1 w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-[#B7C3CA]">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@company.com"
            className="tw-input mt-1 w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-sm font-medium text-[#B7C3CA]">
            Password <span className="text-xs font-normal text-[#66757F]">(min 8 characters)</span>
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a strong password"
            className="tw-input mt-1 w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#B7C3CA]">
            Confirm Password
          </label>
          <input
            id="reg-confirm"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            className="tw-input mt-1 w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="tw-btn-primary w-full px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[#8796A0]">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#F7966F] hover:text-[#EE703F]">
          Sign in
        </Link>
      </p>
    </div>
  );
}
