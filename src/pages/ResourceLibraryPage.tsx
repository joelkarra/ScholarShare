import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, FolderHeart } from 'lucide-react';
import { AppShell, PublicHeader } from '../components/Layout';
import { ResourceCard } from '../components/ResourceCard';
import { PdfPreviewModal } from '../components/PdfPreviewModal';
import { useAuth } from '../context/AuthContext';
import type { Resource } from '../types';

export default function ResourceLibraryPage() {
  const { user, token, apiFetch } = useAuth();
  const [tab, setTab] = useState<'library' | 'reading-lists'>('library');
  const [resources, setResources] = useState<Resource[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('recent');
  const [filterScope, setFilterScope] = useState<'all' | 'mine' | 'bookmarked'>('all');
  const [loading, setLoading] = useState(true);
  const [previewResource, setPreviewResource] = useState<Resource | null>(null);

  const [readingLists, setReadingLists] = useState<any[]>([]);
  const [listTitle, setListTitle] = useState('');
  const [listTopic, setListTopic] = useState('');
  const [listDesc, setListDesc] = useState('');
  const [selectedListIds, setSelectedListIds] = useState<number[]>([]);

  const loadCategories = useCallback(async () => {
    const res = await fetch('/api/categories');
    if (res.ok) {
      const d = await res.json();
      setCategories(d.categories || []);
    }
  }, []);

  const loadResources = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (category !== 'All') params.set('category', category);
      if (sort !== 'recent') params.set('sort', sort);
      if (filterScope === 'mine') params.set('mine', 'true');
      if (filterScope === 'bookmarked') params.set('bookmarked', 'true');

      const res = await apiFetch(`/api/resources?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setResources(d.resources || []);
      }
    } finally {
      setLoading(false);
    }
  }, [query, category, sort, filterScope, apiFetch]);

  const loadReadingLists = useCallback(async () => {
    if (!user) return;
    const res = await apiFetch('/api/reading-lists');
    if (res.ok) {
      const d = await res.json();
      setReadingLists(d.reading_lists || []);
    }
  }, [user, apiFetch]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  useEffect(() => {
    if (tab === 'reading-lists') loadReadingLists();
  }, [tab, loadReadingLists]);

  async function handleDownload(resource: Resource) {
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`/api/resources/${resource.id}/download`, { headers });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resource.file_name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    loadResources();
  }

  async function handleBookmark(resourceId: number) {
    if (!user) return;
    const res = await apiFetch(`/api/resources/${resourceId}/bookmark`, { method: 'POST' });
    if (res.ok) {
      loadResources();
    }
  }

  async function handleDelete(resourceId: number) {
    const res = await apiFetch(`/api/resources/${resourceId}`, { method: 'DELETE' });
    if (res.ok) {
      loadResources();
    }
  }

  async function handleCreateReadingList(e: React.FormEvent) {
    e.preventDefault();
    if (!listTitle.trim()) return;
    const res = await apiFetch('/api/reading-lists', {
      method: 'POST',
      body: JSON.stringify({
        title: listTitle,
        topic: listTopic,
        description: listDesc,
        is_shared: true,
        resource_ids: selectedListIds,
      }),
    });
    if (res.ok) {
      setListTitle('');
      setListTopic('');
      setListDesc('');
      setSelectedListIds([]);
      loadReadingLists();
    }
  }

  const content = (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Academic Resource Library</h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse licensed books, papers, datasets, lecture notes, and study materials shared by researchers.
            </p>
          </div>
          {user && (
            <div className="flex items-center gap-2">
              <div className="flex rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setTab('library')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    tab === 'library' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Resources
                </button>
                <button
                  type="button"
                  onClick={() => setTab('reading-lists')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    tab === 'reading-lists' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Reading Lists
                </button>
              </div>
              <Link
                to="/resources/upload"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Upload Resource
              </Link>
            </div>
          )}
        </div>

        {tab === 'library' && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by title, subject, keyword, or author..."
                  className="w-full rounded-lg border border-slate-200 pl-10 pr-4 py-2 text-sm focus:border-indigo-700 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="All">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="recent">Most Recent</option>
                  <option value="downloads">Most Downloaded</option>
                  <option value="likes">Top Rated</option>
                </select>
              </div>
            </div>

            {user && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(['all', 'mine', 'bookmarked'] as const).map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setFilterScope(scope)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      filterScope === scope
                        ? 'bg-indigo-900 text-white'
                        : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {scope === 'all' ? 'All Accessible' : scope === 'mine' ? 'My Uploads' : 'Bookmarked'}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {tab === 'library' ? (
        loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
            ))}
          </div>
        ) : resources.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-sm font-medium text-slate-900">No resources match your current filter.</p>
            <p className="mt-1 text-xs text-slate-500">Try clearing the search query or switching categories.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {resources.map((res) => (
              <ResourceCard
                key={res.id}
                resource={res}
                onPreview={(r) => setPreviewResource(r)}
                onDownload={handleDownload}
                onBookmark={user ? handleBookmark : undefined}
                onDelete={handleDelete}
                canManage={Boolean(user && (user.id === res.uploader_id || user.role === 'admin'))}
              />
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateReadingList} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FolderHeart className="h-4 w-4 text-indigo-800" />
              Create Reading List
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Collection Title</label>
              <input
                type="text"
                required
                value={listTitle}
                onChange={(e) => setListTitle(e.target.value)}
                placeholder="e.g. Clinical AI Calibration Core Papers"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Research Topic</label>
              <input
                type="text"
                value={listTopic}
                onChange={(e) => setListTopic(e.target.value)}
                placeholder="Machine Learning in Healthcare"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Description</label>
              <textarea
                rows={2}
                value={listDesc}
                onChange={(e) => setListDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Include Resources</label>
              <div className="max-h-40 overflow-y-auto space-y-1.5 border border-slate-200 rounded-lg p-2.5">
                {resources.map((r) => (
                  <label key={r.id} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedListIds.includes(r.id)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedListIds((prev) => [...prev, r.id]);
                        else setSelectedListIds((prev) => prev.filter((id) => id !== r.id));
                      }}
                    />
                    <span className="line-clamp-1">{r.title}</span>
                  </label>
                ))}
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-900 py-2 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer"
            >
              Save Shared Reading List
            </button>
          </form>

          <div className="lg:col-span-2 space-y-4">
            {readingLists.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No reading lists created yet.
              </div>
            ) : (
              readingLists.map((list) => {
                const matched = resources.filter((r) => (list.resource_ids || []).includes(r.id));
                return (
                  <div key={list.id} className="rounded-xl border border-slate-200 bg-white p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">{list.title}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Curated by {list.owner_name} · {list.topic || 'General'} · {matched.length} resources
                        </p>
                      </div>
                    </div>
                    {list.description && <p className="mt-2 text-xs text-slate-600">{list.description}</p>}
                    <div className="mt-3 divide-y divide-slate-100">
                      {matched.map((r) => (
                        <div key={r.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                          <span className="font-medium text-slate-800 truncate">{r.title}</span>
                          <button
                            type="button"
                            onClick={() => setPreviewResource(r)}
                            className="text-indigo-800 hover:underline shrink-0 cursor-pointer"
                          >
                            Preview
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {previewResource && (
        <PdfPreviewModal
          resource={previewResource}
          onClose={() => setPreviewResource(null)}
          onUpdated={loadResources}
        />
      )}
    </div>
  );

  if (user) {
    return <AppShell breadcrumb="Resources / Library">{content}</AppShell>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl px-6 py-8 flex-1">{content}</main>
    </div>
  );
}
