import { useState } from 'react';
import { ShieldCheck, Clock, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { useAuth } from '../context/AuthContext';

export default function UserProfilePage() {
  const { user, refreshUser, apiFetch } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [institution, setInstitution] = useState(user?.institution || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [bio, setBio] = useState(user?.bio || '');

  // Student fields
  const [degree, setDegree] = useState(user?.student_profile?.degree || '');
  const [graduationYear, setGraduationYear] = useState(user?.student_profile?.graduation_year || '');
  const [skillsText, setSkillsText] = useState((user?.student_profile?.skills || []).join(', '));
  const [interestsText, setInterestsText] = useState((user?.student_profile?.research_interests || []).join(', '));
  const [currentTopic, setCurrentTopic] = useState(user?.student_profile?.current_research_topic || '');

  // Scholar fields
  const [designation, setDesignation] = useState(user?.scholar_profile?.designation || '');
  const [qualifications, setQualifications] = useState(user?.scholar_profile?.qualifications || '');
  const [domainsText, setDomainsText] = useState((user?.scholar_profile?.research_domains || []).join(', '));
  const [specsText, setSpecsText] = useState((user?.scholar_profile?.specializations || []).join(', '));
  const [methodsText, setMethodsText] = useState((user?.scholar_profile?.methodologies || []).join(', '));
  const [yearsExp, setYearsExp] = useState(user?.scholar_profile?.years_experience || 0);
  const [mentorshipAvailable, setMentorshipAvailable] = useState(
    user?.scholar_profile?.mentorship_available ?? true
  );
  const [servicesText, setServicesText] = useState((user?.scholar_profile?.mentorship_services || []).join(', '));
  const [slotsText, setSlotsText] = useState((user?.scholar_profile?.availability_slots || []).join(', '));
  const [orcidUrl, setOrcidUrl] = useState(user?.scholar_profile?.orcid_url || '');

  // Add publication
  const [pubTitle, setPubTitle] = useState('');
  const [pubJournal, setPubJournal] = useState('');
  const [pubDate, setPubDate] = useState('');
  const [pubDoi, setPubDoi] = useState('');
  const [pubCitations, setPubCitations] = useState(0);

  // Verification submission
  const [verSummary, setVerSummary] = useState('');
  const [verEvidence, setVerEvidence] = useState('');
  const [verOrcid, setVerOrcid] = useState('');
  const [notice, setNotice] = useState('');

  const splitCsv = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    const res = await apiFetch('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({
        full_name: fullName,
        institution,
        department,
        bio,
        degree,
        graduation_year: graduationYear,
        skills: splitCsv(skillsText),
        research_interests: splitCsv(interestsText),
        current_research_topic: currentTopic,
        designation,
        qualifications,
        research_domains: splitCsv(domainsText),
        specializations: splitCsv(specsText),
        methodologies: splitCsv(methodsText),
        years_experience: yearsExp,
        mentorship_available: mentorshipAvailable,
        mentorship_services: splitCsv(servicesText),
        availability_slots: splitCsv(slotsText),
        orcid_url: orcidUrl,
      }),
    });
    if (res.ok) {
      await refreshUser();
      setNotice('Profile saved successfully.');
    }
  }

  async function addPublication(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch('/api/scholars/publications', {
      method: 'POST',
      body: JSON.stringify({
        title: pubTitle,
        journal_name: pubJournal,
        publication_date: pubDate,
        doi: pubDoi,
        citation_count: pubCitations,
      }),
    });
    if (res.ok) {
      setPubTitle('');
      setPubJournal('');
      setPubDate('');
      setPubDoi('');
      setPubCitations(0);
      await refreshUser();
    }
  }

  async function deletePublication(id: number) {
    await apiFetch(`/api/scholars/publications/${id}`, { method: 'DELETE' });
    await refreshUser();
  }

  async function submitVerification(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch('/api/scholars/verification-request', {
      method: 'POST',
      body: JSON.stringify({
        credential_summary: verSummary,
        evidence_url: verEvidence,
        orcid_id: verOrcid,
        institution_email: user?.email,
      }),
    });
    if (res.ok) {
      setVerSummary('');
      setVerEvidence('');
      await refreshUser();
      setNotice('Verification request submitted to platform administrators.');
    }
  }

  return (
    <AppShell breadcrumb="Account / My Profile">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 flex items-center gap-5">
          <Avatar src={user?.avatar_url} name={user?.full_name || 'User'} size="xl" />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-slate-900">{user?.full_name}</h1>
              {user?.role === 'scholar' && (
                user.scholar_profile?.verification_status === 'verified' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <ShieldCheck className="h-4 w-4" /> Verified Scholar
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                    <Clock className="h-3.5 w-3.5" />
                    {user.scholar_profile?.verification_status === 'pending'
                      ? 'Verification Pending'
                      : 'Unverified / Self-Reported'}
                  </span>
                )
              )}
            </div>
            <p className="text-sm text-slate-600 capitalize">{user?.role} · {user?.institution}</p>
            <p className="text-xs text-slate-500 mt-0.5">{user?.email}</p>
          </div>
        </div>

        {notice && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            {notice}
          </div>
        )}

        <form onSubmit={saveProfile} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">Profile Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Institution</label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Department</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Academic Biography</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          {user?.role === 'student' && (
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Degree Program</label>
                  <input
                    type="text"
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Graduation Year</label>
                  <input
                    type="text"
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Current Research Topic</label>
                <input
                  type="text"
                  value={currentTopic}
                  onChange={(e) => setCurrentTopic(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Research Interests (comma-separated)</label>
                <input
                  type="text"
                  value={interestsText}
                  onChange={(e) => setInterestsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Skills (comma-separated)</label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {user?.role === 'scholar' && (
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Designation</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Years Experience</label>
                  <input
                    type="number"
                    min={0}
                    value={yearsExp}
                    onChange={(e) => setYearsExp(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Qualifications</label>
                <input
                  type="text"
                  value={qualifications}
                  onChange={(e) => setQualifications(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Research Domains</label>
                <input
                  type="text"
                  value={domainsText}
                  onChange={(e) => setDomainsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Specializations</label>
                <input
                  type="text"
                  value={specsText}
                  onChange={(e) => setSpecsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Methodologies</label>
                <input
                  type="text"
                  value={methodsText}
                  onChange={(e) => setMethodsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Mentorship Services Offered</label>
                <input
                  type="text"
                  value={servicesText}
                  onChange={(e) => setServicesText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Availability Slots (UTC)</label>
                  <input
                    type="text"
                    value={slotsText}
                    onChange={(e) => setSlotsText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">ORCID Profile URL</label>
                  <input
                    type="url"
                    value={orcidUrl}
                    onChange={(e) => setOrcidUrl(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={mentorshipAvailable}
                  onChange={(e) => setMentorshipAvailable(e.target.checked)}
                />
                Available for new mentorship requests
              </label>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-indigo-900 px-5 py-2 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer"
            >
              Save Profile Changes
            </button>
          </div>
        </form>

        {user?.role === 'scholar' && (
          <>
            {/* Publications Manager */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-900">Published Research Papers</h2>
              <form onSubmit={addPublication} className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
                <input
                  type="text"
                  required
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  placeholder="Paper Title"
                  className="sm:col-span-6 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={pubJournal}
                  onChange={(e) => setPubJournal(e.target.value)}
                  placeholder="Journal / Conference"
                  className="sm:col-span-4 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  required
                  value={pubDate}
                  onChange={(e) => setPubDate(e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  value={pubDoi}
                  onChange={(e) => setPubDoi(e.target.value)}
                  placeholder="DOI (e.g. 10.1109/...)"
                  className="sm:col-span-5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  value={pubCitations}
                  onChange={(e) => setPubCitations(Number(e.target.value))}
                  placeholder="Citations"
                  className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="sm:col-span-4 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Publication
                </button>
              </form>

              <div className="divide-y divide-slate-100">
                {(user.publications || []).map((p) => (
                  <div key={p.id} className="py-3 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{p.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {p.journal_name} · {p.publication_date} · {p.citation_count} citations ·{' '}
                        {p.is_verified ? 'Verified' : 'Self-Reported'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deletePublication(p.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Verification Submission */}
            {user.scholar_profile?.verification_status !== 'verified' && (
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-slate-900">Apply for Scholar Verification</h2>
                <p className="mt-1 text-xs text-slate-600">
                  Submit your institutional credentials and ORCID / Google Scholar evidence for administrator review.
                </p>
                <form onSubmit={submitVerification} className="mt-4 space-y-3">
                  <textarea
                    rows={2}
                    required
                    value={verSummary}
                    onChange={(e) => setVerSummary(e.target.value)}
                    placeholder="Summarize your Ph.D./faculty appointment and peer-reviewed publication record..."
                    className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="url"
                      value={verEvidence}
                      onChange={(e) => setVerEvidence(e.target.value)}
                      placeholder="Faculty Directory or Publication URL"
                      className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={verOrcid}
                      onChange={(e) => setVerOrcid(e.target.value)}
                      placeholder="ORCID iD (e.g. 0000-0002-...)"
                      className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white cursor-pointer"
                  >
                    Submit for Admin Verification
                  </button>
                </form>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
