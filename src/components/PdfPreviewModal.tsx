import { useState, useEffect } from 'react';
import { X, Download, MessageSquare, Star, Flag, History } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Resource } from '../types';

interface PdfPreviewModalProps {
  resource: Resource;
  onClose: () => void;
  onUpdated?: () => void;
}

export function PdfPreviewModal({ resource, onClose, onUpdated }: PdfPreviewModalProps) {
  const { user, token, apiFetch } = useAuth();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [rating, setRating] = useState<number>(resource.user_rating || 5);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Copyrighted or unauthorized distribution');
  const [reportStatus, setReportStatus] = useState('');

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    async function loadPreview() {
      try {
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch(`/api/resources/${resource.id}/preview`, { headers });
        if (!res.ok) {
          throw new Error('Preview unavailable for this file or permission level.');
        }
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        if (active) setBlobUrl(createdUrl);
      } catch (err: any) {
        if (active) setPreviewError(err?.message || 'Unable to load preview');
      }
    }

    async function loadComments() {
      const res = await apiFetch(`/api/resources/${resource.id}/comments`);
      if (res.ok) {
        const data = await res.json();
        if (active) setComments(data.comments || []);
      }
    }

    loadPreview();
    loadComments();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [resource.id, token, apiFetch]);

  async function handleDownload() {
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
    onUpdated?.();
  }

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSubmittingComment(true);
    try {
      const res = await apiFetch(`/api/resources/${resource.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: newComment }),
      });
      if (res.ok) {
        const data = await res.json();
        setComments((prev) => [data.comment, ...prev]);
        setNewComment('');
        onUpdated?.();
      }
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleRate(val: number) {
    setRating(val);
    await apiFetch(`/api/resources/${resource.id}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating: val }),
    });
    onUpdated?.();
  }

  async function handleReport(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        target_type: 'resource',
        target_id: resource.id,
        reason: reportReason,
        details: `Reported via resource preview: ${resource.title}`,
      }),
    });
    if (res.ok) {
      setReportStatus('Report submitted for administrator review.');
      setReportOpen(false);
    }
  }

  const isPdf = resource.file_type.includes('pdf') || resource.file_name.toLowerCase().endsWith('.pdf');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">{resource.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {resource.category} · {resource.author_name} · Version {resource.version} · {resource.license_type}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-1 lg:grid-cols-3 overflow-hidden">
          <div className="lg:col-span-2 bg-slate-100 border-b lg:border-b-0 lg:border-r border-slate-200 flex items-center justify-center overflow-hidden">
            {previewError ? (
              <div className="p-8 text-center text-sm text-slate-600">{previewError}</div>
            ) : !blobUrl ? (
              <div className="p-8 text-sm text-slate-500">Loading document preview...</div>
            ) : isPdf ? (
              <iframe
                src={blobUrl}
                title={resource.title}
                className="h-full w-full border-0"
              />
            ) : (
              <div className="p-8 text-center max-w-md">
                <p className="text-sm font-medium text-slate-900">Inline preview available for PDF files.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Use the Download button above to inspect {resource.file_name} locally.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col overflow-y-auto p-5 space-y-5 bg-white">
            <div>
              <h3 className="text-xs font-semibold text-slate-500">Description</h3>
              <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{resource.description}</p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Access: {resource.access_permission}</span>
                <span className="tabular-nums">{resource.downloads_count} downloads</span>
              </div>
              {user && (
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">Rate resource</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => handleRate(star)}
                        className="p-1 cursor-pointer"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`h-4 w-4 ${star <= rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {resource.versions && resource.versions.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
                  <History className="h-3.5 w-3.5 text-slate-400" />
                  Version History
                </div>
                <ul className="space-y-2">
                  {resource.versions.map((v) => (
                    <li key={v.id} className="text-xs text-slate-600">
                      <span className="font-mono font-medium text-slate-900">v{v.version_number}</span>
                      <span className="mx-1.5">·</span>
                      <span>{v.changelog}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                  Discussion ({comments.length})
                </span>
                {user && (
                  <button
                    type="button"
                    onClick={() => setReportOpen(!reportOpen)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-700 cursor-pointer"
                  >
                    <Flag className="h-3 w-3" />
                    Report
                  </button>
                )}
              </div>

              {reportStatus && <p className="text-xs text-emerald-700 mb-2">{reportStatus}</p>}

              {reportOpen && (
                <form onSubmit={handleReport} className="mb-3 rounded-lg border border-slate-200 p-3 space-y-2 bg-slate-50">
                  <select
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option>Copyrighted or unauthorized distribution</option>
                    <option>Plagiarism or misattributed authorship</option>
                    <option>Inappropriate or non-academic content</option>
                    <option>Corrupted or misleading file</option>
                  </select>
                  <button
                    type="submit"
                    className="w-full rounded-md bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800 cursor-pointer"
                  >
                    Submit Report
                  </button>
                </form>
              )}

              {user && (
                <form onSubmit={handlePostComment} className="mb-3 space-y-2">
                  <textarea
                    rows={2}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a scholarly note or question..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submittingComment}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                  >
                    {submittingComment ? 'Posting...' : 'Post Comment'}
                  </button>
                </form>
              )}

              <div className="space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-slate-500">No comments yet.</p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="border-b border-slate-100 pb-2.5">
                      <div className="text-xs font-medium text-slate-900">
                        {c.author_name}{' '}
                        <span className="font-normal text-slate-500">· {c.author_role}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700 leading-relaxed">{c.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
