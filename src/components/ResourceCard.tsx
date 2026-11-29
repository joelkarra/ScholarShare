import { Bookmark, Download, Eye, Lock, Users, Globe, Trash2 } from 'lucide-react';
import type { Resource } from '../types';

interface ResourceCardProps {
  resource: Resource;
  onPreview: (resource: Resource) => void;
  onDownload: (resource: Resource) => void;
  onBookmark?: (resourceId: number) => void;
  onDelete?: (resourceId: number) => void;
  canManage?: boolean;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ResourceCard({
  resource,
  onPreview,
  onDownload,
  onBookmark,
  onDelete,
  canManage,
}: ResourceCardProps) {
  const PermIcon =
    resource.access_permission === 'private'
      ? Lock
      : resource.access_permission === 'restricted'
      ? Users
      : Globe;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors duration-150 hover:border-slate-300">
      <div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span className="truncate font-medium text-indigo-800">{resource.category}</span>
          <span className="inline-flex items-center gap-1 shrink-0">
            <PermIcon className="h-3.5 w-3.5" />
            <span className="capitalize">{resource.access_permission}</span>
          </span>
        </div>

        <h3 className="mt-2 text-base font-semibold text-slate-900 leading-snug line-clamp-2">
          {resource.title}
        </h3>

        <p className="mt-1.5 text-sm text-slate-600 line-clamp-3 leading-relaxed">
          {resource.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
          <span>{resource.author_name}</span>
          <span aria-hidden="true">·</span>
          <span>{resource.subject}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{formatBytes(resource.file_size)}</span>
          <span aria-hidden="true">·</span>
          <span>v{resource.version}</span>
        </div>

        <div className="mt-2 text-xs text-slate-500 tabular-nums">
          License: {resource.license_type} · {resource.downloads_count} downloads
          {resource.avg_rating !== null && resource.avg_rating !== undefined
            ? ` · ${resource.avg_rating}/5 rating`
            : ''}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPreview(resource)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>
          <button
            type="button"
            onClick={() => onDownload(resource)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </div>

        <div className="flex items-center gap-1">
          {onBookmark && (
            <button
              type="button"
              onClick={() => onBookmark(resource.id)}
              aria-label="Bookmark resource"
              className={`rounded-lg p-2 transition-colors cursor-pointer ${
                resource.is_bookmarked
                  ? 'text-indigo-700 bg-indigo-50'
                  : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${resource.is_bookmarked ? 'fill-indigo-700' : ''}`} />
            </button>
          )}
          {canManage && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(resource.id)}
              aria-label="Delete resource"
              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
