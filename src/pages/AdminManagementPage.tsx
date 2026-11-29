import { useEffect, useState, useCallback } from 'react';
import { AppShell } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function AdminManagementPage() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<'verifications' | 'users' | 'reports' | 'categories'>('verifications');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/overview');
    if (res.ok) setData(await res.json());
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  async function decideVerification(id: number, status: 'approved' | 'rejected') {
    await apiFetch(`/api/admin/verifications/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, admin_notes: status === 'approved' ? 'Credentials confirmed' : 'Insufficient evidence' }),
    });
    load();
  }

  async function toggleUserStatus(id: number, current: string) {
    const next = current === 'active' ? 'suspended' : 'active';
    await apiFetch(`/api/admin/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: next }),
    });
    load();
  }

  async function resolveReport(id: number, flagResource: boolean, status: 'resolved' | 'dismissed') {
    await apiFetch(`/api/admin/reports/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status,
        flag_resource: flagResource,
        admin_resolution: flagResource ? 'Content flagged & removed from public view' : 'Reviewed by admin',
      }),
    });
    load();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    await apiFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: catName, description: catDesc }),
    });
    setCatName('');
    setCatDesc('');
    load();
  }

  return (
    <AppShell breadcrumb="Administration / Management Console">
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Admin Management Console</h1>
            <p className="mt-1 text-sm text-slate-600">
              Verify scholar credentials, manage user status, moderate reported content, and govern taxonomy.
            </p>
          </div>
          <div className="flex flex-wrap rounded-lg bg-slate-100 p-1">
            {(['verifications', 'users', 'reports', 'categories'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                  tab === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {tab === 'verifications' && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">Scholar Verification Requests</h2>
            {(data?.verifications || []).length === 0 ? (
              <p className="text-sm text-slate-500">No verification submissions yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.verifications.map((v: any) => (
                  <div key={v.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {v.scholar_name} <span className="font-normal text-slate-500">· {v.scholar_institution}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700">{v.credential_summary}</p>
                      <div className="mt-1 text-xs text-slate-500 font-mono">
                        ORCID: {v.orcid_id || 'N/A'} · Status: {v.status}
                      </div>
                    </div>
                    {v.status === 'pending' && (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => decideVerification(v.id, 'approved')}
                          className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                        >
                          Approve & Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => decideVerification(v.id, 'rejected')}
                          className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs text-slate-700 cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'users' && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 overflow-x-auto">
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">Registered Users</h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Name</th>
                  <th className="py-2 pr-4 font-medium">Email</th>
                  <th className="py-2 pr-4 font-medium">Role</th>
                  <th className="py-2 pr-4 font-medium">Verification</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.users || []).map((u: any) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{u.full_name}</td>
                    <td className="py-3 pr-4 text-slate-600">{u.email}</td>
                    <td className="py-3 pr-4 capitalize">{u.role}</td>
                    <td className="py-3 pr-4 capitalize text-slate-600">{u.verification_status || '—'}</td>
                    <td className="py-3 pr-4 capitalize">{u.status}</td>
                    <td className="py-3">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u.id, u.status)}
                          className="text-indigo-800 hover:underline cursor-pointer"
                        >
                          {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {tab === 'reports' && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">Reported Content & Accounts</h2>
            {(data?.reports || []).length === 0 ? (
              <p className="text-sm text-slate-500">No reports filed.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.reports.map((r: any) => (
                  <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {r.target_type} #{r.target_id} — {r.reason}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Reported by {r.reporter_name} · {r.details} · Status: {r.status}
                      </p>
                    </div>
                    {r.status === 'pending' && (
                      <div className="flex gap-2 shrink-0">
                        {r.target_type === 'resource' && (
                          <button
                            type="button"
                            onClick={() => resolveReport(r.id, true, 'resolved')}
                            className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            Remove Resource
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => resolveReport(r.id, false, 'dismissed')}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'categories' && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-slate-900">Resource Categories</h2>
            <form onSubmit={addCategory} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="New category name"
                className="sm:col-span-4 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Category description"
                className="sm:col-span-6 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-2 rounded-lg bg-indigo-900 px-3 py-2 text-xs font-medium text-white cursor-pointer"
              >
                Add Category
              </button>
            </form>
            <div className="divide-y divide-slate-100">
              {(data?.categories || []).map((c: any) => (
                <div key={c.id} className="py-2.5 text-xs">
                  <span className="font-semibold text-slate-900">{c.name}</span>
                  <span className="text-slate-500 ml-2">— {c.description}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
