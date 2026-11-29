import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Circle, Plus } from 'lucide-react';
import { AppShell } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { RESEARCH_ROADMAP_STEPS } from '../types';

const STATUSES = [
  'Planning',
  'Literature Review',
  'Research in Progress',
  'Drafting',
  'Under Review',
  'Published',
  'Completed',
];

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const { apiFetch } = useAuth();
  const [project, setProject] = useState<any>(null);
  const [directory, setDirectory] = useState<any[]>([]);
  const [allResources, setAllResources] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskDue, setTaskDue] = useState('');

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');

  const [inviteUserId, setInviteUserId] = useState('');
  const [inviteRole, setInviteRole] = useState('Co-Author');
  const [attachResId, setAttachResId] = useState('');

  const loadProject = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, dRes, rRes] = await Promise.all([
        apiFetch(`/api/projects/${id}`),
        apiFetch('/api/users/directory'),
        apiFetch('/api/resources'),
      ]);
      if (pRes.ok) setProject((await pRes.json()).project);
      if (dRes.ok) setDirectory((await dRes.json()).users || []);
      if (rRes.ok) setAllResources((await rRes.json()).resources || []);
    } finally {
      setLoading(false);
    }
  }, [id, apiFetch]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  async function updateProjectMeta(patch: { status?: string; roadmap_step?: number }) {
    await apiFetch(`/api/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    loadProject();
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await apiFetch(`/api/projects/${id}/tasks`, {
      method: 'POST',
      body: JSON.stringify({
        title: taskTitle,
        assigned_to: taskAssignee ? Number(taskAssignee) : null,
        due_date: taskDue,
      }),
    });
    setTaskTitle('');
    setTaskDue('');
    loadProject();
  }

  async function updateTaskStatus(taskId: number, status: string) {
    await apiFetch(`/api/projects/${id}/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    loadProject();
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    await apiFetch(`/api/projects/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ title: noteTitle, content: noteContent }),
    });
    setNoteTitle('');
    setNoteContent('');
    loadProject();
  }

  async function addMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!milestoneTitle.trim()) return;
    await apiFetch(`/api/projects/${id}/milestones`, {
      method: 'POST',
      body: JSON.stringify({ title: milestoneTitle, target_date: milestoneDate }),
    });
    setMilestoneTitle('');
    setMilestoneDate('');
    loadProject();
  }

  async function toggleMilestone(mId: number, isCompleted: boolean) {
    await apiFetch(`/api/projects/${id}/milestones/${mId}`, {
      method: 'PUT',
      body: JSON.stringify({ is_completed: !isCompleted }),
    });
    loadProject();
  }

  async function inviteMember(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteUserId) return;
    await apiFetch(`/api/projects/${id}/invite`, {
      method: 'POST',
      body: JSON.stringify({ user_id: Number(inviteUserId), role_in_project: inviteRole }),
    });
    setInviteUserId('');
    loadProject();
  }

  async function linkResource(e: React.FormEvent) {
    e.preventDefault();
    if (!attachResId) return;
    await apiFetch(`/api/projects/${id}/resources`, {
      method: 'POST',
      body: JSON.stringify({ resource_id: Number(attachResId) }),
    });
    setAttachResId('');
    loadProject();
  }

  return (
    <AppShell breadcrumb={`Research Workspace / ${project?.title || 'Project Details'}`}>
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading research project...
        </div>
      ) : !project ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-600">
          Project not found or access restricted.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header & Status */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-indigo-800">{project.domain}</div>
                <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">{project.title}</h1>
                <p className="mt-2 text-sm text-slate-600 max-w-3xl leading-relaxed">{project.abstract}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <select
                  value={project.status}
                  onChange={(e) => updateProjectMeta({ status: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(project.objectives || []).length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h2 className="text-xs font-semibold text-slate-500">Research Objectives</h2>
                <ul className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-2 text-xs text-slate-700">
                  {project.objectives.map((obj: string, i: number) => (
                    <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
                      {i + 1}. {obj}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 10-Step Research Roadmap */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900">10-Step Research Roadmap</h2>
              <span className="font-mono text-xs text-indigo-800 tabular-nums">
                Current Stage: {project.roadmap_step} / 10
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {RESEARCH_ROADMAP_STEPS.map((st) => {
                const active = st.step === project.roadmap_step;
                const done = st.step < project.roadmap_step;
                return (
                  <button
                    key={st.step}
                    type="button"
                    onClick={() => updateProjectMeta({ roadmap_step: st.step })}
                    className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-indigo-700 bg-indigo-50 text-indigo-950'
                        : done
                        ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-mono text-[11px] font-semibold">0{st.step < 10 ? st.step : ''}{st.step === 10 ? '10' : ''}</div>
                    <div className="mt-0.5 text-xs font-medium line-clamp-1">{st.title}</div>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Tasks & Research Notes */}
            <div className="lg:col-span-2 space-y-6">
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-semibold text-slate-900">Team Tasks</h2>
                <form onSubmit={addTask} className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    required
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="Add research task..."
                    className="sm:col-span-5 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <select
                    value={taskAssignee}
                    onChange={(e) => setTaskAssignee(e.target.value)}
                    className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {(project.members || []).map((m: any) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 rounded-lg bg-indigo-900 px-3 py-2 text-xs font-medium text-white cursor-pointer"
                  >
                    Add
                  </button>
                </form>

                <div className="mt-4 divide-y divide-slate-100">
                  {(project.tasks || []).map((t: any) => (
                    <div key={t.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900">{t.title}</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {t.assignee_name || 'Unassigned'} {t.due_date ? `· Due ${t.due_date}` : ''}
                        </div>
                      </div>
                      <select
                        value={t.status}
                        onChange={(e) => updateTaskStatus(t.id, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shrink-0"
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="done">Done</option>
                      </select>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-semibold text-slate-900">Research Notes & Lab Log</h2>
                <form onSubmit={addNote} className="mt-3 space-y-2">
                  <input
                    type="text"
                    required
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Note heading (e.g. Ablation Run #4 Results)"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <textarea
                    rows={2}
                    required
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder="Record experimental findings, citations, or methodology adjustments..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white cursor-pointer"
                  >
                    Save Research Note
                  </button>
                </form>

                <div className="mt-4 space-y-3">
                  {(project.notes || []).map((n: any) => (
                    <div key={n.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">{n.title}</span>
                        <span className="text-slate-500">{n.author_name}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">{n.content}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Right Column: Team, Milestones, Linked Documents */}
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-semibold text-slate-900">Team & Collaborators</h2>
                <div className="mt-3 space-y-3">
                  {(project.members || []).map((m: any) => (
                    <div key={m.id} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={m.avatar_url} name={m.full_name} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">{m.full_name}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {m.role_in_project} · {m.status}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={inviteMember} className="mt-4 border-t border-slate-100 pt-4 space-y-2">
                  <select
                    value={inviteUserId}
                    onChange={(e) => setInviteUserId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="">Invite researcher to project...</option>
                    {directory.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name} ({u.role})
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      placeholder="Role"
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                    >
                      Invite
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-semibold text-slate-900">Milestones</h2>
                <div className="mt-3 space-y-2">
                  {(project.milestones || []).map((m: any) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMilestone(m.id, Boolean(m.is_completed))}
                      className="flex w-full items-start gap-2.5 rounded-lg border border-slate-100 p-2.5 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      {m.is_completed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-4 w-4 text-slate-300 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className={`text-xs font-medium ${m.is_completed ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                          {m.title}
                        </div>
                        {m.target_date && <div className="font-mono text-[11px] text-slate-500">{m.target_date}</div>}
                      </div>
                    </button>
                  ))}
                </div>
                <form onSubmit={addMilestone} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={milestoneTitle}
                    onChange={(e) => setMilestoneTitle(e.target.value)}
                    placeholder="New milestone..."
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    aria-label="Add milestone"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </form>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-base font-semibold text-slate-900">Shared Project Documents</h2>
                <div className="mt-3 space-y-2">
                  {(project.resources || []).map((r: any) => (
                    <div key={r.id} className="rounded-lg border border-slate-100 p-2.5 text-xs">
                      <div className="font-medium text-slate-900">{r.title}</div>
                      <div className="text-slate-500 mt-0.5">{r.category} · {r.author_name}</div>
                    </div>
                  ))}
                </div>
                <form onSubmit={linkResource} className="mt-3 flex gap-2">
                  <select
                    value={attachResId}
                    onChange={(e) => setAttachResId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Link library resource...</option>
                    {allResources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                  >
                    Attach
                  </button>
                </form>
              </section>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
