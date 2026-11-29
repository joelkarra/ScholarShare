import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Clock, Check, X } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { AppShell } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function ScholarDashboard() {
  const { user, apiFetch } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/dashboard/scholar');
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function respondConnection(id: number, status: 'accepted' | 'rejected') {
    await apiFetch(`/api/connections/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    loadDashboard();
  }

  async function respondMentorship(id: number, status: 'accepted' | 'rejected') {
    await apiFetch(`/api/mentorships/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    loadDashboard();
  }

  const citationChartData = (data?.publications || []).map((p: any) => ({
    name: p.title.slice(0, 22) + (p.title.length > 22 ? '...' : ''),
    citations: p.citation_count,
  }));

  return (
    <AppShell
      breadcrumb="Dashboard / Scholar Portal"
      action={
        <Link
          to="/profile"
          className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 whitespace-nowrap shrink-0"
        >
          Manage Academic CV
        </Link>
      }
    >
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading scholar dashboard...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header KPI & Profile Completion */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="font-display text-2xl font-bold text-slate-900">{user?.full_name}</h1>
                  {data?.verification_status === 'verified' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <ShieldCheck className="h-4 w-4" />
                      Verified Scholar
                    </span>
                  ) : (
                    <Link
                      to="/profile"
                      className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {data?.verification_status === 'pending'
                        ? 'Verification Pending'
                        : 'Submit Verification Request →'}
                    </Link>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-600">{user?.institution}</p>
              </div>

              <div className="w-full sm:w-56">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Profile Completion</span>
                  <span className="font-mono font-semibold tabular-nums">{data?.profile_completion || 0}%</span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-indigo-900 transition-all"
                    style={{ width: `${data?.profile_completion || 0}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-100 pt-5">
              <div>
                <div className="text-xs text-slate-500">Published Papers</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {data?.publications_count || 0}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Total Citations</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {data?.total_citations || 0}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Shared Resources</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {data?.shared_resources?.length || 0}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Active Collaborations</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                  {data?.projects?.length || 0}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Mentorship Requests */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900">Mentorship Requests</h2>
              <div className="mt-4 space-y-3">
                {(data?.mentorship_requests || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No mentorship requests at the moment.</p>
                ) : (
                  data.mentorship_requests.map((mr: any) => (
                    <div key={mr.id} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{mr.student_name}</div>
                          <div className="text-xs text-slate-500">{mr.student_institution}</div>
                        </div>
                        <span className="text-xs font-medium capitalize text-indigo-800">{mr.status}</span>
                      </div>
                      <p className="mt-2 text-xs font-medium text-slate-800">Topic: {mr.topic}</p>
                      <p className="mt-1 text-xs text-slate-600">{mr.message}</p>
                      {mr.preferred_slot && (
                        <p className="mt-1 text-[11px] font-mono text-slate-500">Slot: {mr.preferred_slot}</p>
                      )}
                      {mr.status === 'pending' && (
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => respondMentorship(mr.id, 'accepted')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" /> Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => respondMentorship(mr.id, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" /> Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Publication Citation Statistics */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900">Published Paper Citation Impact</h2>
              <p className="mt-1 text-xs text-slate-500">Citation breakdown across your recorded publications.</p>
              <div className="mt-4 h-60 w-full">
                {citationChartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-500">
                    Add publications in your profile to view citation analytics.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={citationChartData}>
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="citations" fill="#312E81" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pending Connection Requests */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-base font-semibold text-slate-900">Pending Connection Requests</h2>
                <Link to="/connections" className="text-xs font-medium text-indigo-800 hover:underline">
                  All connections
                </Link>
              </div>
              {(data?.pending_connections || []).length === 0 ? (
                <p className="text-xs text-slate-500">No pending connection requests.</p>
              ) : (
                <div className="space-y-3">
                  {data.pending_connections.map((c: any) => (
                    <div key={c.id} className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-3">
                      <div>
                        <div className="text-sm font-medium text-slate-900">{c.requester_name}</div>
                        <div className="text-xs text-slate-500">{c.requester_institution}</div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => respondConnection(c.id, 'accepted')}
                          className="rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => respondConnection(c.id, 'rejected')}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Upcoming Project Deadlines */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-base font-semibold text-slate-900">Research Collaborations & Deadlines</h2>
                <Link to="/workspace" className="text-xs font-medium text-indigo-800 hover:underline">
                  Workspace
                </Link>
              </div>
              {(data?.projects || []).length === 0 ? (
                <p className="text-xs text-slate-500">No active collaborative projects.</p>
              ) : (
                <div className="space-y-3">
                  {data.projects.map((p: any) => (
                    <Link
                      key={p.id}
                      to={`/workspace/${p.id}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">{p.title}</div>
                        <div className="text-xs text-slate-500">{p.status} · {p.role_in_project}</div>
                      </div>
                      <span className="font-mono text-xs text-slate-600 shrink-0 ml-3">
                        {p.deadline || 'No deadline'}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
