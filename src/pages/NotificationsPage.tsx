import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck } from 'lucide-react';
import { AppShell } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useAuth();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const items = filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  return (
    <AppShell
      breadcrumb="Network / Notifications"
      action={
        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          Mark All Read
        </button>
      }
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Notifications Center</h1>
            <p className="mt-1 text-sm text-slate-600">
              Connection updates, mentorship approvals, project invitations, and resource comments.
            </p>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                filter === 'unread' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Unread
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No notifications in this view.</div>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 p-5 ${
                  n.is_read ? 'bg-white' : 'bg-indigo-50/40'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                    {!n.is_read && <span className="text-[11px] font-medium text-indigo-800">· Unread</span>}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.body}</p>
                  <div className="mt-1.5 font-mono text-[11px] text-slate-400">
                    {String(n.created_at).slice(0, 16)}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {n.link && (
                    <Link
                      to={n.link}
                      onClick={() => !n.is_read && markNotificationRead(n.id)}
                      className="text-xs font-medium text-indigo-800 hover:underline"
                    >
                      Open →
                    </Link>
                  )}
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
