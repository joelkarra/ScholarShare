import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, BookOpen, FolderKanban, Compass } from 'lucide-react';
import { PublicHeader, PublicFooter } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import type { MatchedScholar } from '../types';

interface PublicSummary {
  stats: {
    verified_scholars: number;
    public_resources: number;
    active_projects: number;
    indexed_publications: number;
  };
  featured_scholars: MatchedScholar[];
  featured_resources: Array<{
    id: number;
    title: string;
    category: string;
    subject: string;
    author_name: string;
    downloads_count: number;
    license_type: string;
  }>;
}

export default function LandingPage() {
  const [summary, setSummary] = useState<PublicSummary | null>(null);

  useEffect(() => {
    fetch('/api/public/summary')
      .then((r) => r.json())
      .then((d) => setSummary(d))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero Split */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-medium text-indigo-800">
                  Academic Research Collaboration & Mentorship
                </p>
                <h1
                  className="mt-3 font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
                >
                  Share Knowledge. Connect with Scholars. Collaborate. Research. Publish.
                </h1>
                <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
                  ScholarShare brings students, experienced researchers, and verified faculty mentors into one
                  structured academic ecosystem—matching your research topic with published scholars, peer-shared
                  datasets, and end-to-end project workspaces.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    to="/find-scholars"
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-900 px-6 py-3 text-sm font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Find Your Research Mentor
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/resources"
                    className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Browse Resource Library
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[320px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    src="/src/assets/images/hero_research_library_1795885276751.jpg"
                    alt="University research library and collaborative commons"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Full-width 4-column live KPI strip below hero */}
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-slate-200 pt-8">
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {summary?.stats.verified_scholars ?? 3}
                </div>
                <div className="mt-1 text-xs text-slate-500">Verified Faculty & Research Mentors</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {summary?.stats.indexed_publications ?? 5}
                </div>
                <div className="mt-1 text-xs text-slate-500">Peer-Reviewed Scholar Publications</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {summary?.stats.public_resources ?? 6}
                </div>
                <div className="mt-1 text-xs text-slate-500">Open-Access Papers, Datasets & Notes</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {summary?.stats.active_projects ?? 1}
                </div>
                <div className="mt-1 text-xs text-slate-500">Active Collaborative Research Projects</div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities Asymmetric Bento */}
        <section className="mx-auto max-w-7xl px-6 py-16">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Built for rigorous academic discovery and co-authorship
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every module distinguishes verified academic credentials from self-reported records and enforces strict
              licensing and access permissions.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-indigo-800">
                  <ShieldCheck className="h-4 w-4" />
                  <span>01. Topic-Driven Scholar Matching</span>
                </div>
                <h3 className="mt-3 font-display text-xl font-semibold text-slate-900">
                  Match with researchers published in your exact problem domain
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
                  Enter a topic such as &ldquo;Machine Learning in Healthcare&rdquo; to rank mentors by domain
                  alignment, published journal history, research methodology, and live mentorship slot availability—with
                  transparent matching reasons for every recommendation.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">Verified ORCID & DOI records clearly labeled</span>
                <Link to="/find-scholars" className="text-xs font-medium text-indigo-800 hover:underline">
                  Explore Find Mentors →
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-indigo-800">
                  <BookOpen className="h-4 w-4" />
                  <span>02. Licensed Resource Library</span>
                </div>
                <h3 className="mt-3 font-display text-xl font-semibold text-slate-900">
                  Inline PDF preview & version control
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Share lecture notes, datasets, preprints, and study guides across 11 academic categories with public,
                  private, or collaborator-restricted access controls.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-100">
                <Link to="/resources" className="text-xs font-medium text-indigo-800 hover:underline">
                  Browse 11 categories →
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-indigo-800">
                  <FolderKanban className="h-4 w-4" />
                  <span>03. Research Workspace</span>
                </div>
                <h3 className="mt-3 font-display text-xl font-semibold text-slate-900">
                  10-step research roadmap & team tasks
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Coordinate objectives, milestones, research notes, and shared literature from topic selection through
                  journal revision.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-slate-100">
                <Link to="/register" className="text-xs font-medium text-indigo-800 hover:underline">
                  Start a research project →
                </Link>
              </div>
            </div>

            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-8 grid grid-cols-1 sm:grid-cols-2 gap-6 items-stretch">
              <div className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-indigo-800">
                    <Compass className="h-4 w-4" />
                    <span>04. Publish Your Research</span>
                  </div>
                  <h3 className="mt-3 font-display text-xl font-semibold text-slate-900">
                    Journal credibility evaluation & manuscript mentorship
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Evaluate target journals for peer-review standards and predatory warning signs, check formatting
                    readiness, and connect with mentors for paper review.
                  </p>
                </div>
                <div className="mt-5">
                  <Link to="/publish" className="text-xs font-medium text-indigo-800 hover:underline">
                    Open Publication Guide →
                  </Link>
                </div>
              </div>
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100 min-h-[180px]">
                <img
                  src="/src/assets/images/feature_scholar_mentorship_1795885277209.jpg"
                  alt="Senior scholar mentoring a graduate researcher over scientific manuscripts"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Live Featured Scholars & Open Resources */}
        <section className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">Active Mentors & Open Materials</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Live profiles and peer-shared documents currently available on ScholarShare.
                </p>
              </div>
              <Link to="/find-scholars" className="text-sm font-medium text-indigo-800 hover:underline">
                View all mentors →
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
              {(summary?.featured_scholars || []).map((scholar) => (
                <Link
                  key={scholar.id}
                  to={`/scholars/${scholar.id}`}
                  className="rounded-xl border border-slate-200 p-5 hover:border-slate-300 transition-colors bg-white"
                >
                  <div className="flex items-center gap-3">
                    <Avatar src={scholar.avatar_url} name={scholar.full_name} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{scholar.full_name}</div>
                      <div className="text-xs text-slate-500 truncate">{scholar.designation}</div>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-600">{scholar.institution}</p>
                  <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
                    {scholar.years_experience} yrs exp · {scholar.publications_count} papers · {scholar.total_citations} citations
                  </div>
                </Link>
              ))}
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {(summary?.featured_resources || []).map((res) => (
                <Link
                  key={res.id}
                  to="/resources"
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 hover:border-slate-300 transition-colors"
                >
                  <div className="text-xs font-medium text-indigo-800">{res.category}</div>
                  <h3 className="mt-1.5 text-sm font-semibold text-slate-900 line-clamp-2">{res.title}</h3>
                  <div className="mt-3 text-xs text-slate-500 tabular-nums">
                    {res.author_name} · {res.downloads_count} downloads · {res.license_type}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
