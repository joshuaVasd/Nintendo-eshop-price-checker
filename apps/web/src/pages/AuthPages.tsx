import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Gamepad2, Lock, Mail, User } from 'lucide-react';
import { useAuthMutations } from '../hooks/useTrackerQueries';

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuthMutations();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || password.length < 8) {
      setErrorMsg('Enter a valid email and a password of at least 8 characters.');
      return;
    }
    setErrorMsg(null);
    login.mutate(
      { email, password },
      {
        onSuccess: () => navigate('/settings'),
        onError: () => setErrorMsg('Sign in failed. Please check your credentials.'),
      },
    );
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#262b38] dark:bg-[#151821]">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e60012] text-white">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Sign In</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Access your wishlist, regional price alerts, and email preferences.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#ff4757] dark:focus:bg-[#232836]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#ff4757] dark:focus:bg-[#232836]"
              />
            </div>
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={login.isPending}
            className="h-10 w-full rounded-lg bg-[#e60012] text-sm font-bold text-white transition hover:bg-[#c4000f] disabled:opacity-50"
          >
            {login.isPending ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Protected by Better Auth HttpOnly server sessions.
        </p>

        <p className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-600 dark:border-[#262b38] dark:text-slate-400">
          Need an account?{' '}
          <Link to="/register" className="font-bold text-[#e60012] hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuthMutations();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim().length < 2) {
      setErrorMsg('Username must be at least 2 characters.');
      return;
    }
    if (!email.includes('@') || password.length < 8) {
      setErrorMsg('Provide a valid email and a password with at least 8 characters.');
      return;
    }
    setErrorMsg(null);
    register.mutate(
      { username, email, password },
      {
        onSuccess: () => navigate('/settings'),
        onError: () => setErrorMsg('Registration failed. Please try again.'),
      },
    );
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#262b38] dark:bg-[#151821]">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e60012] text-white">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Create Account
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track US &amp; Philippine Switch deals and get automatic price drop alerts.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-username" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-username"
                type="text"
                required
                minLength={2}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="switchhunter"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#ff4757] dark:focus:bg-[#232836]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#ff4757] dark:focus:bg-[#232836]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Password (min. 8 characters)
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#e60012] focus:bg-white focus:outline-none dark:border-[#2c3344] dark:bg-[#1b1f2b] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-[#ff4757] dark:focus:bg-[#232836]"
              />
            </div>
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={register.isPending}
            className="h-10 w-full rounded-lg bg-[#e60012] text-sm font-bold text-white transition hover:bg-[#c4000f] disabled:opacity-50"
          >
            {register.isPending ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-600 dark:border-[#262b38] dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-[#e60012] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
