import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FolderKanban, Users } from 'lucide-react';
import { AppShell } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import type { ResearchProject } from '../types';

const STATUSES = [
  'All',
  'Planning',
  'Literature Review',
  'Research in Progress',
  'Drafting',
  'Under Review',
  'Published',
  'Completed',
];

export default function ResearchWorkspacePage() {
  const { apiFetch } = useAuth();
  const [tab, setTab] = useState<'projects' | 'collaborations'>('projects');
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [showNewProj, setShowNewProj] = useState(false);
  const [showNewCollab, setShowNewCollab] = useState(false);

  // Project form
  const [pTitle, setPTitle] = useState('');
  const [pAbstract, setPAbstract] = useState('');
  const [pDomain, setPDomain] = useState('Machine Learning in Healthcare');
  const [pObjectives, setPObjectives] = useState('');
  const [pDeadline, setPDeadline] = useState('');

  // Collaboration post form
  const [cTitle, setCTitle] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cDomain, setCDomain] = useState('Machine Learning in Healthcare');
  const [cType, setCType] = useState('Co-author for Literature Review');
  const [cSkills, setCSkills] = useState('');

  const loadWorkspace = useCallback(async () => {
    const [pRes, cRes] = await Promise.all([apiFetch('/api/projects'), apiFetch('/api/collaborations')]);
    if (pRes.ok) setProjects((await pRes.json()).projects || []);
    if (cRes.ok) setOpportunities((await cRes.json()).opportunities || []);
  }, [apiFetch]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        title: pTitle,
        abstract: pAbstract,
        domain: pDomain,
        objectives: pObjectives.split('\n').map((s) => s.trim()).filter(Boolean),
        status: 'Planning',
        deadline: pDeadline,
      }),
    });
    if (res.ok) {
      setShowNewProj(false);
      setPTitle('');
      setPAbstract('');
      setPObjectives('');
      setPDeadline('');
      loadWorkspace();
    }
  }

  async function handleCreateCollab(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch('/api/collaborations', {
      method: 'POST',
      body: JSON.stringify({
        title: cTitle,
        description: cDesc,
        domain: cDomain,
        opportunity_type: cType,
        needed_skills: cSkills.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    if (res.ok) {
      setShowNewCollab(false);
      setCTitle('');
      setCDesc('');
      setCSkills('');
      loadWorkspace();
    }
  }

  async function handleAcceptInvite(projectId: number) {
    await apiFetch(`/api/projects/${projectId}/accept-invite`, { method: 'PUT' });
    loadWorkspace();
  }

  const filteredProjects =
    statusFilter === 'All' ? projects : projects.filter((p) => p.status === statusFilter);

  return (
    <AppShell
      breadcrumb="Research Workspace"
      action={
        <button
          type="button"
          onClick={() => (tab === 'projects' ? setShowNewProj(!showNewProj) : setShowNewCollab(!showNewCollab))}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          {tab === 'projects' ? 'New Research Project' : 'Post Collaboration Call'}
        </button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Research Workspace</h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage collaborative research projects, milestones, and open co-authorship opportunities.
            </p>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setTab('projects')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'projects' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5" />
              My Projects ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('collaborations')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'collaborations' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Collaboration Finder ({opportunities.length})
            </button>
          </div>
        </div>

        {showNewProj && tab === 'projects' && (
          <form onSubmit={handleCreateProject} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Create Research Project</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Project Title</label>
                <input
                  type="text"
                  required
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Research Domain</label>
                <input
                  type="text"
                  required
                  value={pDomain}
                  onChange={(e) => setPDomain(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Abstract</label>
              <textarea
                rows={3}
                required
                value={pAbstract}
                onChange={(e) => setPAbstract(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Research Objectives (one per line)</label>
                <textarea
                  rows={3}
                  value={pObjectives}
                  onChange={(e) => setPObjectives(e.target.value)}
                  placeholder="Benchmark baseline models&#10;Evaluate clinical calibration"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Target Deadline</label>
                <input
                  type="date"
                  value={pDeadline}
                  onChange={(e) => setPDeadline(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewProj(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                Create Project
              </button>
            </div>
          </form>
        )}

        {showNewCollab && tab === 'collaborations' && (
          <form onSubmit={handleCreateCollab} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Post Collaboration Opportunity</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Opportunity Title</label>
                <input
                  type="text"
                  required
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  placeholder="Looking for a machine learning researcher..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Opportunity Type</label>
                <select
                  value={cType}
                  onChange={(e) => setCType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option>Looking for ML / Technical Researcher</option>
                  <option>Co-author for Literature Review</option>
                  <option>Data Analysis & Biostatistics Collaborator</option>
                  <option>Seeking Journal Publication Guidance</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Domain</label>
                <input
                  type="text"
                  required
                  value={cDomain}
                  onChange={(e) => setCDomain(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Needed Skills (comma-separated)</label>
                <input
                  type="text"
                  value={cSkills}
                  onChange={(e) => setCSkills(e.target.value)}
                  placeholder="PyTorch, Statistical Testing, LaTeX"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Details & Expectations</label>
              <textarea
                rows={3}
                required
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewCollab(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                Publish Opportunity
              </button>
            </div>
          </form>
        )}

        {tab === 'projects' ? (
          <>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    statusFilter === st
                      ? 'bg-indigo-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {filteredProjects.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
                <p className="text-sm font-medium text-slate-900">No research projects found.</p>
                <p className="mt-1 text-xs text-slate-500">Create a project to organize tasks, milestones, and co-authors.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredProjects.map((proj) => (
                  <div key={proj.id} className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-indigo-800">{proj.domain}</span>
                        <span className="font-medium text-slate-600">{proj.status}</span>
                      </div>
                      <h3 className="mt-2 text-lg font-semibold text-slate-900">{proj.title}</h3>
                      <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{proj.abstract}</p>

                      <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
                        <span>Lead: {proj.owner_name}</span>
                        <span>·</span>
                        <span>{proj.members_count} members</span>
                        <span>·</span>
                        <span>
                          {proj.tasks_done}/{proj.tasks_total} tasks done
                        </span>
                        <span>·</span>
                        <span>Roadmap step {proj.roadmap_step}/10</span>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="font-mono text-xs text-slate-500">
                        {proj.deadline ? `Due ${proj.deadline}` : 'Flexible timeline'}
                      </span>
                      {proj.my_membership_status === 'invited' ? (
                        <button
                          type="button"
                          onClick={() => handleAcceptInvite(proj.id)}
                          className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                        >
                          Accept Project Invite
                        </button>
                      ) : (
                        <Link
                          to={`/workspace/${proj.id}`}
                          className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800"
                        >
                          Open Project
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {opportunities.map((op) => (
              <div key={op.id} className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-medium text-indigo-800">{op.opportunity_type}</span>
                    <span>{op.domain}</span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">{op.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{op.description}</p>
                  <div className="mt-3 text-xs text-slate-500">
                    Skills sought: {(op.needed_skills || []).join(' · ') || 'Open'}
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                  <span className="text-slate-600">
                    Posted by <strong className="text-slate-900">{op.author_name}</strong> ({op.author_institution})
                  </span>
                  <Link to="/connections" className="font-medium text-indigo-800 hover:underline">
                    Connect →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
