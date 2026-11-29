import { Link } from 'react-router-dom';
import { ShieldCheck, Clock, FileText, ArrowUpRight, UserPlus, Check } from 'lucide-react';
import { Avatar } from './Avatar';
import type { MatchedScholar } from '../types';

interface ScholarCardProps {
  scholar: MatchedScholar;
  connectionStatus?: string | null;
  onConnect?: (scholarId: number) => void;
  connecting?: boolean;
}

export function ScholarCard({ scholar, connectionStatus, onConnect, connecting }: ScholarCardProps) {
  const isVerified = scholar.verification_status === 'verified';
  const isPending = scholar.verification_status === 'pending';

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors duration-150 hover:border-slate-300">
      <div>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <Avatar src={scholar.avatar_url} name={scholar.full_name} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  to={`/scholars/${scholar.id}`}
                  className="text-base font-semibold text-slate-900 hover:text-indigo-700 transition-colors truncate"
                >
                  {scholar.full_name}
                </Link>
                {isVerified ? (
                  <span
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"
                    title="Credentials and publications verified by administration"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    Verified Scholar
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 text-xs text-slate-500"
                    title="Profile details are self-reported"
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    {isPending ? 'Verification Pending' : 'Self-Reported'}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-700 font-medium truncate">{scholar.designation || 'Research Scholar'}</p>
              <p className="text-xs text-slate-500 truncate">{scholar.institution}</p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-xs font-mono tabular-nums font-medium text-indigo-700">
              {scholar.relevance_score}% match
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {scholar.mentorship_available ? 'Mentoring open' : 'Full capacity'}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums border-t border-slate-100 pt-3">
          <span>{scholar.years_experience} yrs research</span>
          <span aria-hidden="true">·</span>
          <span>{scholar.publications_count} publications</span>
          <span aria-hidden="true">·</span>
          <span>{scholar.total_citations} citations</span>
          {scholar.avg_rating !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span>{scholar.avg_rating}/5 ({scholar.reviews_count} reviews)</span>
            </>
          )}
        </div>

        <div className="mt-3">
          <div className="text-xs font-medium text-slate-500">Research domains</div>
          <p className="mt-1 text-sm text-slate-800 leading-relaxed">
            {scholar.research_domains.join(' · ') || 'General Research'}
          </p>
        </div>

        {scholar.matched_reasons.length > 0 && (
          <div className="mt-3 text-xs text-indigo-800 bg-indigo-50/70 rounded-lg px-3 py-2">
            Match basis: {scholar.matched_reasons.join(' · ')}
          </div>
        )}

        {scholar.selected_publications.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="text-xs font-medium text-slate-500 mb-1.5">Selected publication</div>
            <div className="flex items-start gap-2 text-xs text-slate-700">
              <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <p className="font-medium text-slate-800 line-clamp-2">{scholar.selected_publications[0].title}</p>
                <p className="text-slate-500 mt-0.5">
                  {scholar.selected_publications[0].journal_name} · {scholar.selected_publications[0].publication_date.slice(0, 4)}
                  {scholar.selected_publications[0].doi ? ` · DOI ${scholar.selected_publications[0].doi}` : ''}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <Link
          to={`/scholars/${scholar.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
        >
          View Full Profile
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>

        {onConnect && (
          connectionStatus === 'accepted' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-lg whitespace-nowrap shrink-0">
              <Check className="h-3.5 w-3.5" />
              Connected
            </span>
          ) : connectionStatus === 'pending' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg whitespace-nowrap shrink-0">
              Request Pending
            </span>
          ) : (
            <button
              type="button"
              disabled={connecting}
              onClick={() => onConnect(scholar.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-900 hover:bg-indigo-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {connecting ? 'Sending...' : 'Connect'}
            </button>
          )
        )}
      </div>
    </article>
  );
}
