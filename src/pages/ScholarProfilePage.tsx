import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, Clock, ExternalLink, Calendar, UserPlus, MessageSquare, Star } from 'lucide-react';
import { AppShell, PublicHeader } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';

export default function ScholarProfilePage() {
  const { id } = useParams();
  const { user, apiFetch } = useAuth();
  const [scholar, setScholar] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [mentorOpen, setMentorOpen] = useState(false);
  const [mentorTopic, setMentorTopic] = useState('');
  const [mentorStage, setMentorStage] = useState('Literature Review');
  const [mentorSlot, setMentorSlot] = useState('');
  const [mentorMsg, setMentorMsg] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/scholars/${id}`);
      if (res.ok) {
        const data = await res.json();
        setScholar(data.scholar);
        if (data.scholar?.availability_slots?.length) {
          setMentorSlot(data.scholar.availability_slots[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [id, apiFetch]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleConnect() {
    if (!user) {
      setStatusNotice('Sign in to send a connection request.');
      return;
    }
    const res = await apiFetch('/api/connections', {
      method: 'POST',
      body: JSON.stringify({
        receiver_id: scholar.id,
        message: 'Hello, I would like to connect regarding your research work.',
      }),
    });
    if (res.ok) {
      setStatusNotice('Connection request sent.');
      loadProfile();
    } else {
      const d = await res.json();
      setStatusNotice(d.error || 'Could not send request.');
    }
  }

  async function handleRequestMentorship(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch('/api/mentorships', {
      method: 'POST',
      body: JSON.stringify({
        scholar_id: scholar.id,
        topic: mentorTopic,
        research_stage: mentorStage,
        preferred_slot: mentorSlot,
        message: mentorMsg,
      }),
    });
    if (res.ok) {
      setStatusNotice('Mentorship request submitted to scholar.');
      setMentorOpen(false);
      setMentorTopic('');
      setMentorMsg('');
    } else {
      const d = await res.json();
      setStatusNotice(d.error || 'Failed to submit mentorship request.');
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setReviewNotice('');
    const res = await apiFetch(`/api/scholars/${scholar.id}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
    });
    const data = await res.json();
    if (res.ok) {
      setReviewComment('');
      setReviewNotice('Review recorded.');
      loadProfile();
    } else {
      setReviewNotice(data.error || 'Unable to submit review.');
    }
  }

  const body = loading ? (
    <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
      Loading academic profile...
    </div>
  ) : !scholar ? (
    <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-600">
      Scholar profile not found.
    </div>
  ) : (
    <div className="space-y-6">
      {statusNotice && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-900">
          {statusNotice}
        </div>
      )}

      {/* Profile Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            <Avatar src={scholar.avatar_url} name={scholar.full_name} size="xl" online={scholar.online} />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold text-slate-900">{scholar.full_name}</h1>
                {scholar.verification_status === 'verified' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <ShieldCheck className="h-4 w-4" />
                    Admin-Verified Credentials
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-4 w-4" />
                    {scholar.verification_status === 'pending' ? 'Verification Pending' : 'Self-Reported Profile'}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-slate-700">{scholar.designation}</p>
              <p className="text-sm text-slate-500">
                {scholar.institution}
                {scholar.department ? ` · ${scholar.department}` : ''}
              </p>
              <p className="mt-3 text-sm text-slate-700 max-w-2xl leading-relaxed">{scholar.bio}</p>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
                <span>{scholar.years_experience} years experience</span>
                <span>·</span>
                <span>{scholar.publications?.length || 0} published papers</span>
                <span>·</span>
                <span>{scholar.qualifications || 'Academic Qualifications Listed'}</span>
                {scholar.orcid_url && (
                  <>
                    <span>·</span>
                    <a
                      href={scholar.orcid_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-800 hover:underline"
                    >
                      ORCID <ExternalLink className="h-3 w-3" />
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>

          {user && user.id !== scholar.id && (
            <div className="flex flex-wrap md:flex-col gap-2.5 shrink-0">
              {scholar.mentorship_available && (
                <button
                  type="button"
                  onClick={() => setMentorOpen(!mentorOpen)}
                  className="rounded-lg bg-indigo-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer whitespace-nowrap"
                >
                  Request Mentorship
                </button>
              )}
              {scholar.connection_status === 'accepted' ? (
                <Link
                  to="/messages"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Message Scholar
                </Link>
              ) : scholar.connection_status === 'pending' ? (
                <span className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-center text-xs text-slate-600">
                  Connection Pending
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleConnect}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Connect
                </button>
              )}
            </div>
          )}
        </div>

        {mentorOpen && (
          <form onSubmit={handleRequestMentorship} className="mt-6 border-t border-slate-200 pt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <h2 className="text-sm font-semibold text-slate-900">Request Mentorship Session</h2>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Research Topic</label>
              <input
                type="text"
                required
                value={mentorTopic}
                onChange={(e) => setMentorTopic(e.target.value)}
                placeholder="e.g. Uncertainty calibration in radiology AI"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Current Research Stage</label>
              <select
                value={mentorStage}
                onChange={(e) => setMentorStage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option>Topic Selection</option>
                <option>Literature Review</option>
                <option>Methodology Selection</option>
                <option>Experimentation</option>
                <option>Paper Writing</option>
                <option>Journal Selection</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Preferred Availability Slot</label>
              <select
                value={mentorSlot}
                onChange={(e) => setMentorSlot(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {(scholar.availability_slots || []).map((slot: string) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
                <option value="Flexible / Async">Flexible / Async</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Goals & Guidance Needed</label>
              <input
                type="text"
                required
                value={mentorMsg}
                onChange={(e) => setMentorMsg(e.target.value)}
                placeholder="Briefly describe what guidance you need..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMentorOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer"
              >
                Send Mentorship Request
              </button>
            </div>
          </form>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Publications & Shared Resources */}
        <div className="lg:col-span-2 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900">Published Research Papers</h2>
            <p className="mt-1 text-xs text-slate-500">
              Verified records indicate administrator-checked publication evidence; unverified entries are self-reported.
            </p>
            <div className="mt-4 divide-y divide-slate-100">
              {(scholar.publications || []).length === 0 ? (
                <p className="py-4 text-sm text-slate-500">No publications listed yet.</p>
              ) : (
                scholar.publications.map((pub: any) => (
                  <div key={pub.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-sm font-semibold text-slate-900">{pub.title}</h3>
                      <span
                        className={`text-xs shrink-0 ${
                          pub.is_verified ? 'text-emerald-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        {pub.is_verified ? 'Verified Record' : 'Self-Reported'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 tabular-nums">
                      {pub.journal_name} · {pub.publication_date} · {pub.citation_count} citations
                      {pub.doi ? ` · DOI ${pub.doi}` : ''}
                    </div>
                    {pub.abstract && <p className="mt-2 text-xs text-slate-600 leading-relaxed">{pub.abstract}</p>}
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900">Reviews & Mentorship Feedback</h2>
            <p className="mt-1 text-xs text-slate-500">
              Only researchers with a recorded mentorship, connection, or project collaboration may submit reviews.
            </p>

            {scholar.can_review && (
              <form onSubmit={handleReviewSubmit} className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">Your rating</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setReviewRating(s)}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`h-4 w-4 ${s <= reviewRating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share constructive feedback on your mentorship or collaboration..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                {reviewNotice && <p className="text-xs text-indigo-800">{reviewNotice}</p>}
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  Submit Review
                </button>
              </form>
            )}

            <div className="mt-4 divide-y divide-slate-100">
              {(scholar.reviews || []).length === 0 ? (
                <p className="py-4 text-sm text-slate-500">No mentorship reviews recorded yet.</p>
              ) : (
                scholar.reviews.map((rev: any) => (
                  <div key={rev.id} className="py-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {rev.reviewer_name}{' '}
                        <span className="font-normal text-slate-500">· {rev.interaction_type}</span>
                      </span>
                      <span className="font-mono text-amber-700">{rev.rating}/5</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-700 leading-relaxed">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right: Domains, Services, Availability Calendar */}
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-500">Research Domains</h3>
              <p className="mt-1 text-sm text-slate-800">{scholar.research_domains.join(' · ')}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500">Specializations</h3>
              <p className="mt-1 text-sm text-slate-800">{scholar.specializations.join(' · ')}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500">Methodologies</h3>
              <p className="mt-1 text-sm text-slate-800">{scholar.methodologies.join(' · ')}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-500">Publication Mentorship Offered</h3>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                {(scholar.mentorship_services || []).map((srv: string) => (
                  <li key={srv}>• {srv}</li>
                ))}
              </ul>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Calendar className="h-4 w-4 text-indigo-800" />
              Availability Calendar
            </div>
            <p className="mt-1 text-xs text-slate-500">Weekly mentorship office-hour slots (UTC):</p>
            <ul className="mt-3 space-y-2">
              {(scholar.availability_slots || []).length === 0 ? (
                <li className="text-xs text-slate-500">No fixed slots listed.</li>
              ) : (
                scholar.availability_slots.map((slot: string) => (
                  <li
                    key={slot}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 font-mono"
                  >
                    <span>{slot}</span>
                    {user && scholar.mentorship_available && (
                      <button
                        type="button"
                        onClick={() => {
                          setMentorSlot(slot);
                          setMentorOpen(true);
                        }}
                        className="font-sans font-medium text-indigo-800 hover:underline cursor-pointer"
                      >
                        Request
                      </button>
                    )}
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );

  if (user) {
    return <AppShell breadcrumb={`Scholars / ${scholar?.full_name || 'Profile'}`}>{body}</AppShell>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl px-6 py-8 flex-1">{body}</main>
    </div>
  );
}
