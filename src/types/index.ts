export type UserRole = 'student' | 'scholar' | 'admin';

export interface StudentProfile {
  degree: string;
  graduation_year: string;
  skills: string[];
  research_interests: string[];
  current_research_topic: string;
}

export interface ScholarPublication {
  id: number;
  scholar_id: number;
  title: string;
  journal_name: string;
  publication_date: string;
  doi: string;
  publication_url: string;
  citation_count: number;
  keywords: string[];
  abstract: string;
  is_verified: number;
}

export interface ScholarProfile {
  designation: string;
  qualifications: string;
  research_domains: string[];
  specializations: string[];
  methodologies: string[];
  years_experience: number;
  verification_status: 'unverified' | 'pending' | 'verified';
  mentorship_available: boolean;
  mentorship_capacity: number;
  mentorship_services: string[];
  collaboration_interests: string[];
  orcid_url: string;
  google_scholar_url: string;
  availability_slots: string[];
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url: string;
  institution: string;
  department: string;
  bio: string;
  status: string;
  created_at: string;
  student_profile?: StudentProfile;
  scholar_profile?: ScholarProfile;
  publications?: ScholarPublication[];
}

export interface MatchedScholar {
  id: number;
  full_name: string;
  email: string;
  avatar_url: string;
  institution: string;
  department: string;
  bio: string;
  designation: string;
  qualifications: string;
  research_domains: string[];
  specializations: string[];
  methodologies: string[];
  years_experience: number;
  verification_status: 'unverified' | 'pending' | 'verified';
  mentorship_available: boolean;
  mentorship_capacity: number;
  mentorship_services: string[];
  collaboration_interests: string[];
  orcid_url: string;
  google_scholar_url: string;
  availability_slots: string[];
  publications_count: number;
  total_citations: number;
  selected_publications: Array<{
    id: number;
    title: string;
    journal_name: string;
    publication_date: string;
    doi: string;
    citation_count: number;
    is_verified: number;
  }>;
  avg_rating: number | null;
  reviews_count: number;
  relevance_score: number;
  matched_reasons: string[];
}

export interface ResourceVersion {
  id: number;
  version_number: string;
  changelog: string;
  file_name: string;
  file_size: number;
  created_at: string;
}

export interface Resource {
  id: number;
  uploader_id: number;
  uploader_name: string;
  uploader_institution?: string;
  uploader_role?: string;
  title: string;
  description: string;
  category: string;
  subject: string;
  tags: string[];
  author_name: string;
  file_name: string;
  file_type: string;
  file_size: number;
  access_permission: 'public' | 'private' | 'restricted';
  allowed_user_ids: number[];
  license_type: string;
  version: string;
  downloads_count: number;
  likes_count: number;
  is_bookmarked?: boolean;
  user_rating?: number | null;
  avg_rating?: number | null;
  ratings_count?: number;
  comments_count?: number;
  versions?: ResourceVersion[];
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  type: string;
  title: string;
  body: string;
  link: string;
  is_read: number;
  created_at: string;
}

export interface ResearchProject {
  id: number;
  owner_id: number;
  owner_name: string;
  title: string;
  abstract: string;
  domain: string;
  objectives: string[];
  status: string;
  roadmap_step: number;
  deadline: string;
  my_membership_status?: string;
  role_in_project?: string;
  members_count?: number;
  tasks_total?: number;
  tasks_done?: number;
  created_at: string;
}

export const RESEARCH_ROADMAP_STEPS = [
  { step: 1, title: 'Topic Selection', summary: 'Define a clear, tractable research question aligned with your domain.' },
  { step: 2, title: 'Literature Review', summary: 'Synthesize peer-reviewed benchmarks and baseline methodologies.' },
  { step: 3, title: 'Research Gap Identification', summary: 'Isolate verifiable limitations or unaddressed cohorts in prior work.' },
  { step: 4, title: 'Problem Statement', summary: 'Formalize hypotheses, scope boundaries, and success criteria.' },
  { step: 5, title: 'Methodology Selection', summary: 'Design reproducible architecture, statistical tests, and controls.' },
  { step: 6, title: 'Experimentation', summary: 'Execute controlled trials, ablations, and robustness checks.' },
  { step: 7, title: 'Results and Analysis', summary: 'Compute confidence intervals, error analysis, and comparative tables.' },
  { step: 8, title: 'Paper Writing', summary: 'Structure manuscript narrative, figures, and ethics disclosures.' },
  { step: 9, title: 'Journal Selection', summary: 'Verify peer-review rigor, scope fit, and open-access policies.' },
  { step: 10, title: 'Submission and Revision', summary: 'Respond systematically to reviewer critiques with traceable edits.' },
];
