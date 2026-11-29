import { useEffect, useState, useCallback, useRef } from 'react';
import { Send, Paperclip, Ban, Flag } from 'lucide-react';
import { AppShell } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';

export default function MessagesPage() {
  const { user, socket, onlineUsers, apiFetch } = useAuth();
  const [threads, setThreads] = useState<any[]>([]);
  const [activePeerId, setActivePeerId] = useState<number | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [resources, setResources] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [attachOpen, setAttachOpen] = useState(false);
  const [attachItem, setAttachItem] = useState<{ type: 'resource' | 'project'; id: number; title: string } | null>(null);
  const [notice, setNotice] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = useCallback(async () => {
    const res = await apiFetch('/api/messages/threads');
    if (res.ok) {
      const d = await res.json();
      setThreads(d.threads || []);
      if (!activePeerId && d.threads?.length > 0) {
        setActivePeerId(d.threads[0].peer.id);
      }
    }
  }, [apiFetch, activePeerId]);

  const loadMessages = useCallback(
    async (peerId: number) => {
      const res = await apiFetch(`/api/messages/${peerId}`);
      if (res.ok) {
        const d = await res.json();
        setMessages(d.messages || []);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    loadThreads();
    apiFetch('/api/resources')
      .then((r) => (r.ok ? r.json() : { resources: [] }))
      .then((d) => setResources(d.resources || []));
    apiFetch('/api/projects')
      .then((r) => (r.ok ? r.json() : { projects: [] }))
      .then((d) => setProjects(d.projects || []));
  }, [loadThreads, apiFetch]);

  useEffect(() => {
    if (activePeerId) loadMessages(activePeerId);
  }, [activePeerId, loadMessages]);

  useEffect(() => {
    if (!socket) return;
    const onNewMsg = (msg: any) => {
      if (
        activePeerId &&
        ((msg.sender_id === activePeerId && msg.receiver_id === user?.id) ||
          (msg.sender_id === user?.id && msg.receiver_id === activePeerId))
      ) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      loadThreads();
    };
    socket.on('message:new', onNewMsg);
    return () => {
      socket.off('message:new', onNewMsg);
    };
  }, [socket, activePeerId, user?.id, loadThreads]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activePeerId || (!text.trim() && !attachItem)) return;
    const res = await apiFetch('/api/messages', {
      method: 'POST',
      body: JSON.stringify({
        receiver_id: activePeerId,
        content: text.trim() || (attachItem ? `Shared ${attachItem.type}: ${attachItem.title}` : ''),
        attachment_type: attachItem?.type || '',
        attachment_id: attachItem?.id || null,
        attachment_title: attachItem?.title || '',
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setMessages((prev) => (prev.some((m) => m.id === d.message.id) ? prev : [...prev, d.message]));
      setText('');
      setAttachItem(null);
      setAttachOpen(false);
    }
  }

  async function handleBlockPeer() {
    if (!activePeerId) return;
    await apiFetch(`/api/users/${activePeerId}/block`, { method: 'POST' });
    setActivePeerId(null);
    setMessages([]);
    loadThreads();
  }

  async function handleReportPeer() {
    if (!activePeerId) return;
    await apiFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        target_type: 'user',
        target_id: activePeerId,
        reason: 'Inappropriate messaging behavior',
        details: 'Reported from messaging view.',
      }),
    });
    setNotice('Account reported to platform moderators.');
  }

  const activeThread = threads.find((t) => t.peer.id === activePeerId);

  return (
    <AppShell breadcrumb="Network / Messages">
      <div className="grid h-[78vh] grid-cols-1 md:grid-cols-12 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Threads Sidebar */}
        <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 overflow-y-auto">
          <div className="border-b border-slate-200 px-5 py-4">
            <h1 className="font-display text-base font-semibold text-slate-900">Direct Messages</h1>
            <p className="text-xs text-slate-500">Real-time chat with accepted connections</p>
          </div>
          {threads.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No active connections yet. Connect with scholars or peers to start messaging.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {threads.map((t) => {
                const online = onlineUsers[t.peer.id] ?? t.peer.online;
                const active = t.peer.id === activePeerId;
                return (
                  <button
                    key={t.peer.id}
                    type="button"
                    onClick={() => setActivePeerId(t.peer.id)}
                    className={`flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <Avatar src={t.peer.avatar_url} name={t.peer.full_name} size="md" online={online} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">{t.peer.full_name}</span>
                        {t.unread_count > 0 && (
                          <span className="font-mono text-xs font-semibold text-indigo-800">{t.unread_count}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {t.last_message?.content || `${t.peer.role} · ${t.peer.institution}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Chat Area */}
        <section className="md:col-span-8 flex flex-col h-full overflow-hidden">
          {!activeThread ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
              Select a connection to view messages.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3.5">
                <div className="flex items-center gap-3">
                  <Avatar
                    src={activeThread.peer.avatar_url}
                    name={activeThread.peer.full_name}
                    size="sm"
                    online={onlineUsers[activeThread.peer.id] ?? activeThread.peer.online}
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{activeThread.peer.full_name}</div>
                    <div className="text-xs text-slate-500">
                      {(onlineUsers[activeThread.peer.id] ?? activeThread.peer.online) ? 'Online' : 'Offline'} ·{' '}
                      {activeThread.peer.institution}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReportPeer}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-rose-700 cursor-pointer"
                    title="Report account"
                  >
                    <Flag className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleBlockPeer}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-rose-700 cursor-pointer"
                    title="Block account"
                  >
                    <Ban className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {notice && <div className="bg-indigo-50 px-6 py-2 text-xs text-indigo-900">{notice}</div>}

              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/50">
                {messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-md rounded-xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-indigo-900 text-white'
                            : 'border border-slate-200 bg-white text-slate-800'
                        }`}
                      >
                        <p className="leading-relaxed">{m.content}</p>
                        {m.attachment_title && (
                          <div
                            className={`mt-2 rounded-lg px-3 py-1.5 text-xs ${
                              mine ? 'bg-indigo-800 text-indigo-100' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            Attached {m.attachment_type}: <strong>{m.attachment_title}</strong>
                          </div>
                        )}
                        <div
                          className={`mt-1 text-[10px] font-mono ${
                            mine ? 'text-indigo-200' : 'text-slate-400'
                          }`}
                        >
                          {String(m.created_at).slice(0, 16)}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {attachOpen && (
                <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700 mb-1">Share Library Resource</div>
                    <select
                      onChange={(e) => {
                        const r = resources.find((x) => x.id === Number(e.target.value));
                        if (r) setAttachItem({ type: 'resource', id: r.id, title: r.title });
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    >
                      <option value="">Choose a resource...</option>
                      {resources.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700 mb-1">Share Research Project Invite</div>
                    <select
                      onChange={(e) => {
                        const p = projects.find((x) => x.id === Number(e.target.value));
                        if (p) setAttachItem({ type: 'project', id: p.id, title: p.title });
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    >
                      <option value="">Choose a project...</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <form onSubmit={handleSend} className="border-t border-slate-200 bg-white p-4">
                {attachItem && (
                  <div className="mb-2 flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-1.5 text-xs text-indigo-900">
                    <span>
                      Attaching {attachItem.type}: <strong>{attachItem.title}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachItem(null)}
                      className="underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAttachOpen(!attachOpen)}
                    title="Share resource or project invite"
                    className="rounded-lg border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Write a message..."
                    className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    Send
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
