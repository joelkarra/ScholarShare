import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { AppShell, PublicHeader } from '../components/Layout';
import { ScholarCard } from '../components/ScholarCard';
import { useAuth } from '../context/AuthContext';
import type { MatchedScholar } from '../types';

const SUGGESTED_TOPICS = [
  'Machine Learning in Healthcare',
  'Distributed Systems',
  'Bioinformatics',
  'Medical Image Processing',
  'Applied Cryptography',
];

export default function FindScholarsPage() {
  const { user, apiFetch } = useAuth();
  const [topic, setTopic] = useState('');
  const [domain, setDomain] = useState('All');
  const [methodology, setMethodology] = useState('');
  const [minExperience, setMinExperience] = useState(0);
  const [minPublications, setMinPublications] = useState(0);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [scholars, setScholars] = useState<MatchedScholar[]>([]);
  const [connectionsMap, setConnectionsMap] = useState<Record<number, string>>({});
  const [connectingId, setConnectingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const fetchScholars = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (topic.trim()) params.set('topic', topic.trim());
      if (domain !== 'All') params.set('domain', domain);
      if (methodology.trim()) params.set('methodology', methodology.trim());
      if (minExperience > 0) params.set('minExperience', String(minExperience));
      if (minPublications > 0) params.set('minPublications', String(minPublications));
      if (onlyAvailable) params.set('onlyAvailable', 'true');
      if (onlyVerified) params.set('onlyVerified', 'true');
      params.set('sortBy', sortBy);

      const res = await apiFetch(`/api/scholars/match?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setScholars(data.scholars || []);
      }
    } finally {
      setLoading(false);
    }
  }, [topic, domain, methodology, minExperience, minPublications, onlyAvailable, onlyVerified, sortBy, apiFetch]);

  const fetchConnections = useCallback(async () => {
    if (!user) return;
    const res = await apiFetch('/api/connections');
    if (res.ok) {
      const data = await res.json();
      const map: Record<number, string> = {};
      for (const c of data.connections || []) {
        map[c.peer_id] = c.status;
      }
      setConnectionsMap(map);
    }
  }, [user, apiFetch]);

  useEffect(() => {
    fetchScholars();
  }, [fetchScholars]);

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  async function handleConnect(scholarId: number) {
    if (!user) {
      setFeedback('Please sign in to send connection requests to scholars.');
      return;
    }
    setConnectingId(scholarId);
    setFeedback('');
    try {
      const res = await apiFetch('/api/connections', {
        method: 'POST',
        body: JSON.stringify({
          receiver_id: scholarId,
          message: topic
            ? `Hello! I am researching "${topic}" and would appreciate connecting with you.`
            : 'Hello! I would like to connect regarding research collaboration and mentorship.',
        }),
      });
      if (res.ok) {
        setConnectionsMap((prev) => ({ ...prev, [scholarId]: 'pending' }));
        setFeedback('Connection request sent.');
      } else {
        const data = await res.json();
        setFeedback(data.error || 'Could not send connection request.');
      }
    } finally {
      setConnectingId(null);
    }
  }

  const content = (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl font-bold text-slate-900">Find Your Research Mentor</h1>
          <p className="mt-1 text-sm text-slate-600">
            Match with scholars based on your research topic, domain keywords, methodology, and verified publication
            history.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchScholars();
          }}
          className="mt-5 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter research topic, keyword, or domain (e.g., Machine Learning in Healthcare)"
              className="w-full rounded-lg border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-indigo-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            Match Scholars
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Try:</span>
          {SUGGESTED_TOPICS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTopic(item)}
              className="text-indigo-800 hover:underline cursor-pointer"
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 border-t border-slate-100 pt-4">
          <div>
            <label className="block text-xs font-medium text-slate-600">Domain</label>
            <select
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="All">All Domains</option>
              <option value="Machine Learning">Machine Learning</option>
              <option value="Healthcare">Healthcare</option>
              <option value="Medical Image Processing">Medical Image Processing</option>
              <option value="Distributed Systems">Distributed Systems</option>
              <option value="Bioinformatics">Bioinformatics</option>
              <option value="Climate Informatics">Climate Informatics</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Methodology</label>
            <input
              type="text"
              value={methodology}
              onChange={(e) => setMethodology(e.target.value)}
              placeholder="e.g. Benchmark, TLA+"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Min Experience (yrs)</label>
            <select
              value={minExperience}
              onChange={(e) => setMinExperience(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value={0}>Any</option>
              <option value={3}>3+ years</option>
              <option value={5}>5+ years</option>
              <option value={10}>10+ years</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Min Publications</label>
            <select
              value={minPublications}
              onChange={(e) => setMinPublications(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value={0}>Any</option>
              <option value={1}>1+ papers</option>
              <option value={2}>2+ papers</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">Sort By</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <option value="relevance">Relevance Score</option>
              <option value="experience">Research Experience</option>
              <option value="publications">Published Papers</option>
              <option value="availability">Mentorship Availability</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="rounded border-slate-300"
              />
              Available for mentorship only
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyVerified}
                onChange={(e) => setOnlyVerified(e.target.checked)}
                className="rounded border-slate-300"
              />
              Admin-verified scholars only
            </label>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{scholars.length} matching scholar{scholars.length === 1 ? '' : 's'}</span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-900 flex items-center justify-between">
          <span>{feedback}</span>
          {!user && (
            <Link to="/login" className="font-semibold underline">
              Sign in now
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-72 rounded-xl border border-slate-200 bg-white p-6 animate-pulse" />
          ))}
        </div>
      ) : scholars.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm font-medium text-slate-900">No scholars matched those filters.</p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing one of the methodology, experience, or verification filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setTopic('');
              setDomain('All');
              setMethodology('');
              setMinExperience(0);
              setMinPublications(0);
              setOnlyAvailable(false);
              setOnlyVerified(false);
            }}
            className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {scholars.map((s) => (
            <ScholarCard
              key={s.id}
              scholar={s}
              connectionStatus={connectionsMap[s.id] || null}
              onConnect={user?.id === s.id ? undefined : handleConnect}
              connecting={connectingId === s.id}
            />
          ))}
        </div>
      )}
    </div>
  );

  if (user) {
    return <AppShell breadcrumb="Discovery / Find Your Research Mentor">{content}</AppShell>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl px-6 py-8 flex-1">{content}</main>
    </div>
  );
}
