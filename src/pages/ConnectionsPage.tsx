import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Ban, Check, X } from 'lucide-react';
import { AppShell } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';

export default function ConnectionsPage() {
  const { user, onlineUsers, apiFetch } = useAuth();
  const [connections, setConnections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/connections');
      if (res.ok) {
        const d = await res.json();
        setConnections(d.connections || []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  async function respond(id: number, status: 'accepted' | 'rejected') {
    await apiFetch(`/api/connections/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    load();
  }

  async function cancelOrRemove(id: number) {
    await apiFetch(`/api/connections/${id}`, { method: 'DELETE' });
    load();
  }

  async function blockUser(peerId: number) {
    await apiFetch(`/api/users/${peerId}/block`, { method: 'POST' });
    load();
  }

  const incoming = connections.filter((c) => c.status === 'pending' && c.receiver_id === user?.id);
  const outgoing = connections.filter((c) => c.status === 'pending' && c.requester_id === user?.id);
  const accepted = connections.filter((c) => c.status === 'accepted');

  return (
    <AppShell
      breadcrumb="Network / Connections"
      action={
        <Link
          to="/find-scholars"
          className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 whitespace-nowrap shrink-0"
        >
          Find Scholars
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h1 className="font-display text-2xl font-bold text-slate-900">Academic Connections</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage incoming requests, pending invitations, and your accepted research network.
          </p>
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading connections...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Incoming & Outgoing */}
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Incoming Requests ({incoming.length})
                </h2>
                <div className="mt-4 space-y-3">
                  {incoming.length === 0 ? (
                    <p className="text-xs text-slate-500">No pending incoming requests.</p>
                  ) : (
                    incoming.map((c) => (
                      <div key={c.id} className="rounded-lg border border-slate-200 p-3.5 space-y-2.5">
                        <div className="flex items-center gap-3">
                          <Avatar src={c.requester_avatar} name={c.requester_name} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">{c.requester_name}</div>
                            <div className="text-xs text-slate-500 truncate">{c.requester_institution}</div>
                          </div>
                        </div>
                        {c.message && <p className="text-xs text-slate-600">{c.message}</p>}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => respond(c.id, 'accepted')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" /> Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => respond(c.id, 'rejected')}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" /> Decline
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Sent Requests ({outgoing.length})
                </h2>
                <div className="mt-4 space-y-3">
                  {outgoing.length === 0 ? (
                    <p className="text-xs text-slate-500">No outgoing pending requests.</p>
                  ) : (
                    outgoing.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">{c.receiver_name}</div>
                          <div className="text-xs text-slate-500 truncate">{c.receiver_institution}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => cancelOrRemove(c.id)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            {/* Active Network */}
            <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Connected Researchers ({accepted.length})
              </h2>
              {accepted.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  You have no active connections yet. Discover scholars and peers to build your academic network.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {accepted.map((c) => {
                    const isReq = c.requester_id === user?.id;
                    const peerName = isReq ? c.receiver_name : c.requester_name;
                    const peerInst = isReq ? c.receiver_institution : c.requester_institution;
                    const peerRole = isReq ? c.receiver_role : c.requester_role;
                    const peerAvatar = isReq ? c.receiver_avatar : c.requester_avatar;
                    const online = onlineUsers[c.peer_id] ?? c.peer_online;

                    return (
                      <div key={c.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <Avatar src={peerAvatar} name={peerName} size="md" online={online} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              {peerRole === 'scholar' ? (
                                <Link
                                  to={`/scholars/${c.peer_id}`}
                                  className="text-sm font-semibold text-slate-900 hover:text-indigo-800 truncate"
                                >
                                  {peerName}
                                </Link>
                              ) : (
                                <span className="text-sm font-semibold text-slate-900 truncate">{peerName}</span>
                              )}
                              <span className="text-xs capitalize text-slate-500">· {peerRole}</span>
                            </div>
                            <div className="text-xs text-slate-500 truncate">{peerInst}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            to="/messages"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-800"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            Message
                          </Link>
                          <button
                            type="button"
                            onClick={() => blockUser(c.peer_id)}
                            title="Block user"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Block
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
