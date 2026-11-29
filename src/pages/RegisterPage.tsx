import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PublicHeader } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [department, setDepartment] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'scholar'>('student');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          institution,
          department,
          password,
          role,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed.');
        return;
      }
      loginWithToken(data.token, data.user);
      navigate('/role-selection');
    } catch {
      setError('Network error during registration.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Create your ScholarShare account</h1>
          <p className="mt-1 text-sm text-slate-600">
            Join as a student researcher or experienced scholar to collaborate and publish.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('student')}
                className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                  role === 'student'
                    ? 'border-indigo-700 bg-indigo-50/70 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <div className="text-xs font-semibold">Student / Beginner</div>
                <div className="mt-0.5 text-[11px] text-slate-500">Find mentors & collaborate</div>
              </button>
              <button
                type="button"
                onClick={() => setRole('scholar')}
                className={`rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                  role === 'scholar'
                    ? 'border-indigo-700 bg-indigo-50/70 text-indigo-950'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <div className="text-xs font-semibold">Scholar / Faculty</div>
                <div className="mt-0.5 text-[11px] text-slate-500">Mentor & publish research</div>
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dr. / Ms. / Mr. Full Name"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Academic or Institutional Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="researcher@university.edu"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Institution / Organization</label>
                <input
                  type="text"
                  required
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="University or Lab"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Department</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Password (min 6 characters)</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-indigo-900 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Creating account...' : 'Continue to Role Profile Setup'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-medium text-indigo-800 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
