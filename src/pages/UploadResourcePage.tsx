import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { AppShell } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function UploadResourcePage() {
  const { user, apiFetch } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [directory, setDirectory] = useState<Array<{ id: number; full_name: string; institution: string }>>([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Research Papers');
  const [subject, setSubject] = useState('');
  const [tags, setTags] = useState('');
  const [authorName, setAuthorName] = useState(user?.full_name || '');
  const [accessPermission, setAccessPermission] = useState<'public' | 'private' | 'restricted'>('public');
  const [allowedIds, setAllowedIds] = useState<number[]>([]);
  const [licenseType, setLicenseType] = useState('CC BY 4.0');
  const [copyrightConfirmed, setCopyrightConfirmed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []));
    apiFetch('/api/users/directory')
      .then((r) => (r.ok ? r.json() : { users: [] }))
      .then((d) => setDirectory(d.users || []));
  }, [apiFetch]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!file) {
      setError('Please choose a file to upload.');
      return;
    }
    if (!copyrightConfirmed) {
      setError('You must confirm copyright and open-licensing eligibility before uploading.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('description', description);
    formData.append('category', category);
    formData.append('subject', subject);
    formData.append('tags', tags);
    formData.append('author_name', authorName);
    formData.append('access_permission', accessPermission);
    formData.append('allowed_user_ids', allowedIds.join(','));
    formData.append('license_type', licenseType);
    formData.append('copyright_declaration', 'true');

    setUploading(true);
    try {
      const res = await apiFetch('/api/resources', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Upload failed.');
        return;
      }
      navigate('/resources');
    } catch {
      setError('Network error during upload.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <AppShell breadcrumb="Resources / Upload Resource">
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="font-display text-2xl font-bold text-slate-900">Share Academic Resource</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload lecture notes, open-access papers, datasets, or study guides with explicit access and licensing
          controls.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-700">Resource Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Systematic Evaluation of Medical Vision Calibration"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Description & Academic Abstract</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize methodology, contents, and intended academic audience..."
              className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Subject / Course / Domain</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Machine Learning in Healthcare"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Author(s)</label>
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Keywords / Tags (comma-separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Deep Learning, Healthcare, Calibration"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Access Permission</label>
              <select
                value={accessPermission}
                onChange={(e) => setAccessPermission(e.target.value as any)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm"
              >
                <option value="public">Public (All ScholarShare Researchers)</option>
                <option value="restricted">Restricted (Selected Collaborators Only)</option>
                <option value="private">Private (Only Me)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">License & Copyright</label>
              <select
                value={licenseType}
                onChange={(e) => setLicenseType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm"
              >
                <option value="CC BY 4.0">CC BY 4.0 (Attribution)</option>
                <option value="CC BY-SA 4.0">CC BY-SA 4.0 (ShareAlike)</option>
                <option value="CC0 1.0 Public Domain">CC0 1.0 Public Domain</option>
                <option value="MIT License">MIT License (Code / Scripts)</option>
                <option value="Academic Internal Use Only">Academic Internal Use Only</option>
              </select>
            </div>
          </div>

          {accessPermission === 'restricted' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-medium text-slate-700 mb-2">
                Select Collaborators Permitted to View & Download
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1.5">
                {directory.map((u) => (
                  <label key={u.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowedIds.includes(u.id)}
                      onChange={(e) => {
                        if (e.target.checked) setAllowedIds((prev) => [...prev, u.id]);
                        else setAllowedIds((prev) => prev.filter((x) => x !== u.id));
                      }}
                    />
                    <span>
                      {u.full_name} ({u.institution})
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Resource File (PDF, DOCX, PPTX, CSV, JSON, TXT, ZIP, PNG/JPG — max 15 MB)
            </label>
            <div className="mt-1 flex items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-4">
              <Upload className="h-5 w-5 text-slate-400 shrink-0" />
              <input
                type="file"
                required
                accept=".pdf,.docx,.pptx,.csv,.json,.txt,.zip,.png,.jpg,.jpeg"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={copyrightConfirmed}
              onChange={(e) => setCopyrightConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>
              I confirm that I hold the copyright or open-sharing authorization for this material and am not uploading
              pirated textbooks or unauthorized paywalled journal articles.
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/resources')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="rounded-lg bg-indigo-900 px-6 py-2.5 text-xs font-medium text-white hover:bg-indigo-800 disabled:opacity-60 cursor-pointer"
            >
              {uploading ? 'Uploading...' : 'Publish Resource'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
