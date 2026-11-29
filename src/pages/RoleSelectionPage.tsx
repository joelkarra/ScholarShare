import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PublicHeader } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export default function RoleSelectionPage() {
  const { user, apiFetch, loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<'student' | 'scholar'>(
    user?.role === 'scholar' ? 'scholar' : 'student'
  );
  const [institution, setInstitution] = useState(user?.institution || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [bio, setBio] = useState(user?.bio || '');

  // Student fields
  const [degree, setDegree] = useState('M.S. in Computer Science');
  const [graduationYear, setGraduationYear] = useState('2027');
  const [skillsText, setSkillsText] = useState('Python, Data Analysis, Literature Review');
  const [interestsText, setInterestsText] = useState('Machine Learning, Healthcare, Deep Learning');
  const [currentTopic, setCurrentTopic] = useState('');

  // Scholar fields
  const [designation, setDesignation] = useState('Assistant Professor');
  const [qualifications, setQualifications] = useState('Ph.D.');
  const [domainsText, setDomainsText] = useState('Machine Learning, Healthcare');
  const [specializationsText, setSpecializationsText] = useState('Deep Learning, Clinical AI');
  const [methodologiesText, setMethodologiesText] = useState('Experimental Benchmarking, Systematic Review');
  const [yearsExperience, setYearsExperience] = useState(5);
  const [mentorshipAvailable, setMentorshipAvailable] = useState(true);
  const [orcidUrl, setOrcidUrl] = useState('');
  const [slotsText, setSlotsText] = useState('Tue 14:00 - 15:00 UTC, Thu 16:00 - 17:00 UTC');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const splitCsv = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch('/api/auth/role-onboarding', {
        method: 'POST',
        body: JSON.stringify({
          role,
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
          specializations: splitCsv(specializationsText),
          methodologies: splitCsv(methodologiesText),
          years_experience: yearsExperience,
          mentorship_available: mentorshipAvailable,
          mentorship_services: ['Research Methodology Design', 'Paper Writing & Review'],
          orcid_url: orcidUrl,
          availability_slots: splitCsv(slotsText),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save role setup.');
        return;
      }
      loginWithToken(data.token, data.user);
      navigate(role === 'scholar' ? '/dashboard/scholar' : '/dashboard/student');
    } catch {
      setError('Network error saving profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />

      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Academic Role & Research Profile</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure your role and research profile so ScholarShare can match relevant scholars, resources, and projects.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="mt-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setRole('student')}
                className={`rounded-xl border p-4 text-left cursor-pointer transition-colors ${
                  role === 'student' ? 'border-indigo-700 bg-indigo-50/60' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">Student / Beginner Researcher</div>
                <p className="mt-1 text-xs text-slate-600">
                  Discover verified mentors, share study materials, and collaborate on research projects.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setRole('scholar')}
                className={`rounded-xl border p-4 text-left cursor-pointer transition-colors ${
                  role === 'scholar' ? 'border-indigo-700 bg-indigo-50/60' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">Scholar / Experienced Researcher</div>
                <p className="mt-1 text-xs text-slate-600">
                  Showcase verified publications, mentor students, and lead multi-institution studies.
                </p>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Institution</label>
                <input
                  type="text"
                  required
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                />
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
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Academic Biography</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Summarize your research background and goals..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            {role === 'student' ? (
              <div className="space-y-4 border-t border-slate-100 pt-5">
                <h2 className="text-sm font-semibold text-slate-900">Student Researcher Details</h2>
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
                    <label className="block text-xs font-medium text-slate-700">Expected Graduation Year</label>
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
                    placeholder="e.g. Machine Learning in Healthcare"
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
                  <label className="block text-xs font-medium text-slate-700">Technical Skills (comma-separated)</label>
                  <input
                    type="text"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4 border-t border-slate-100 pt-5">
                <h2 className="text-sm font-semibold text-slate-900">Scholar & Mentorship Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700">Academic Designation</label>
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
                      value={yearsExperience}
                      onChange={(e) => setYearsExperience(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Academic Qualifications</label>
                  <input
                    type="text"
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="Ph.D. Computer Science, M.S. Statistics"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Research Domains (comma-separated)</label>
                  <input
                    type="text"
                    value={domainsText}
                    onChange={(e) => setDomainsText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Specializations (comma-separated)</label>
                  <input
                    type="text"
                    value={specializationsText}
                    onChange={(e) => setSpecializationsText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Research Methodologies</label>
                  <input
                    type="text"
                    value={methodologiesText}
                    onChange={(e) => setMethodologiesText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">ORCID Profile URL (Optional)</label>
                    <input
                      type="url"
                      value={orcidUrl}
                      onChange={(e) => setOrcidUrl(e.target.value)}
                      placeholder="https://orcid.org/0000-0000-0000-0000"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Mentorship Availability Slots</label>
                    <input
                      type="text"
                      value={slotsText}
                      onChange={(e) => setSlotsText(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={mentorshipAvailable}
                    onChange={(e) => setMentorshipAvailable(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Currently open to mentoring students and early-career researchers
                </label>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 cursor-pointer"
              >
                {saving ? 'Saving Profile...' : 'Save & Enter Workspace'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
