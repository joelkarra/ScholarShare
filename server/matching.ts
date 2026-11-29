import { db } from './db.ts';

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

const DOMAIN_EXPANSIONS: Record<string, string[]> = {
  healthcare: ['medical', 'clinical', 'radiology', 'biomedical', 'medicine', 'patient', 'genomics', 'bioinformatics'],
  'machine learning': ['deep learning', 'neural', 'ai', 'artificial intelligence', 'transformers', 'vision', 'classification'],
  'medical image': ['radiology', 'segmentation', 'mri', 'x-ray', 'radiograph', 'vision'],
  'distributed systems': ['consensus', 'cryptography', 'federated', 'fault-tolerant', 'edge'],
  bioinformatics: ['genomics', 'pharmacogenomics', 'computational biology', 'graph neural'],
};

export interface MatchedScholarResult {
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

export function matchScholars(filters: {
  topic?: string;
  domain?: string;
  keywords?: string;
  methodology?: string;
  qualification?: string;
  minExperience?: number;
  minPublications?: number;
  onlyAvailable?: boolean;
  onlyVerified?: boolean;
  sortBy?: string;
}): MatchedScholarResult[] {
  const rows = db
    .prepare(
      `
      SELECT u.id, u.full_name, u.email, u.avatar_url, u.institution, u.department, u.bio,
             sp.designation, sp.qualifications, sp.research_domains_json, sp.specializations_json,
             sp.methodologies_json, sp.years_experience, sp.verification_status,
             sp.mentorship_available, sp.mentorship_capacity, sp.mentorship_services_json,
             sp.collaboration_interests_json, sp.orcid_url, sp.google_scholar_url, sp.availability_slots_json
      FROM users u
      JOIN scholar_profiles sp ON sp.user_id = u.id
      WHERE u.role = 'scholar' AND u.status = 'active'
    `
    )
    .all() as any[];

  const rawQuery = [filters.topic, filters.domain, filters.keywords].filter(Boolean).join(' ').trim();
  const baseTokens = tokenize(rawQuery);
  const expandedTokens = new Set<string>(baseTokens);
  for (const [key, syns] of Object.entries(DOMAIN_EXPANSIONS)) {
    if (rawQuery.toLowerCase().includes(key)) {
      for (const s of syns) {
        for (const t of tokenize(s)) expandedTokens.add(t);
      }
    }
  }

  const results: MatchedScholarResult[] = [];

  for (const row of rows) {
    const domains = parseJsonArray(row.research_domains_json);
    const specializations = parseJsonArray(row.specializations_json);
    const methodologies = parseJsonArray(row.methodologies_json);
    const mentorshipServices = parseJsonArray(row.mentorship_services_json);
    const collabInterests = parseJsonArray(row.collaboration_interests_json);
    const slots = parseJsonArray(row.availability_slots_json);

    const pubs = db
      .prepare(
        `SELECT id, title, journal_name, publication_date, doi, citation_count, keywords_json, is_verified
         FROM scholar_publications WHERE scholar_id = ? ORDER BY publication_date DESC`
      )
      .all(row.id) as any[];

    const reviewAgg = db
      .prepare(`SELECT AVG(rating) as avg_rating, COUNT(*) as cnt FROM scholar_reviews WHERE scholar_id = ?`)
      .get(row.id) as { avg_rating: number | null; cnt: number };

    const pubsCount = pubs.length;
    const totalCitations = pubs.reduce((acc, p) => acc + (Number(p.citation_count) || 0), 0);

    // Apply hard filters
    if (filters.minExperience && Number(row.years_experience) < filters.minExperience) continue;
    if (filters.minPublications && pubsCount < filters.minPublications) continue;
    if (filters.onlyAvailable && !row.mentorship_available) continue;
    if (filters.onlyVerified && row.verification_status !== 'verified') continue;
    if (
      filters.methodology &&
      !methodologies.some((m) => m.toLowerCase().includes(filters.methodology!.toLowerCase()))
    ) {
      continue;
    }
    if (
      filters.qualification &&
      !String(row.qualifications || '').toLowerCase().includes(filters.qualification.toLowerCase())
    ) {
      continue;
    }
    if (
      filters.domain &&
      filters.domain !== 'All' &&
      !domains.some((d) => d.toLowerCase().includes(filters.domain!.toLowerCase())) &&
      !specializations.some((s) => s.toLowerCase().includes(filters.domain!.toLowerCase()))
    ) {
      continue;
    }

    // Transparent weighted relevance scoring
    let score = 0;
    const matchedReasons: string[] = [];

    if (expandedTokens.size > 0) {
      const domainMatches = new Set<string>();
      for (const d of domains) {
        const dLower = d.toLowerCase();
        for (const t of expandedTokens) {
          if (dLower.includes(t)) domainMatches.add(d);
        }
      }
      if (domainMatches.size > 0) {
        score += Math.min(35, domainMatches.size * 14);
        matchedReasons.push(`Domain match: ${Array.from(domainMatches).slice(0, 3).join(', ')}`);
      }

      const specMatches = new Set<string>();
      for (const s of specializations) {
        const sLower = s.toLowerCase();
        for (const t of expandedTokens) {
          if (sLower.includes(t)) specMatches.add(s);
        }
      }
      if (specMatches.size > 0) {
        score += Math.min(25, specMatches.size * 10);
        matchedReasons.push(`Specialization: ${Array.from(specMatches).slice(0, 2).join(', ')}`);
      }

      let pubMatchCount = 0;
      for (const p of pubs) {
        const hay = `${p.title} ${p.journal_name} ${p.keywords_json}`.toLowerCase();
        const hit = Array.from(expandedTokens).some((t) => hay.includes(t));
        if (hit) pubMatchCount++;
      }
      if (pubMatchCount > 0) {
        score += Math.min(20, pubMatchCount * 10);
        matchedReasons.push(`${pubMatchCount} related publication${pubMatchCount > 1 ? 's' : ''}`);
      }
    } else {
      score += 30;
    }

    // Experience & publication depth (real stored numbers)
    score += Math.min(10, Math.floor(Number(row.years_experience || 0) / 2));
    score += Math.min(10, pubsCount * 3);

    if (row.mentorship_available) {
      score += 10;
      matchedReasons.push('Available for mentorship');
    }
    if (row.verification_status === 'verified') {
      score += 5;
    }

    if (expandedTokens.size > 0 && matchedReasons.length === 0 && rawQuery.length > 0) {
      // Check bio fallback
      const bioLower = `${row.bio} ${row.department}`.toLowerCase();
      if (!Array.from(expandedTokens).some((t) => bioLower.includes(t))) {
        // Keep low score if user searched a specific topic
        score = Math.max(5, Math.floor(score * 0.2));
      }
    }

    results.push({
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      avatar_url: row.avatar_url || '',
      institution: row.institution || '',
      department: row.department || '',
      bio: row.bio || '',
      designation: row.designation || '',
      qualifications: row.qualifications || '',
      research_domains: domains,
      specializations: specializations,
      methodologies,
      years_experience: Number(row.years_experience || 0),
      verification_status: row.verification_status,
      mentorship_available: Boolean(row.mentorship_available),
      mentorship_capacity: Number(row.mentorship_capacity || 0),
      mentorship_services: mentorshipServices,
      collaboration_interests: collabInterests,
      orcid_url: row.orcid_url || '',
      google_scholar_url: row.google_scholar_url || '',
      availability_slots: slots,
      publications_count: pubsCount,
      total_citations: totalCitations,
      selected_publications: pubs.slice(0, 3).map((p) => ({
        id: p.id,
        title: p.title,
        journal_name: p.journal_name,
        publication_date: p.publication_date,
        doi: p.doi,
        citation_count: p.citation_count,
        is_verified: p.is_verified,
      })),
      avg_rating: reviewAgg.avg_rating ? Number(reviewAgg.avg_rating.toFixed(1)) : null,
      reviews_count: reviewAgg.cnt,
      relevance_score: Math.min(100, score),
      matched_reasons: matchedReasons,
    });
  }

  const sortBy = filters.sortBy || 'relevance';
  results.sort((a, b) => {
    if (sortBy === 'experience') return b.years_experience - a.years_experience;
    if (sortBy === 'publications') return b.publications_count - a.publications_count;
    if (sortBy === 'availability') {
      return Number(b.mentorship_available) - Number(a.mentorship_available) || b.relevance_score - a.relevance_score;
    }
    return b.relevance_score - a.relevance_score;
  });

  return results;
}

export function getSmartRecommendations(userId: number) {
  const user = db.prepare('SELECT role FROM users WHERE id = ?').get(userId) as { role: string } | undefined;
  let interestTerms: string[] = [];

  if (user?.role === 'student') {
    const sp = db
      .prepare('SELECT research_interests_json, current_research_topic FROM student_profiles WHERE user_id = ?')
      .get(userId) as { research_interests_json: string; current_research_topic: string } | undefined;
    if (sp) {
      interestTerms = [
        ...parseJsonArray(sp.research_interests_json),
        ...(sp.current_research_topic ? [sp.current_research_topic] : []),
      ];
    }
  } else if (user?.role === 'scholar') {
    const scp = db
      .prepare('SELECT research_domains_json, specializations_json FROM scholar_profiles WHERE user_id = ?')
      .get(userId) as { research_domains_json: string; specializations_json: string } | undefined;
    if (scp) {
      interestTerms = [
        ...parseJsonArray(scp.research_domains_json),
        ...parseJsonArray(scp.specializations_json),
      ];
    }
  }

  const queryStr = interestTerms.join(' ') || 'Machine Learning Healthcare';
  const recommendedScholars = matchScholars({ topic: queryStr })
    .filter((s) => s.id !== userId)
    .slice(0, 4);

  const tokens = tokenize(queryStr);
  const allResources = db
    .prepare(
      `SELECT r.*, u.full_name as uploader_name, u.role as uploader_role
       FROM resources r
       JOIN users u ON u.id = r.uploader_id
       WHERE r.access_permission = 'public' AND r.is_flagged = 0
       ORDER BY r.downloads_count DESC, r.created_at DESC`
    )
    .all() as any[];

  const scoredResources = allResources
    .map((r) => {
      const hay = `${r.title} ${r.description} ${r.subject} ${r.tags_json}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (hay.includes(t)) score += 10;
      }
      return { ...r, tags: parseJsonArray(r.tags_json), match_score: score };
    })
    .sort((a, b) => b.match_score - a.match_score || b.downloads_count - a.downloads_count)
    .slice(0, 4);

  const openOpportunities = db
    .prepare(
      `SELECT co.*, u.full_name as author_name, u.institution as author_institution
       FROM collaboration_opportunities co
       JOIN users u ON u.id = co.author_id
       WHERE co.status = 'open'
       ORDER BY co.created_at DESC
       LIMIT 4`
    )
    .all() as any[];

  return {
    scholars: recommendedScholars,
    resources: scoredResources,
    opportunities: openOpportunities.map((o) => ({
      ...o,
      needed_skills: parseJsonArray(o.needed_skills_json),
    })),
    topics: Array.from(new Set(interestTerms)).slice(0, 6),
  };
}
