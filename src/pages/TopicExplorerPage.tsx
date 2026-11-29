import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Compass } from 'lucide-react';
import { AppShell, PublicHeader } from '../components/Layout';
import { ScholarCard } from '../components/ScholarCard';
import { useAuth } from '../context/AuthContext';

export default function TopicExplorerPage() {
  const { user, apiFetch } = useAuth();
  const [query, setQuery] = useState('Machine Learning in Healthcare');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const explore = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/topics/explore?q=${encodeURIComponent(q)}`);
      if (res.ok) setResult(await res.json());
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    explore('Machine Learning in Healthcare');
  }, [explore]);

  const content = (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 text-indigo-800 text-xs font-medium">
          <Compass className="h-4 w-4" />
          <span>Discovery Engine</span>
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">Research Topic Explorer</h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter any research topic to map related academic domains, open resources, active scholars, and collaboration
          calls.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            explore(query);
          }}
          className="mt-4 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter a research topic..."
              className="w-full rounded-lg border border-slate-200 pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-indigo-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 cursor-pointer"
          >
            Explore Topic
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-3 text-xs">
          {['Machine Learning in Healthcare', 'Distributed Systems', 'Bioinformatics', 'Climate Informatics'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setQuery(t);
                explore(t);
              }}
              className="text-indigo-800 hover:underline cursor-pointer"
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Mapping topic landscape...
        </div>
      ) : (
        result && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="text-sm font-semibold text-slate-900">Related Research Domains</h2>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                  {(result.related_domains || []).join(' · ') || 'No mapped domains yet.'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="text-sm font-semibold text-slate-900">Similar & Adjacent Research Topics</h2>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  {(result.similar_topics || []).map((topicName: string) => (
                    <button
                      key={topicName}
                      type="button"
                      onClick={() => {
                        setQuery(topicName);
                        explore(topicName);
                      }}
                      className="text-indigo-800 hover:underline cursor-pointer"
                    >
                      {topicName}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <section>
              <h2 className="font-display text-lg font-semibold text-slate-900 mb-3">
                Researchers Working in This Field ({result.scholars?.length || 0})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {(result.scholars || []).map((s: any) => (
                  <ScholarCard key={s.id} scholar={s} />
                ))}
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-base font-semibold text-slate-900">Relevant Resources</h2>
                  <Link to="/resources" className="text-xs font-medium text-indigo-800 hover:underline">
                    Library →
                  </Link>
                </div>
                {(result.resources || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No resources matched this topic.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {result.resources.map((r: any) => (
                      <div key={r.id} className="py-3">
                        <div className="text-sm font-medium text-slate-900">{r.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {r.category} · {r.author_name} · {r.downloads_count} downloads
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-base font-semibold text-slate-900">Collaboration Opportunities</h2>
                  <Link to="/workspace" className="text-xs font-medium text-indigo-800 hover:underline">
                    Workspace →
                  </Link>
                </div>
                {(result.opportunities || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No open collaboration posts for this topic yet.</p>
                ) : (
                  <div className="space-y-3">
                    {result.opportunities.map((o: any) => (
                      <div key={o.id} className="rounded-lg border border-slate-200 p-3.5">
                        <div className="text-sm font-semibold text-slate-900">{o.title}</div>
                        <div className="text-xs text-slate-500 mt-1">
                          {o.author_name} · {o.author_institution}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )
      )}
    </div>
  );

  if (user) {
    return <AppShell breadcrumb="Discovery / Topic Explorer">{content}</AppShell>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl px-6 py-8 flex-1">{content}</main>
    </div>
  );
}
