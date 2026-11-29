import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Square, AlertTriangle, ShieldCheck } from 'lucide-react';
import { AppShell, PublicHeader } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { RESEARCH_ROADMAP_STEPS, type MatchedScholar } from '../types';

const JOURNAL_CHECKS = [
  {
    id: 'peer_review',
    label: 'Transparent peer-review policy with typical 6–16 week review timeline (not guaranteed 48-hour acceptance)',
  },
  {
    id: 'editorial_board',
    label: 'Named Editorial Board members with verifiable university affiliations and ORCID/institutional profiles',
  },
  {
    id: 'indexing',
    label: 'Indexing verified directly in DOAJ, PubMed, Scopus, Web of Science, IEEE Xplore, or ACM Digital Library',
  },
  {
    id: 'apc_clarity',
    label: 'Clear, upfront Article Processing Charge (APC) or fee-waiver disclosure prior to submission',
  },
  {
    id: 'ethics',
    label: 'Explicit COPE publication ethics alignment, plagiarism screening policy, and retraction standards',
  },
  {
    id: 'doi_archiving',
    label: 'Permanent Crossref DOI registration and long-term digital preservation (LOCKSS / Portico)',
  },
];

const WORKFLOW_CHECKLIST = [
  'Confirm research gap and novelty relative to last 3 years of peer-reviewed benchmarks',
  'Verify statistical power, patient/sample-level split integrity, and reproducibility code/data statements',
  'Format manuscript strictly to target journal template (LaTeX/DOCX, figure DPI, reference style)',
  'Run institutional plagiarism / similarity screening and verify all citations match primary sources',
  'Disclose funding sources, IRB/ethics approval numbers, and author CRediT contributions',
  'Prepare cover letter explaining manuscript significance and scope alignment to the Editor-in-Chief',
];

export default function PublishResearchPage() {
  const { user, apiFetch } = useAuth();
  const [checkedJournal, setCheckedJournal] = useState<string[]>([]);
  const [checkedWorkflow, setCheckedWorkflow] = useState<string[]>([]);
  const [mentors, setMentors] = useState<MatchedScholar[]>([]);

  useEffect(() => {
    apiFetch('/api/scholars/match?onlyAvailable=true&sortBy=publications')
      .then((r) => r.json())
      .then((d) => setMentors((d.scholars || []).slice(0, 3)))
      .catch(() => {});
  }, [apiFetch]);

  const toggleItem = (list: string[], setList: (v: string[]) => void, id: string) => {
    if (list.includes(id)) setList(list.filter((x) => x !== id));
    else setList([...list, id]);
  };

  const journalScore = checkedJournal.length;

  const content = (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-slate-900">Publish Your Research</h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Practical manuscript writing guidance, journal credibility evaluation, ethics safeguards, and mentor
          connections for publication readiness. Note: ScholarShare provides educational guidance and cannot guarantee
          journal acceptance or third-party indexing.
        </p>
      </div>

      {/* 10-Step Research Roadmap */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-slate-900">The 10-Step Research & Publication Roadmap</h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {RESEARCH_ROADMAP_STEPS.map((st) => (
            <div key={st.step} className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/50">
              <div className="font-mono text-xs font-semibold text-indigo-800">Step {st.step}</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">{st.title}</div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{st.summary}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Interactive Journal Credibility Evaluation Checklist */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">Journal Credibility Checklist</h2>
            <span className="font-mono text-xs font-semibold tabular-nums text-indigo-800">
              {journalScore} / {JOURNAL_CHECKS.length} verified
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Verify each criterion directly on the target journal&apos;s publisher page and official indexing databases
            before submitting your manuscript.
          </p>

          <div className="mt-4 space-y-2.5">
            {JOURNAL_CHECKS.map((item) => {
              const checked = checkedJournal.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(checkedJournal, setCheckedJournal, item.id)}
                  className="flex w-full items-start gap-2.5 rounded-lg border border-slate-200 p-3 text-left hover:bg-slate-50 cursor-pointer"
                >
                  {checked ? (
                    <CheckSquare className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <span className="text-xs text-slate-700 leading-relaxed">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <strong>Predatory Journal Warning Signs:</strong> Unsolicited mass emails promising rapid publication,
              fake impact factor metrics (&ldquo;GIF&rdquo;, &ldquo;SJIF&rdquo;), hidden submission fees revealed only
              after acceptance, or editorial boards with non-responsive academic emails.
            </div>
          </div>
        </section>

        {/* Manuscript Submission Workflow & Ethics */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">Pre-Submission Workflow Checklist</h2>
            <div className="mt-3 space-y-2">
              {WORKFLOW_CHECKLIST.map((label, idx) => {
                const key = String(idx);
                const checked = checkedWorkflow.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleItem(checkedWorkflow, setCheckedWorkflow, key)}
                    className="flex w-full items-start gap-2.5 rounded-lg border border-slate-100 p-2.5 text-left hover:bg-slate-50 cursor-pointer"
                  >
                    {checked ? (
                      <CheckSquare className="h-4 w-4 text-indigo-800 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <span className="text-xs text-slate-700">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">Publication Ethics & Plagiarism Safeguards</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600 leading-relaxed">
              <li>• Never submit the same manuscript simultaneously to multiple peer-reviewed journals.</li>
              <li>• Cite all datasets, codebases, and prior benchmarks using accurate DOIs and licenses.</li>
              <li>• Avoid salami-slicing, image manipulation, and unverified LLM-generated citations.</li>
            </ul>
          </div>
        </section>
      </div>

      {/* Scholars Offering Publication Mentorship */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Scholars Offering Publication Mentorship
            </h2>
            <p className="text-xs text-slate-500">
              Connect with experienced authors for manuscript structure feedback, journal selection, and rebuttal review.
            </p>
          </div>
          <Link to="/find-scholars" className="text-xs font-medium text-indigo-800 hover:underline">
            Browse all mentors →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {mentors.map((m) => (
            <div key={m.id} className="rounded-lg border border-slate-200 p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Link to={`/scholars/${m.id}`} className="text-sm font-semibold text-slate-900 hover:text-indigo-800">
                    {m.full_name}
                  </Link>
                  {m.verification_status === 'verified' && (
                    <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{m.institution}</div>
                <ul className="mt-3 space-y-1 text-xs text-slate-700">
                  {m.mentorship_services.slice(0, 3).map((srv) => (
                    <li key={srv}>• {srv}</li>
                  ))}
                </ul>
              </div>
              <Link
                to={`/scholars/${m.id}`}
                className="mt-4 inline-block text-xs font-medium text-indigo-800 hover:underline"
              >
                Request Publication Guidance →
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );

  if (user) {
    return <AppShell breadcrumb="Publishing / Publish Your Research">{content}</AppShell>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl px-6 py-8 flex-1">{content}</main>
    </div>
  );
}
