import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PublicHeader } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'standard' | 'admin'>('standard');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminName, setAdminName] = useState('Platform Administrator');
  const [adminEmail, setAdminEmail] = useState('admin@scholarshare.edu');
  const [adminStatus, setAdminStatus] = useState<{ env_configured: boolean; is_claimed: boolean } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/auth/admin-status')
      .then((r) => r.json())
      .then((d) => setAdminStatus(d))
      .catch(() => {});
  }, []);

  function routeByRole(role: string) {
    if (role === 'admin') navigate('/dashboard/admin');
    else if (role === 'scholar') navigate('/dashboard/scholar');
    else navigate('/dashboard/student');
  }

  async function handleStandardLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Sign in failed.');
        return;
      }
      loginWithToken(data.token, data.user);
      routeByRole(data.user.role);
    } catch {
      setError('Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminAction(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const needsClaim = adminStatus && !adminStatus.env_configured && !adminStatus.is_claimed;
      const endpoint = needsClaim ? '/api/auth/admin-claim' : '/api/auth/admin-login';
      const payload = needsClaim
        ? { password: adminPassword, full_name: adminName, email: adminEmail }
        : { password: adminPassword };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Administrator authentication failed.');
        return;
      }
      loginWithToken(data.token, data.user);
      navigate('/dashboard/admin');
    } catch {
      setError('Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setMode('standard');
    setEmail(demoEmail);
    setPassword('ScholarDemo2026!');
    setError('');
  }

  const needsFirstRunClaim = adminStatus && !adminStatus.env_configured && !adminStatus.is_claimed;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to ScholarShare</h1>
          <p className="mt-1 text-sm text-slate-600">
            Access your research workspace, mentors, and shared library.
          </p>

          <div className="mt-6 flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('standard');
                setError('');
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'standard' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Student & Scholar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setError('');
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'admin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Administrator
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          {mode === 'standard' ? (
            <>
              <form onSubmit={handleStandardLogin} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Academic Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@university.edu"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-indigo-900 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 cursor-pointer"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </form>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-medium text-slate-500">Demo Accounts (Development Preview)</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemo('arjun.mehta@stanford-demo.edu')}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="font-semibold text-slate-900">Student Demo</div>
                    <div className="text-slate-500 truncate">Arjun Mehta</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('elena.rostova@medai-demo.edu')}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="font-semibold text-slate-900">Scholar Demo</div>
                    <div className="text-slate-500 truncate">Dr. Elena Rostova</div>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleAdminAction} className="mt-5 space-y-4">
              {needsFirstRunClaim ? (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 text-xs text-indigo-900">
                  First-run setup: Set an administrator password to claim platform governance access.
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                  Enter the administrator passcode to access moderation and verification controls.
                </div>
              )}

              {needsFirstRunClaim && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Admin Name</label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Admin Email</label>
                    <input
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {needsFirstRunClaim ? 'Choose Admin Password (min 8 chars)' : 'Administrator Passcode'}
                </label>
                <input
                  type="password"
                  required
                  minLength={needsFirstRunClaim ? 8 : 1}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                {loading
                  ? 'Verifying...'
                  : needsFirstRunClaim
                  ? 'Claim Admin Access'
                  : 'Sign In as Administrator'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-slate-600">
            New to ScholarShare?{' '}
            <Link to="/register" className="font-medium text-indigo-800 hover:underline">
              Create an academic account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
