import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { AppShell } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function AdminDashboard() {
  const { apiFetch } = useAuth();
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/admin/overview')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setOverview(d))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  const stats = overview?.stats || {};

  return (
    <AppShell
      breadcrumb="Dashboard / Administration"
      action={
        <Link
          to="/admin"
          className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 whitespace-nowrap shrink-0"
        >
          Open Management Console
        </Link>
      }
    >
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading platform metrics...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h1 className="font-display text-2xl font-bold text-slate-900">Platform Governance Overview</h1>
            <p className="mt-1 text-sm text-slate-600">
              Monitor scholar credential verifications, resource engagement, and moderation queues.
            </p>

            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-5 border-t border-slate-100 pt-5">
              <div>
                <div className="text-xs text-slate-500">Total Users</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {stats.total_users ?? 0}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Verified / Total Scholars</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {stats.verified_scholars ?? 0} / {stats.total_scholars ?? 0}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Resources & Downloads</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {stats.total_resources ?? 0} ({stats.total_downloads ?? 0})
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Pending Verifications & Reports</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700">
                  {(stats.pending_verifications ?? 0) + (stats.pending_reports ?? 0)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Resource Engagement by Academic Category
              </h2>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview?.category_breakdown || []}>
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="downloads" fill="#312E81" name="Downloads" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900">Pending Governance Actions</h2>
              <div className="rounded-lg border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Scholar Verification Queue</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {stats.pending_verifications ?? 0} pending
                </div>
                <Link to="/admin" className="mt-2 inline-block text-xs font-medium text-indigo-800 hover:underline">
                  Review credentials →
                </Link>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Content & Copyright Reports</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {stats.pending_reports ?? 0} open
                </div>
                <Link to="/admin" className="mt-2 inline-block text-xs font-medium text-indigo-800 hover:underline">
                  Moderate reports →
                </Link>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Active Research Projects</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {stats.active_projects ?? 0} projects
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
