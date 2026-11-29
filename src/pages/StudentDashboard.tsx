import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, FolderKanban, Users, Bell } from 'lucide-react';
import { AppShell } from '../components/Layout';
import { ScholarCard } from '../components/ScholarCard';
import { useAuth } from '../context/AuthContext';
import type { MatchedScholar, ResearchProject } from '../types';

export default function StudentDashboard() {
  const { user, notifications, apiFetch } = useAuth();
  const [recs, setRecs] = useState<{ scholars: MatchedScholar[]; resources: any[]; opportunities: any[]; topics: string[] } | null>(null);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [mentorships, setMentorships] = useState<any[]>([]);
  const [connections, setConnections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [rRes, pRes, mRes, cRes] = await Promise.all([
          apiFetch('/api/recommendations'),
          apiFetch('/api/projects'),
          apiFetch('/api/mentorships'),
          apiFetch('/api/connections'),
        ]);
        if (rRes.ok) setRecs(await rRes.json());
        if (pRes.ok) setProjects((await pRes.json()).projects || []);
        if (mRes.ok) setMentorships((await mRes.json()).requests || []);
        if (cRes.ok) setConnections((await cRes.json()).connections || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [apiFetch]);

  const acceptedConnections = connections.filter((c) => c.status === 'accepted');

  return (
    <AppShell
      breadcrumb="Dashboard / Student Researcher"
      action={
        <Link
          to="/find-scholars"
          className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 whitespace-nowrap shrink-0"
        >
          Find Research Mentor
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Welcome back, {user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {user?.student_profile?.current_research_topic
              ? `Active research focus: ${user.student_profile.current_research_topic}`
              : 'Set your current research topic in your profile to refine scholar and resource recommendations.'}
          </p>

          <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-100 pt-5">
            <div>
              <div className="text-xs text-slate-500">Active Projects</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {projects.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Connections</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {acceptedConnections.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Mentorship Requests</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {mentorships.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Unread Alerts</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {notifications.filter((n) => !n.is_read).length}
              </div>
            </div>
          </div>
        </div>

        {/* Recommended Scholars */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">Recommended Research Mentors</h2>
            <Link to="/find-scholars" className="text-xs font-medium text-indigo-800 hover:underline inline-flex items-center gap-1">
              Explore all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(recs?.scholars || []).slice(0, 2).map((s) => (
                <ScholarCard key={s.id} scholar={s} />
              ))}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recommended Resources */}
          <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-indigo-800" />
                <h2 className="font-display text-base font-semibold text-slate-900">Recommended Resources</h2>
              </div>
              <Link to="/resources" className="text-xs font-medium text-indigo-800 hover:underline">
                Resource Library
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {(recs?.resources || []).map((res) => (
                <div key={res.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <Link to="/resources" className="text-sm font-medium text-slate-900 hover:text-indigo-800 line-clamp-1">
                      {res.title}
                    </Link>
                    <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {res.category} · {res.author_name} · {res.downloads_count} downloads
                    </div>
                  </div>
                  <Link
                    to="/resources"
                    className="text-xs font-medium text-indigo-800 hover:underline shrink-0"
                  >
                    Open
                  </Link>
                </div>
              ))}
            </div>
          </section>

          {/* Active Projects & Recent Notifications */}
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-indigo-800" />
                  <h2 className="font-display text-base font-semibold text-slate-900">Research Projects</h2>
                </div>
                <Link to="/workspace" className="text-xs font-medium text-indigo-800 hover:underline">
                  Workspace
                </Link>
              </div>
              {projects.length === 0 ? (
                <p className="text-xs text-slate-500">No active research projects yet.</p>
              ) : (
                <div className="space-y-3">
                  {projects.slice(0, 3).map((p) => (
                    <Link
                      key={p.id}
                      to={`/workspace/${p.id}`}
                      className="block rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
                    >
                      <div className="text-xs font-semibold text-slate-900 line-clamp-1">{p.title}</div>
                      <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                        {p.status} · Step {p.roadmap_step}/10
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-indigo-800" />
                  <h2 className="font-display text-base font-semibold text-slate-900">Notifications</h2>
                </div>
                <Link to="/notifications" className="text-xs font-medium text-indigo-800 hover:underline">
                  View all
                </Link>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500">All caught up.</p>
              ) : (
                <div className="space-y-2.5">
                  {notifications.slice(0, 3).map((n) => (
                    <div key={n.id} className="text-xs border-b border-slate-100 pb-2 last:border-0">
                      <div className="font-medium text-slate-900">{n.title}</div>
                      <div className="text-slate-600 line-clamp-2">{n.body}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Mentorship Tracker */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 mb-3">
            <Users className="h-4 w-4 text-indigo-800" />
            <h2 className="font-display text-base font-semibold text-slate-900">Mentorship Activity</h2>
          </div>
          {mentorships.length === 0 ? (
            <p className="text-xs text-slate-500">
              No mentorship requests sent yet. Visit Find Your Research Mentor to request guidance.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Scholar</th>
                    <th className="py-2 pr-4 font-medium">Topic</th>
                    <th className="py-2 pr-4 font-medium">Preferred Slot</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mentorships.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{m.scholar_name}</td>
                      <td className="py-2.5 pr-4 text-slate-700">{m.topic}</td>
                      <td className="py-2.5 pr-4 font-mono text-slate-600">{m.preferred_slot || 'Flexible'}</td>
                      <td className="py-2.5 capitalize font-medium text-indigo-800">{m.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
