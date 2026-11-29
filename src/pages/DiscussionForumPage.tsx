import { useEffect, useState, useCallback } from 'react';
import { ThumbsUp, MessageSquare, Plus } from 'lucide-react';
import { AppShell, PublicHeader } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const DOMAINS = ['All', 'Machine Learning in Healthcare', 'Distributed Systems', 'Bioinformatics', 'Climate Informatics'];

export default function DiscussionForumPage() {
  const { user, apiFetch } = useAuth();
  const [domain, setDomain] = useState('All');
  const [discussions, setDiscussions] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [newDomain, setNewDomain] = useState('Machine Learning in Healthcare');
  const [tags, setTags] = useState('');
  const [replyTexts, setReplyTexts] = useState<Record<number, string>>({});

  const loadDiscussions = useCallback(async () => {
    const res = await apiFetch(`/api/discussions?domain=${encodeURIComponent(domain)}`);
    if (res.ok) {
      const d = await res.json();
      setDiscussions(d.discussions || []);
    }
  }, [domain, apiFetch]);

  useEffect(() => {
    loadDiscussions();
  }, [loadDiscussions]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch('/api/discussions', {
      method: 'POST',
      body: JSON.stringify({
        domain: newDomain,
        title,
        body,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      }),
    });
    if (res.ok) {
      setShowNew(false);
      setTitle('');
      setBody('');
      setTags('');
      loadDiscussions();
    }
  }

  async function handleReply(discussionId: number) {
    const text = (replyTexts[discussionId] || '').trim();
    if (!text) return;
    const res = await apiFetch(`/api/discussions/${discussionId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body: text }),
    });
    if (res.ok) {
      setReplyTexts((prev) => ({ ...prev, [discussionId]: '' }));
      loadDiscussions();
    }
  }

  async function handleUpvote(discussionId: number) {
    if (!user) return;
    await apiFetch(`/api/discussions/${discussionId}/upvote`, { method: 'POST' });
    loadDiscussions();
  }

  const content = (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Research Gap Discussion Forum</h1>
          <p className="mt-1 text-sm text-slate-600">
            Debate methodology trade-offs, experimental bottlenecks, and open research gaps with peers and mentors.
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={() => setShowNew(!showNew)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            New Discussion
          </button>
        )}
      </div>

      {showNew && (
        <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Start Research Gap Thread</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Research Domain</label>
              <select
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {DOMAINS.filter((d) => d !== 'All').map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Tags (comma-separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Calibration, Benchmarks, Ethics"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Question or Research Gap Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Context & Problem Framing</label>
            <textarea
              rows={3}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Post Thread
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {DOMAINS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDomain(d)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              domain === d
                ? 'bg-indigo-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {discussions.map((disc) => (
          <article key={disc.id} className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-indigo-800">{disc.domain}</div>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">{disc.title}</h2>
                <div className="mt-1 text-xs text-slate-500">
                  {disc.author_name} · {disc.author_role} · {disc.author_institution}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleUpvote(disc.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-mono font-medium text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                {disc.upvotes}
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-700 leading-relaxed">{disc.body}</p>
            {disc.tags?.length > 0 && (
              <div className="mt-2 text-xs text-slate-500">Topics: {disc.tags.join(' · ')}</div>
            )}

            <div className="mt-5 border-t border-slate-100 pt-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <MessageSquare className="h-3.5 w-3.5" />
                Replies ({disc.replies?.length || 0})
              </div>
              {(disc.replies || []).map((rep: any) => (
                <div key={rep.id} className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-slate-900">{rep.author_name}</span>{' '}
                  <span className="text-slate-500">· {rep.author_role}</span>
                  <p className="mt-1 text-slate-700 leading-relaxed">{rep.body}</p>
                </div>
              ))}

              {user && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={replyTexts[disc.id] || ''}
                    onChange={(e) => setReplyTexts((prev) => ({ ...prev, [disc.id]: e.target.value }))}
                    placeholder="Contribute an insight or reference..."
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleReply(disc.id)}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white cursor-pointer"
                  >
                    Reply
                  </button>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );

  if (user) {
    return <AppShell breadcrumb="Community / Research Gap Forum">{content}</AppShell>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl px-6 py-8 flex-1">{content}</main>
    </div>
  );
}
