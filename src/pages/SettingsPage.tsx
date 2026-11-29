import { useEffect, useState, useCallback } from 'react';
import { AppShell } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { user, apiFetch } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [blocked, setBlocked] = useState<any[]>([]);

  const loadBlocked = useCallback(async () => {
    const res = await apiFetch('/api/connections');
    if (res.ok) {
      const d = await res.json();
      setBlocked(d.blocked || []);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadBlocked();
  }, [loadBlocked]);

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    const res = await apiFetch('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    });
    const d = await res.json();
    if (!res.ok) {
      setPwErr(d.error || 'Failed to update password.');
    } else {
      setPwMsg('Password updated.');
      setCurrentPassword('');
      setNewPassword('');
    }
  }

  async function unblock(id: number) {
    await apiFetch(`/api/users/${id}/block`, { method: 'DELETE' });
    loadBlocked();
  }

  return (
    <AppShell breadcrumb="Account / Settings">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h1 className="font-display text-2xl font-bold text-slate-900">Account & Privacy Settings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as <strong>{user?.email}</strong> ({user?.role})
          </p>
        </div>

        <form onSubmit={handlePasswordChange} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Security & Password</h2>
          {pwErr && <div className="text-xs text-rose-700">{pwErr}</div>}
          {pwMsg && <div className="text-xs text-emerald-700">{pwMsg}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">New Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white cursor-pointer"
          >
            Update Password
          </button>
        </form>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Blocked Accounts</h2>
          {blocked.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">You have not blocked any accounts.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {blocked.map((b) => (
                <div key={b.blocked_id} className="py-2.5 flex items-center justify-between text-xs">
                  <span>
                    <strong>{b.full_name}</strong> · {b.institution}
                  </span>
                  <button
                    type="button"
                    onClick={() => unblock(b.blocked_id)}
                    className="text-indigo-800 hover:underline cursor-pointer"
                  >
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
