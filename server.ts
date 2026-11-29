import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

import {
  db,
  initDatabase,
  hashPassword,
  verifyPassword,
  UPLOADS_DIR,
} from './server/db.ts';
import {
  signToken,
  requireAuth,
  optionalAuth,
  requireRole,
  type AuthRequest,
} from './server/auth.ts';
import { matchScholars, getSmartRecommendations } from './server/matching.ts';
import {
  initSocketServer,
  isUserOnline,
  emitToUser,
  createAndEmitNotification,
} from './server/socket.ts';

dotenv.config();
initDatabase();

const app = express();
const httpServer = http.createServer(app);
initSocketServer(httpServer);

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', apiLimiter);

// Safe helpers
function parseJsonArray(raw: string | null | undefined): any[] {
  if (!raw) return [];
  try {
    const val = JSON.parse(raw);
    return Array.isArray(val) ? val : [];
  } catch {
    return [];
  }
}

function sanitizeUser(row: any) {
  if (!row) return null;
  const { password_hash: _pw, ...safe } = row;
  return safe;
}

function getFullUserRecord(userId: number) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!user) return null;
  const safe = sanitizeUser(user);
  if (user.role === 'student') {
    const sp = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(userId) as any;
    safe.student_profile = sp
      ? {
          degree: sp.degree,
          graduation_year: sp.graduation_year,
          skills: parseJsonArray(sp.skills_json),
          research_interests: parseJsonArray(sp.research_interests_json),
          current_research_topic: sp.current_research_topic,
        }
      : { degree: '', graduation_year: '', skills: [], research_interests: [], current_research_topic: '' };
  } else if (user.role === 'scholar') {
    const scp = db.prepare('SELECT * FROM scholar_profiles WHERE user_id = ?').get(userId) as any;
    const pubs = db
      .prepare('SELECT * FROM scholar_publications WHERE scholar_id = ? ORDER BY publication_date DESC')
      .all(userId) as any[];
    safe.scholar_profile = scp
      ? {
          designation: scp.designation,
          qualifications: scp.qualifications,
          research_domains: parseJsonArray(scp.research_domains_json),
          specializations: parseJsonArray(scp.specializations_json),
          methodologies: parseJsonArray(scp.methodologies_json),
          years_experience: scp.years_experience,
          verification_status: scp.verification_status,
          mentorship_available: Boolean(scp.mentorship_available),
          mentorship_capacity: scp.mentorship_capacity,
          mentorship_services: parseJsonArray(scp.mentorship_services_json),
          collaboration_interests: parseJsonArray(scp.collaboration_interests_json),
          orcid_url: scp.orcid_url,
          google_scholar_url: scp.google_scholar_url,
          availability_slots: parseJsonArray(scp.availability_slots_json),
        }
      : null;
    safe.publications = pubs.map((p) => ({
      ...p,
      keywords: parseJsonArray(p.keywords_json),
    }));
  }
  return safe;
}

// Configure secure Multer file upload
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'application/zip',
  'application/x-zip-compressed',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed: PDF, DOCX, PPTX, CSV, TXT, JSON, ZIP, PNG, JPG.'));
    }
  },
});

function resolveSafeUploadPath(filePath: string): string | null {
  const resolved = path.resolve(UPLOADS_DIR, path.basename(filePath));
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

// ============================================================
// 1. AUTHENTICATION & FIRST-RUN ADMIN CLAIM ROUTES
// ============================================================
app.get('/api/auth/admin-status', (_req, res) => {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  const claimedRow = db.prepare(`SELECT value FROM admin_config WHERE key = 'admin_password_hash'`).get() as
    | { value: string }
    | undefined;
  res.json({
    env_configured: Boolean(envPass),
    is_claimed: Boolean(claimedRow?.value),
  });
});

app.post('/api/auth/admin-claim', authLimiter, (req, res) => {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass) {
    res.status(403).json({ error: 'Admin access is governed by environment configuration.' });
    return;
  }
  const existingClaim = db.prepare(`SELECT value FROM admin_config WHERE key = 'admin_password_hash'`).get();
  if (existingClaim) {
    res.status(409).json({ error: 'Admin password has already been claimed.' });
    return;
  }
  const { password, full_name, email } = req.body || {};
  if (!password || typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
    return;
  }
  const adminEmail =
    typeof email === 'string' && email.includes('@') ? email.trim().toLowerCase() : 'admin@scholarshare.edu';
  const adminName = typeof full_name === 'string' && full_name.trim() ? full_name.trim() : 'Platform Administrator';
  const hashed = hashPassword(password);

  db.prepare(`INSERT INTO admin_config (key, value) VALUES ('admin_password_hash', ?)`).run(hashed);

  let adminUser = db.prepare(`SELECT * FROM users WHERE role = 'admin' LIMIT 1`).get() as any;
  if (!adminUser) {
    const info = db
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, role, institution, department, bio, status)
         VALUES (?, ?, ?, 'admin', 'ScholarShare Governance', 'Academic Trust & Safety', 'Platform administrator managing scholar verification and academic integrity.', 'active')`
      )
      .run(adminEmail, hashed, adminName);
    adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
  } else {
    db.prepare('UPDATE users SET password_hash = ?, full_name = ? WHERE id = ?').run(hashed, adminName, adminUser.id);
    adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(adminUser.id);
  }

  const token = signToken({
    id: adminUser.id,
    email: adminUser.email,
    role: 'admin',
    full_name: adminUser.full_name,
  });
  res.json({ token, user: getFullUserRecord(adminUser.id) });
});

app.post('/api/auth/admin-login', authLimiter, (req, res) => {
  const { password } = req.body || {};
  if (!password || typeof password !== 'string') {
    res.status(400).json({ error: 'Admin passcode is required.' });
    return;
  }
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  let verified = false;
  if (envPass) {
    const a = Buffer.from(password);
    const b = Buffer.from(envPass);
    verified = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else {
    const claimed = db.prepare(`SELECT value FROM admin_config WHERE key = 'admin_password_hash'`).get() as
      | { value: string }
      | undefined;
    if (!claimed) {
      res.status(404).json({ error: 'Admin access has not been claimed yet.' });
      return;
    }
    verified = verifyPassword(password, claimed.value);
  }

  if (!verified) {
    res.status(401).json({ error: 'Invalid admin credentials.' });
    return;
  }

  let adminUser = db.prepare(`SELECT * FROM users WHERE role = 'admin' LIMIT 1`).get() as any;
  if (!adminUser) {
    const info = db
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, role, institution, department, bio, status)
         VALUES ('admin@scholarshare.edu', ?, 'Platform Administrator', 'admin', 'ScholarShare Governance', 'Academic Trust & Safety', 'Platform administrator managing scholar verification and academic integrity.', 'active')`
      )
      .run(hashPassword(password));
    adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
  }

  const token = signToken({
    id: adminUser.id,
    email: adminUser.email,
    role: 'admin',
    full_name: adminUser.full_name,
  });
  res.json({ token, user: getFullUserRecord(adminUser.id) });
});

app.post('/api/auth/register', authLimiter, (req, res) => {
  const { email, password, full_name, role, institution, department } = req.body || {};
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }
  if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
    res.status(400).json({ error: 'Full name is required.' });
    return;
  }
  const safeRole: 'student' | 'scholar' = role === 'scholar' ? 'scholar' : 'student';
  const normalizedEmail = email.trim().toLowerCase();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const pwHash = hashPassword(password);
  const info = db
    .prepare(
      `INSERT INTO users (email, password_hash, full_name, role, institution, department, bio, status)
       VALUES (?, ?, ?, ?, ?, ?, '', 'active')`
    )
    .run(normalizedEmail, pwHash, full_name.trim(), safeRole, (institution || '').trim(), (department || '').trim());

  const userId = Number(info.lastInsertRowid);
  if (safeRole === 'student') {
    db.prepare(`INSERT INTO student_profiles (user_id) VALUES (?)`).run(userId);
  } else {
    db.prepare(`INSERT INTO scholar_profiles (user_id, verification_status) VALUES (?, 'unverified')`).run(userId);
  }

  const token = signToken({
    id: userId,
    email: normalizedEmail,
    role: safeRole,
    full_name: full_name.trim(),
  });

  res.status(201).json({ token, user: getFullUserRecord(userId) });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase()) as any;
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.role === 'admin') {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPass) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPass);
      if (!(a.length === b.length && crypto.timingSafeEqual(a, b))) {
        res.status(401).json({ error: 'Invalid admin credentials.' });
        return;
      }
    } else if (!verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
  } else if (!verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (user.status !== 'active') {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  const token = signToken({
    id: user.id,
    email: user.email,
    role: user.role,
    full_name: user.full_name,
  });

  res.json({ token, user: getFullUserRecord(user.id) });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  const full = getFullUserRecord(req.user!.id);
  if (!full) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user: full });
});

app.post('/api/auth/role-onboarding', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  if (req.user!.role === 'admin') {
    res.status(400).json({ error: 'Admin role cannot be altered via onboarding.' });
    return;
  }
  const {
    role,
    institution,
    department,
    bio,
    degree,
    graduation_year,
    skills,
    research_interests,
    current_research_topic,
    designation,
    qualifications,
    research_domains,
    specializations,
    methodologies,
    years_experience,
    mentorship_available,
    mentorship_services,
    orcid_url,
    google_scholar_url,
    availability_slots,
  } = req.body || {};

  const targetRole: 'student' | 'scholar' = role === 'scholar' ? 'scholar' : 'student';

  db.prepare(`UPDATE users SET role = ?, institution = ?, department = ?, bio = ? WHERE id = ?`).run(
    targetRole,
    (institution || '').trim(),
    (department || '').trim(),
    (bio || '').trim(),
    userId
  );

  if (targetRole === 'student') {
    db.prepare(
      `INSERT INTO student_profiles (user_id, degree, graduation_year, skills_json, research_interests_json, current_research_topic)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         degree = excluded.degree,
         graduation_year = excluded.graduation_year,
         skills_json = excluded.skills_json,
         research_interests_json = excluded.research_interests_json,
         current_research_topic = excluded.current_research_topic`
    ).run(
      userId,
      (degree || '').trim(),
      (graduation_year || '').trim(),
      JSON.stringify(Array.isArray(skills) ? skills : []),
      JSON.stringify(Array.isArray(research_interests) ? research_interests : []),
      (current_research_topic || '').trim()
    );
  } else {
    db.prepare(
      `INSERT INTO scholar_profiles (
         user_id, designation, qualifications, research_domains_json, specializations_json,
         methodologies_json, years_experience, mentorship_available, mentorship_services_json,
         orcid_url, google_scholar_url, availability_slots_json
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         designation = excluded.designation,
         qualifications = excluded.qualifications,
         research_domains_json = excluded.research_domains_json,
         specializations_json = excluded.specializations_json,
         methodologies_json = excluded.methodologies_json,
         years_experience = excluded.years_experience,
         mentorship_available = excluded.mentorship_available,
         mentorship_services_json = excluded.mentorship_services_json,
         orcid_url = excluded.orcid_url,
         google_scholar_url = excluded.google_scholar_url,
         availability_slots_json = excluded.availability_slots_json`
    ).run(
      userId,
      (designation || '').trim(),
      (qualifications || '').trim(),
      JSON.stringify(Array.isArray(research_domains) ? research_domains : []),
      JSON.stringify(Array.isArray(specializations) ? specializations : []),
      JSON.stringify(Array.isArray(methodologies) ? methodologies : []),
      Math.max(0, Number(years_experience) || 0),
      mentorship_available === false ? 0 : 1,
      JSON.stringify(Array.isArray(mentorship_services) ? mentorship_services : []),
      (orcid_url || '').trim(),
      (google_scholar_url || '').trim(),
      JSON.stringify(Array.isArray(availability_slots) ? availability_slots : [])
    );
  }

  const updated = getFullUserRecord(userId);
  const token = signToken({
    id: userId,
    email: updated.email,
    role: updated.role,
    full_name: updated.full_name,
  });
  res.json({ token, user: updated });
});

app.put('/api/profile', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const {
    full_name,
    institution,
    department,
    bio,
    degree,
    graduation_year,
    skills,
    research_interests,
    current_research_topic,
    designation,
    qualifications,
    research_domains,
    specializations,
    methodologies,
    years_experience,
    mentorship_available,
    mentorship_capacity,
    mentorship_services,
    collaboration_interests,
    orcid_url,
    google_scholar_url,
    availability_slots,
  } = req.body || {};

  if (full_name && typeof full_name === 'string') {
    db.prepare(`UPDATE users SET full_name = ?, institution = ?, department = ?, bio = ? WHERE id = ?`).run(
      full_name.trim(),
      (institution || '').trim(),
      (department || '').trim(),
      (bio || '').trim(),
      userId
    );
  }

  if (req.user!.role === 'student') {
    db.prepare(
      `INSERT INTO student_profiles (user_id, degree, graduation_year, skills_json, research_interests_json, current_research_topic)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         degree = excluded.degree,
         graduation_year = excluded.graduation_year,
         skills_json = excluded.skills_json,
         research_interests_json = excluded.research_interests_json,
         current_research_topic = excluded.current_research_topic`
    ).run(
      userId,
      (degree || '').trim(),
      (graduation_year || '').trim(),
      JSON.stringify(Array.isArray(skills) ? skills : []),
      JSON.stringify(Array.isArray(research_interests) ? research_interests : []),
      (current_research_topic || '').trim()
    );
  } else if (req.user!.role === 'scholar') {
    db.prepare(
      `UPDATE scholar_profiles SET
         designation = ?,
         qualifications = ?,
         research_domains_json = ?,
         specializations_json = ?,
         methodologies_json = ?,
         years_experience = ?,
         mentorship_available = ?,
         mentorship_capacity = ?,
         mentorship_services_json = ?,
         collaboration_interests_json = ?,
         orcid_url = ?,
         google_scholar_url = ?,
         availability_slots_json = ?
       WHERE user_id = ?`
    ).run(
      (designation || '').trim(),
      (qualifications || '').trim(),
      JSON.stringify(Array.isArray(research_domains) ? research_domains : []),
      JSON.stringify(Array.isArray(specializations) ? specializations : []),
      JSON.stringify(Array.isArray(methodologies) ? methodologies : []),
      Math.max(0, Number(years_experience) || 0),
      mentorship_available ? 1 : 0,
      Math.max(1, Number(mentorship_capacity) || 3),
      JSON.stringify(Array.isArray(mentorship_services) ? mentorship_services : []),
      JSON.stringify(Array.isArray(collaboration_interests) ? collaboration_interests : []),
      (orcid_url || '').trim(),
      (google_scholar_url || '').trim(),
      JSON.stringify(Array.isArray(availability_slots) ? availability_slots : []),
      userId
    );
  }

  res.json({ user: getFullUserRecord(userId) });
});

app.put('/api/auth/password', requireAuth, (req: AuthRequest, res) => {
  const { current_password, new_password } = req.body || {};
  if (!new_password || typeof new_password !== 'string' || new_password.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as { password_hash: string };
  if (!verifyPassword(String(current_password || ''), user.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(new_password), req.user!.id);
  res.json({ ok: true });
});

// ============================================================
// 2. SCHOLARS, PUBLICATIONS, VERIFICATION, MENTORSHIP & REVIEWS
// ============================================================
app.get('/api/scholars/match', optionalAuth, (req, res) => {
  const {
    topic,
    domain,
    keywords,
    methodology,
    qualification,
    minExperience,
    minPublications,
    onlyAvailable,
    onlyVerified,
    sortBy,
  } = req.query;

  const matched = matchScholars({
    topic: topic ? String(topic) : undefined,
    domain: domain ? String(domain) : undefined,
    keywords: keywords ? String(keywords) : undefined,
    methodology: methodology ? String(methodology) : undefined,
    qualification: qualification ? String(qualification) : undefined,
    minExperience: minExperience ? Number(minExperience) : undefined,
    minPublications: minPublications ? Number(minPublications) : undefined,
    onlyAvailable: onlyAvailable === 'true',
    onlyVerified: onlyVerified === 'true',
    sortBy: sortBy ? String(sortBy) : 'relevance',
  });

  res.json({ scholars: matched });
});

app.get('/api/scholars/:id', optionalAuth, (req: AuthRequest, res) => {
  const scholarId = Number(req.params.id);
  const user = db
    .prepare(
      `SELECT id, full_name, email, avatar_url, institution, department, bio, role, online_status, created_at
       FROM users WHERE id = ? AND role = 'scholar' AND status = 'active'`
    )
    .get(scholarId) as any;

  if (!user) {
    res.status(404).json({ error: 'Scholar profile not found.' });
    return;
  }

  const sp = db.prepare('SELECT * FROM scholar_profiles WHERE user_id = ?').get(scholarId) as any;
  const publications = db
    .prepare('SELECT * FROM scholar_publications WHERE scholar_id = ? ORDER BY publication_date DESC')
    .all(scholarId) as any[];
  const resources = db
    .prepare(
      `SELECT id, title, description, category, subject, tags_json, file_type, file_size, downloads_count, likes_count, created_at, license_type
       FROM resources WHERE uploader_id = ? AND access_permission = 'public' AND is_flagged = 0
       ORDER BY created_at DESC`
    )
    .all(scholarId) as any[];
  const reviews = db
    .prepare(
      `SELECT sr.*, u.full_name as reviewer_name, u.institution as reviewer_institution, u.role as reviewer_role
       FROM scholar_reviews sr
       JOIN users u ON u.id = sr.reviewer_id
       WHERE sr.scholar_id = ?
       ORDER BY sr.created_at DESC`
    )
    .all(scholarId) as any[];

  let canReview = false;
  let connectionStatus: string | null = null;
  if (req.user && req.user.id !== scholarId) {
    const conn = db
      .prepare(
        `SELECT status FROM connections
         WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)`
      )
      .get(req.user.id, scholarId, scholarId, req.user.id) as { status: string } | undefined;
    connectionStatus = conn?.status || null;

    const mentorship = db
      .prepare(
        `SELECT id FROM mentorship_requests
         WHERE student_id = ? AND scholar_id = ? AND status IN ('accepted', 'completed')`
      )
      .get(req.user.id, scholarId);

    const sharedProj = db
      .prepare(
        `SELECT pm1.project_id FROM project_members pm1
         JOIN project_members pm2 ON pm1.project_id = pm2.project_id
         WHERE pm1.user_id = ? AND pm2.user_id = ? AND pm1.status = 'active' AND pm2.status = 'active'`
      )
      .get(req.user.id, scholarId);

    canReview = Boolean(mentorship || sharedProj || connectionStatus === 'accepted');
  }

  res.json({
    scholar: {
      ...user,
      online: isUserOnline(scholarId),
      designation: sp?.designation || '',
      qualifications: sp?.qualifications || '',
      research_domains: parseJsonArray(sp?.research_domains_json),
      specializations: parseJsonArray(sp?.specializations_json),
      methodologies: parseJsonArray(sp?.methodologies_json),
      years_experience: sp?.years_experience || 0,
      verification_status: sp?.verification_status || 'unverified',
      mentorship_available: Boolean(sp?.mentorship_available),
      mentorship_capacity: sp?.mentorship_capacity || 0,
      mentorship_services: parseJsonArray(sp?.mentorship_services_json),
      collaboration_interests: parseJsonArray(sp?.collaboration_interests_json),
      orcid_url: sp?.orcid_url || '',
      google_scholar_url: sp?.google_scholar_url || '',
      availability_slots: parseJsonArray(sp?.availability_slots_json),
      publications: publications.map((p) => ({ ...p, keywords: parseJsonArray(p.keywords_json) })),
      resources: resources.map((r) => ({ ...r, tags: parseJsonArray(r.tags_json) })),
      reviews,
      can_review: canReview,
      connection_status: connectionStatus,
    },
  });
});

app.post('/api/scholars/publications', requireAuth, requireRole('scholar'), (req: AuthRequest, res) => {
  const { title, journal_name, publication_date, doi, publication_url, citation_count, keywords, abstract } =
    req.body || {};
  if (!title || !journal_name || !publication_date) {
    res.status(400).json({ error: 'Title, journal name, and publication date are required.' });
    return;
  }
  const info = db
    .prepare(
      `INSERT INTO scholar_publications (
         scholar_id, title, journal_name, publication_date, doi, publication_url, citation_count, keywords_json, abstract, is_verified
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      req.user!.id,
      String(title).trim(),
      String(journal_name).trim(),
      String(publication_date).trim(),
      String(doi || '').trim(),
      String(publication_url || '').trim(),
      Math.max(0, Number(citation_count) || 0),
      JSON.stringify(Array.isArray(keywords) ? keywords : []),
      String(abstract || '').trim()
    );
  const pub = db.prepare('SELECT * FROM scholar_publications WHERE id = ?').get(Number(info.lastInsertRowid)) as any;
  res.status(201).json({ publication: { ...pub, keywords: parseJsonArray(pub.keywords_json) } });
});

app.delete('/api/scholars/publications/:id', requireAuth, requireRole('scholar'), (req: AuthRequest, res) => {
  const pubId = Number(req.params.id);
  const pub = db.prepare('SELECT scholar_id FROM scholar_publications WHERE id = ?').get(pubId) as
    | { scholar_id: number }
    | undefined;
  if (!pub || pub.scholar_id !== req.user!.id) {
    res.status(404).json({ error: 'Publication not found.' });
    return;
  }
  db.prepare('DELETE FROM scholar_publications WHERE id = ?').run(pubId);
  res.json({ ok: true });
});

app.post('/api/scholars/verification-request', requireAuth, requireRole('scholar'), (req: AuthRequest, res) => {
  const { credential_summary, evidence_url, orcid_id, institution_email } = req.body || {};
  if (!credential_summary || String(credential_summary).trim().length < 10) {
    res.status(400).json({ error: 'Please provide a summary of your academic credentials.' });
    return;
  }
  db.prepare(
    `INSERT INTO scholar_verification_requests (scholar_id, credential_summary, evidence_url, orcid_id, institution_email, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`
  ).run(
    req.user!.id,
    String(credential_summary).trim(),
    String(evidence_url || '').trim(),
    String(orcid_id || '').trim(),
    String(institution_email || '').trim()
  );
  db.prepare(`UPDATE scholar_profiles SET verification_status = 'pending' WHERE user_id = ?`).run(req.user!.id);
  res.status(201).json({ status: 'pending' });
});

app.post('/api/scholars/:id/reviews', requireAuth, (req: AuthRequest, res) => {
  const scholarId = Number(req.params.id);
  if (scholarId === req.user!.id) {
    res.status(400).json({ error: 'You cannot review your own profile.' });
    return;
  }
  const { rating, comment } = req.body || {};
  const numRating = Number(rating);
  if (!numRating || numRating < 1 || numRating > 5 || !comment || String(comment).trim().length < 5) {
    res.status(400).json({ error: 'Rating (1-5) and feedback comment are required.' });
    return;
  }

  // Enforce recorded interaction rule
  const mentorship = db
    .prepare(
      `SELECT id FROM mentorship_requests WHERE student_id = ? AND scholar_id = ? AND status IN ('accepted', 'completed')`
    )
    .get(req.user!.id, scholarId);
  const conn = db
    .prepare(
      `SELECT id FROM connections WHERE ((requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)) AND status = 'accepted'`
    )
    .get(req.user!.id, scholarId, scholarId, req.user!.id);
  const sharedProj = db
    .prepare(
      `SELECT pm1.project_id FROM project_members pm1
       JOIN project_members pm2 ON pm1.project_id = pm2.project_id
       WHERE pm1.user_id = ? AND pm2.user_id = ? AND pm1.status = 'active' AND pm2.status = 'active'`
    )
    .get(req.user!.id, scholarId);

  if (!mentorship && !conn && !sharedProj) {
    res.status(403).json({
      error: 'Reviews are restricted to users with a recorded mentorship, connection, or project collaboration with this scholar.',
    });
    return;
  }

  const interactionType = mentorship ? 'Mentorship Session' : sharedProj ? 'Research Collaboration' : 'Academic Connection';

  db.prepare(
    `INSERT INTO scholar_reviews (scholar_id, reviewer_id, rating, comment, interaction_type)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(scholar_id, reviewer_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment`
  ).run(scholarId, req.user!.id, numRating, String(comment).trim(), interactionType);

  res.status(201).json({ ok: true });
});

// ============================================================
// 3. MENTORSHIP REQUESTS & SESSIONS
// ============================================================
app.get('/api/mentorships', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT mr.*,
              s.full_name as student_name, s.institution as student_institution, s.email as student_email,
              sc.full_name as scholar_name, sc.institution as scholar_institution, sc.email as scholar_email,
              sp.designation as scholar_designation
       FROM mentorship_requests mr
       JOIN users s ON s.id = mr.student_id
       JOIN users sc ON sc.id = mr.scholar_id
       LEFT JOIN scholar_profiles sp ON sp.user_id = sc.id
       WHERE mr.student_id = ? OR mr.scholar_id = ?
       ORDER BY mr.created_at DESC`
    )
    .all(userId, userId) as any[];

  const sessions = db
    .prepare(
      `SELECT ms.*, u1.full_name as student_name, u2.full_name as scholar_name
       FROM mentorship_sessions ms
       JOIN users u1 ON u1.id = ms.student_id
       JOIN users u2 ON u2.id = ms.scholar_id
       WHERE ms.student_id = ? OR ms.scholar_id = ?
       ORDER BY ms.created_at DESC`
    )
    .all(userId, userId);

  res.json({ requests: rows, sessions });
});

app.post('/api/mentorships', requireAuth, (req: AuthRequest, res) => {
  const { scholar_id, topic, research_stage, message, preferred_slot } = req.body || {};
  const scholarId = Number(scholar_id);
  if (!scholarId || !topic || !message) {
    res.status(400).json({ error: 'Scholar, research topic, and message are required.' });
    return;
  }
  if (scholarId === req.user!.id) {
    res.status(400).json({ error: 'Cannot request mentorship from yourself.' });
    return;
  }
  const scholar = db.prepare(`SELECT id, full_name FROM users WHERE id = ? AND role = 'scholar'`).get(scholarId) as any;
  if (!scholar) {
    res.status(404).json({ error: 'Scholar not found.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO mentorship_requests (student_id, scholar_id, topic, research_stage, message, preferred_slot, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(
      req.user!.id,
      scholarId,
      String(topic).trim(),
      String(research_stage || 'Literature Review').trim(),
      String(message).trim(),
      String(preferred_slot || '').trim()
    );

  createAndEmitNotification({
    userId: scholarId,
    type: 'mentorship_request',
    title: 'New Mentorship Request',
    body: `${req.user!.full_name} requested mentorship on "${String(topic).trim()}".`,
    link: '/dashboard/scholar',
  });

  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/mentorships/:id', requireAuth, (req: AuthRequest, res) => {
  const reqId = Number(req.params.id);
  const { status, scheduled_slot, agenda } = req.body || {};
  const mReq = db.prepare('SELECT * FROM mentorship_requests WHERE id = ?').get(reqId) as any;
  if (!mReq) {
    res.status(404).json({ error: 'Mentorship request not found.' });
    return;
  }
  if (mReq.scholar_id !== req.user!.id && mReq.student_id !== req.user!.id) {
    res.status(403).json({ error: 'Unauthorized.' });
    return;
  }
  const allowedStatuses = ['accepted', 'rejected', 'completed'];
  if (!allowedStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }

  db.prepare(`UPDATE mentorship_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(
    status,
    reqId
  );

  if (status === 'accepted') {
    db.prepare(
      `INSERT INTO mentorship_sessions (request_id, scholar_id, student_id, scheduled_slot, agenda, status)
       VALUES (?, ?, ?, ?, ?, 'scheduled')`
    ).run(
      reqId,
      mReq.scholar_id,
      mReq.student_id,
      String(scheduled_slot || mReq.preferred_slot || 'Flexible / Coordinate via Chat'),
      String(agenda || mReq.topic)
    );

    createAndEmitNotification({
      userId: mReq.student_id,
      type: 'mentorship_accepted',
      title: 'Mentorship Request Accepted',
      body: `${req.user!.full_name} accepted your mentorship request for "${mReq.topic}".`,
      link: '/dashboard/student',
    });
  }

  res.json({ ok: true });
});

// ============================================================
// 4. RESOURCES MODULE (CRUD, UPLOAD, PREVIEW, DOWNLOAD, VERSIONS, BOOKMARKS, COMMENTS)
// ============================================================
app.get('/api/categories', (_req, res) => {
  const cats = db.prepare('SELECT * FROM resource_categories ORDER BY sort_order ASC').all();
  res.json({ categories: cats });
});

function canAccessResource(resource: any, user?: { id: number; role: string }): boolean {
  if (resource.access_permission === 'public') return true;
  if (!user) return false;
  if (user.role === 'admin' || resource.uploader_id === user.id) return true;
  if (resource.access_permission === 'restricted') {
    const allowed = parseJsonArray(resource.allowed_user_ids_json).map(Number);
    return allowed.includes(user.id);
  }
  return false;
}

app.get('/api/resources', optionalAuth, (req: AuthRequest, res) => {
  const { q, category, sort, mine, bookmarked } = req.query;
  const rows = db
    .prepare(
      `SELECT r.*, u.full_name as uploader_name, u.institution as uploader_institution, u.role as uploader_role
       FROM resources r
       JOIN users u ON u.id = r.uploader_id
       WHERE r.is_flagged = 0 OR r.uploader_id = ?
       ORDER BY r.created_at DESC`
    )
    .all(req.user?.id || -1) as any[];

  const userBookmarks = req.user
    ? new Set(
        (db.prepare('SELECT resource_id FROM resource_bookmarks WHERE user_id = ?').all(req.user.id) as any[]).map(
          (b) => b.resource_id
        )
      )
    : new Set<number>();

  const userLikes = req.user
    ? new Map(
        (db.prepare('SELECT resource_id, rating FROM resource_likes WHERE user_id = ?').all(req.user.id) as any[]).map(
          (l) => [l.resource_id, l.rating]
        )
      )
    : new Map<number, number>();

  let filtered = rows.filter((r) => canAccessResource(r, req.user));

  if (mine === 'true' && req.user) {
    filtered = filtered.filter((r) => r.uploader_id === req.user!.id);
  }
  if (bookmarked === 'true' && req.user) {
    filtered = filtered.filter((r) => userBookmarks.has(r.id));
  }
  if (category && category !== 'All') {
    filtered = filtered.filter((r) => r.category === String(category));
  }
  if (q && String(q).trim()) {
    const term = String(q).trim().toLowerCase();
    filtered = filtered.filter((r) => {
      const hay = `${r.title} ${r.description} ${r.subject} ${r.tags_json} ${r.author_name} ${r.category}`.toLowerCase();
      return hay.includes(term);
    });
  }

  const mapped = filtered.map((r) => {
    const ratingAgg = db
      .prepare('SELECT AVG(rating) as avg_rating, COUNT(*) as cnt FROM resource_likes WHERE resource_id = ?')
      .get(r.id) as { avg_rating: number | null; cnt: number };
    const commentCount = db
      .prepare('SELECT COUNT(*) as cnt FROM resource_comments WHERE resource_id = ?')
      .get(r.id) as { cnt: number };
    const versions = db
      .prepare('SELECT id, version_number, changelog, file_name, file_size, created_at FROM resource_versions WHERE resource_id = ? ORDER BY id DESC')
      .all(r.id);

    return {
      ...r,
      tags: parseJsonArray(r.tags_json),
      allowed_user_ids: parseJsonArray(r.allowed_user_ids_json),
      is_bookmarked: userBookmarks.has(r.id),
      user_rating: userLikes.get(r.id) || null,
      avg_rating: ratingAgg.avg_rating ? Number(ratingAgg.avg_rating.toFixed(1)) : null,
      ratings_count: ratingAgg.cnt,
      comments_count: commentCount.cnt,
      versions,
    };
  });

  if (sort === 'downloads') {
    mapped.sort((a, b) => b.downloads_count - a.downloads_count);
  } else if (sort === 'likes') {
    mapped.sort((a, b) => b.likes_count - a.likes_count);
  }

  res.json({ resources: mapped });
});

app.post('/api/resources', requireAuth, upload.single('file'), (req: AuthRequest, res) => {
  try {
    const {
      title,
      description,
      category,
      subject,
      tags,
      author_name,
      access_permission,
      allowed_user_ids,
      license_type,
      copyright_declaration,
    } = req.body || {};

    if (!req.file) {
      res.status(400).json({ error: 'Please select a valid resource file to upload.' });
      return;
    }
    if (!title || !description || !category || !subject) {
      res.status(400).json({ error: 'Title, description, category, and subject are required.' });
      return;
    }
    if (copyright_declaration !== 'true' && copyright_declaration !== true) {
      res.status(400).json({ error: 'You must confirm copyright and licensing authorization before uploading.' });
      return;
    }

    const parsedTags = typeof tags === 'string'
      ? tags.split(',').map((t) => t.trim()).filter(Boolean)
      : Array.isArray(tags)
      ? tags
      : [];

    const parsedAllowed = typeof allowed_user_ids === 'string'
      ? allowed_user_ids.split(',').map((v) => Number(v.trim())).filter(Boolean)
      : Array.isArray(allowed_user_ids)
      ? allowed_user_ids.map(Number)
      : [];

    const perm = ['public', 'private', 'restricted'].includes(access_permission) ? access_permission : 'public';

    const info = db
      .prepare(
        `INSERT INTO resources (
           uploader_id, title, description, category, subject, tags_json, author_name,
           file_name, file_path, file_type, file_size, access_permission, allowed_user_ids_json,
           license_type, copyright_declaration, version
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, '1.0')`
      )
      .run(
        req.user!.id,
        String(title).trim(),
        String(description).trim(),
        String(category).trim(),
        String(subject).trim(),
        JSON.stringify(parsedTags),
        String(author_name || req.user!.full_name).trim(),
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
        req.file.size,
        perm,
        JSON.stringify(parsedAllowed),
        String(license_type || 'CC BY 4.0').trim()
      );

    const resId = Number(info.lastInsertRowid);
    db.prepare(
      `INSERT INTO resource_versions (resource_id, version_number, changelog, file_name, file_path, file_size)
       VALUES (?, '1.0', 'Initial upload', ?, ?, ?)`
    ).run(resId, req.file.originalname, req.file.filename, req.file.size);

    const created = db.prepare('SELECT * FROM resources WHERE id = ?').get(resId);
    res.status(201).json({ resource: created });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Resource upload failed.' });
  }
});

app.put('/api/resources/:id', requireAuth, upload.single('file'), (req: AuthRequest, res) => {
  const resId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM resources WHERE id = ?').get(resId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }
  if (existing.uploader_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only the uploader can edit this resource.' });
    return;
  }

  const { title, description, category, subject, access_permission, license_type, version_number, changelog } =
    req.body || {};

  const nextTitle = title ? String(title).trim() : existing.title;
  const nextDesc = description ? String(description).trim() : existing.description;
  const nextCat = category ? String(category).trim() : existing.category;
  const nextSub = subject ? String(subject).trim() : existing.subject;
  const nextPerm = ['public', 'private', 'restricted'].includes(access_permission)
    ? access_permission
    : existing.access_permission;
  const nextLicense = license_type ? String(license_type).trim() : existing.license_type;

  let nextVersion = existing.version;
  let nextFileName = existing.file_name;
  let nextFilePath = existing.file_path;
  let nextFileType = existing.file_type;
  let nextFileSize = existing.file_size;

  if (req.file) {
    nextVersion = version_number ? String(version_number).trim() : `${(parseFloat(existing.version) + 0.1).toFixed(1)}`;
    nextFileName = req.file.originalname;
    nextFilePath = req.file.filename;
    nextFileType = req.file.mimetype;
    nextFileSize = req.file.size;

    db.prepare(
      `INSERT INTO resource_versions (resource_id, version_number, changelog, file_name, file_path, file_size)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(resId, nextVersion, String(changelog || 'Updated resource file').trim(), nextFileName, nextFilePath, nextFileSize);
  }

  db.prepare(
    `UPDATE resources SET
       title = ?, description = ?, category = ?, subject = ?, access_permission = ?,
       license_type = ?, version = ?, file_name = ?, file_path = ?, file_type = ?, file_size = ?,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(
    nextTitle,
    nextDesc,
    nextCat,
    nextSub,
    nextPerm,
    nextLicense,
    nextVersion,
    nextFileName,
    nextFilePath,
    nextFileType,
    nextFileSize,
    resId
  );

  res.json({ ok: true });
});

app.delete('/api/resources/:id', requireAuth, (req: AuthRequest, res) => {
  const resId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM resources WHERE id = ?').get(resId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }
  if (existing.uploader_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Only the uploader or an administrator can delete this resource.' });
    return;
  }
  db.prepare('DELETE FROM resources WHERE id = ?').run(resId);
  res.json({ ok: true });
});

app.get('/api/resources/:id/preview', optionalAuth, (req: AuthRequest, res) => {
  const resId = Number(req.params.id);
  const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(resId) as any;
  if (!resource || !canAccessResource(resource, req.user)) {
    res.status(403).json({ error: 'Resource unavailable or access restricted.' });
    return;
  }
  const safePath = resolveSafeUploadPath(resource.file_path);
  if (!safePath || !fs.existsSync(safePath)) {
    res.status(404).json({ error: 'File not found on storage.' });
    return;
  }
  res.setHeader('Content-Type', resource.file_type || 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${resource.file_name.replace(/"/g, '')}"`);
  fs.createReadStream(safePath).pipe(res);
});

app.get('/api/resources/:id/download', optionalAuth, (req: AuthRequest, res) => {
  const resId = Number(req.params.id);
  const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(resId) as any;
  if (!resource || !canAccessResource(resource, req.user)) {
    res.status(403).json({ error: 'Resource unavailable or access restricted.' });
    return;
  }
  const safePath = resolveSafeUploadPath(resource.file_path);
  if (!safePath || !fs.existsSync(safePath)) {
    res.status(404).json({ error: 'File not found on storage.' });
    return;
  }

  db.prepare('UPDATE resources SET downloads_count = downloads_count + 1 WHERE id = ?').run(resId);
  db.prepare('INSERT INTO resource_downloads (resource_id, user_id) VALUES (?, ?)').run(resId, req.user?.id || null);

  res.setHeader('Content-Type', resource.file_type || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${resource.file_name.replace(/"/g, '')}"`);
  fs.createReadStream(safePath).pipe(res);
});

app.post('/api/resources/:id/bookmark', requireAuth, (req: AuthRequest, res) => {
  const resId = Number(req.params.id);
  const existing = db
    .prepare('SELECT id FROM resource_bookmarks WHERE resource_id = ? AND user_id = ?')
    .get(resId, req.user!.id);
  if (existing) {
    db.prepare('DELETE FROM resource_bookmarks WHERE resource_id = ? AND user_id = ?').run(resId, req.user!.id);
    res.json({ bookmarked: false });
  } else {
    db.prepare('INSERT INTO resource_bookmarks (resource_id, user_id) VALUES (?, ?)').run(resId, req.user!.id);
    res.json({ bookmarked: true });
  }
});

app.post('/api/resources/:id/rate', requireAuth, (req: AuthRequest, res) => {
  const resId = Number(req.params.id);
  const rating = Math.min(5, Math.max(1, Number(req.body?.rating) || 5));
  const existing = db
    .prepare('SELECT id FROM resource_likes WHERE resource_id = ? AND user_id = ?')
    .get(resId, req.user!.id);

  if (!existing) {
    db.prepare('INSERT INTO resource_likes (resource_id, user_id, rating) VALUES (?, ?, ?)').run(
      resId,
      req.user!.id,
      rating
    );
    db.prepare('UPDATE resources SET likes_count = likes_count + 1 WHERE id = ?').run(resId);
  } else {
    db.prepare('UPDATE resource_likes SET rating = ? WHERE resource_id = ? AND user_id = ?').run(
      rating,
      resId,
      req.user!.id
    );
  }
  res.json({ ok: true, rating });
});

app.get('/api/resources/:id/comments', optionalAuth, (req, res) => {
  const resId = Number(req.params.id);
  const comments = db
    .prepare(
      `SELECT rc.*, u.full_name as author_name, u.role as author_role, u.institution as author_institution
       FROM resource_comments rc
       JOIN users u ON u.id = rc.user_id
       WHERE rc.resource_id = ?
       ORDER BY rc.created_at DESC`
    )
    .all(resId);
  res.json({ comments });
});

app.post('/api/resources/:id/comments', requireAuth, (req: AuthRequest, res) => {
  const resId = Number(req.params.id);
  const content = String(req.body?.content || '').trim();
  if (!content) {
    res.status(400).json({ error: 'Comment text cannot be empty.' });
    return;
  }
  const resource = db.prepare('SELECT uploader_id, title FROM resources WHERE id = ?').get(resId) as any;
  if (!resource) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }
  const info = db
    .prepare('INSERT INTO resource_comments (resource_id, user_id, content) VALUES (?, ?, ?)')
    .run(resId, req.user!.id, content);

  if (resource.uploader_id !== req.user!.id) {
    createAndEmitNotification({
      userId: resource.uploader_id,
      type: 'resource_comment',
      title: 'New Resource Comment',
      body: `${req.user!.full_name} commented on "${resource.title}".`,
      link: '/resources',
    });
  }

  const created = db
    .prepare(
      `SELECT rc.*, u.full_name as author_name, u.role as author_role, u.institution as author_institution
       FROM resource_comments rc JOIN users u ON u.id = rc.user_id WHERE rc.id = ?`
    )
    .get(Number(info.lastInsertRowid));
  res.status(201).json({ comment: created });
});

// Reading Lists
app.get('/api/reading-lists', requireAuth, (req: AuthRequest, res) => {
  const lists = db
    .prepare(
      `SELECT rl.*, u.full_name as owner_name
       FROM reading_lists rl
       JOIN users u ON u.id = rl.owner_id
       WHERE rl.owner_id = ? OR rl.is_shared = 1
       ORDER BY rl.created_at DESC`
    )
    .all(req.user!.id) as any[];
  res.json({
    reading_lists: lists.map((l) => ({
      ...l,
      resource_ids: parseJsonArray(l.resource_ids_json),
    })),
  });
});

app.post('/api/reading-lists', requireAuth, (req: AuthRequest, res) => {
  const { title, description, topic, is_shared, resource_ids } = req.body || {};
  if (!title) {
    res.status(400).json({ error: 'Reading list title is required.' });
    return;
  }
  const info = db
    .prepare(
      `INSERT INTO reading_lists (owner_id, title, description, topic, is_shared, resource_ids_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      String(title).trim(),
      String(description || '').trim(),
      String(topic || '').trim(),
      is_shared === false ? 0 : 1,
      JSON.stringify(Array.isArray(resource_ids) ? resource_ids.map(Number) : [])
    );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/reading-lists/:id/toggle-resource', requireAuth, (req: AuthRequest, res) => {
  const listId = Number(req.params.id);
  const resourceId = Number(req.body?.resource_id);
  const list = db.prepare('SELECT * FROM reading_lists WHERE id = ? AND owner_id = ?').get(listId, req.user!.id) as any;
  if (!list) {
    res.status(404).json({ error: 'Reading list not found.' });
    return;
  }
  const current = new Set<number>(parseJsonArray(list.resource_ids_json).map(Number));
  if (current.has(resourceId)) current.delete(resourceId);
  else current.add(resourceId);
  db.prepare('UPDATE reading_lists SET resource_ids_json = ? WHERE id = ?').run(
    JSON.stringify(Array.from(current)),
    listId
  );
  res.json({ resource_ids: Array.from(current) });
});

// ============================================================
// 5. CONNECTIONS, MESSAGING, BLOCKING & NOTIFICATIONS
// ============================================================
app.get('/api/connections', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT c.*,
              u1.full_name as requester_name, u1.role as requester_role, u1.institution as requester_institution, u1.avatar_url as requester_avatar,
              u2.full_name as receiver_name, u2.role as receiver_role, u2.institution as receiver_institution, u2.avatar_url as receiver_avatar
       FROM connections c
       JOIN users u1 ON u1.id = c.requester_id
       JOIN users u2 ON u2.id = c.receiver_id
       WHERE c.requester_id = ? OR c.receiver_id = ?
       ORDER BY c.updated_at DESC`
    )
    .all(userId, userId) as any[];

  const blocked = db
    .prepare(
      `SELECT bu.blocked_id, u.full_name, u.institution
       FROM blocked_users bu
       JOIN users u ON u.id = bu.blocked_id
       WHERE bu.blocker_id = ?`
    )
    .all(userId);

  const enriched = rows.map((c) => {
    const peerId = c.requester_id === userId ? c.receiver_id : c.requester_id;
    return {
      ...c,
      peer_id: peerId,
      peer_online: isUserOnline(peerId),
    };
  });

  res.json({ connections: enriched, blocked });
});

app.post('/api/connections', requireAuth, (req: AuthRequest, res) => {
  const receiverId = Number(req.body?.receiver_id);
  const message = String(req.body?.message || '').trim();
  if (!receiverId || receiverId === req.user!.id) {
    res.status(400).json({ error: 'Invalid connection recipient.' });
    return;
  }

  const isBlocked = db
    .prepare(
      `SELECT id FROM blocked_users WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`
    )
    .get(req.user!.id, receiverId, receiverId, req.user!.id);
  if (isBlocked) {
    res.status(403).json({ error: 'Cannot connect with a blocked user.' });
    return;
  }

  const existing = db
    .prepare(
      `SELECT * FROM connections WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)`
    )
    .get(req.user!.id, receiverId, receiverId, req.user!.id) as any;

  if (existing) {
    res.status(409).json({ error: `Connection already ${existing.status}.` });
    return;
  }

  const info = db
    .prepare(`INSERT INTO connections (requester_id, receiver_id, status, message) VALUES (?, ?, 'pending', ?)`)
    .run(req.user!.id, receiverId, message);

  createAndEmitNotification({
    userId: receiverId,
    type: 'connection_request',
    title: 'New Connection Request',
    body: `${req.user!.full_name} wants to connect with you.`,
    link: '/connections',
  });

  res.status(201).json({ id: Number(info.lastInsertRowid), status: 'pending' });
});

app.put('/api/connections/:id', requireAuth, (req: AuthRequest, res) => {
  const connId = Number(req.params.id);
  const { status } = req.body || {};
  const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(connId) as any;
  if (!conn) {
    res.status(404).json({ error: 'Connection request not found.' });
    return;
  }
  if (conn.receiver_id !== req.user!.id) {
    res.status(403).json({ error: 'Only the recipient can respond to this request.' });
    return;
  }
  if (status !== 'accepted' && status !== 'rejected') {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }

  db.prepare(`UPDATE connections SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(status, connId);

  if (status === 'accepted') {
    createAndEmitNotification({
      userId: conn.requester_id,
      type: 'connection_accepted',
      title: 'Connection Accepted',
      body: `${req.user!.full_name} accepted your connection request.`,
      link: '/messages',
    });
  }

  res.json({ ok: true, status });
});

app.delete('/api/connections/:id', requireAuth, (req: AuthRequest, res) => {
  const connId = Number(req.params.id);
  const conn = db.prepare('SELECT * FROM connections WHERE id = ?').get(connId) as any;
  if (!conn) {
    res.status(404).json({ error: 'Connection not found.' });
    return;
  }
  if (conn.requester_id !== req.user!.id && conn.receiver_id !== req.user!.id) {
    res.status(403).json({ error: 'Unauthorized.' });
    return;
  }
  db.prepare('DELETE FROM connections WHERE id = ?').run(connId);
  res.json({ ok: true });
});

app.post('/api/users/:id/block', requireAuth, (req: AuthRequest, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user!.id) {
    res.status(400).json({ error: 'Cannot block yourself.' });
    return;
  }
  db.prepare(`INSERT OR IGNORE INTO blocked_users (blocker_id, blocked_id) VALUES (?, ?)`).run(
    req.user!.id,
    targetId
  );
  db.prepare(
    `DELETE FROM connections WHERE (requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)`
  ).run(req.user!.id, targetId, targetId, req.user!.id);
  res.json({ ok: true });
});

app.delete('/api/users/:id/block', requireAuth, (req: AuthRequest, res) => {
  const targetId = Number(req.params.id);
  db.prepare(`DELETE FROM blocked_users WHERE blocker_id = ? AND blocked_id = ?`).run(req.user!.id, targetId);
  res.json({ ok: true });
});

// Messaging
app.get('/api/messages/threads', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const accepted = db
    .prepare(
      `SELECT c.id as connection_id,
              CASE WHEN c.requester_id = ? THEN c.receiver_id ELSE c.requester_id END as peer_id
       FROM connections c
       WHERE (c.requester_id = ? OR c.receiver_id = ?) AND c.status = 'accepted'`
    )
    .all(userId, userId, userId) as Array<{ connection_id: number; peer_id: number }>;

  const threads = accepted.map((row) => {
    const peer = db
      .prepare('SELECT id, full_name, role, institution, avatar_url FROM users WHERE id = ?')
      .get(row.peer_id) as any;
    const lastMsg = db
      .prepare(
        `SELECT * FROM messages
         WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
         ORDER BY created_at DESC, id DESC LIMIT 1`
      )
      .get(userId, row.peer_id, row.peer_id, userId) as any;
    const unread = db
      .prepare('SELECT COUNT(*) as cnt FROM messages WHERE sender_id = ? AND receiver_id = ? AND is_read = 0')
      .get(row.peer_id, userId) as { cnt: number };

    return {
      peer: { ...peer, online: isUserOnline(row.peer_id) },
      last_message: lastMsg || null,
      unread_count: unread.cnt,
    };
  });

  res.json({ threads });
});

app.get('/api/messages/:peerId', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const peerId = Number(req.params.peerId);

  db.prepare('UPDATE messages SET is_read = 1 WHERE sender_id = ? AND receiver_id = ? AND is_read = 0').run(
    peerId,
    userId
  );

  const msgs = db
    .prepare(
      `SELECT * FROM messages
       WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
       ORDER BY created_at ASC, id ASC`
    )
    .all(userId, peerId, peerId, userId);

  res.json({ messages: msgs });
});

app.post('/api/messages', requireAuth, (req: AuthRequest, res) => {
  const senderId = req.user!.id;
  const { receiver_id, content, attachment_type, attachment_id, attachment_title } = req.body || {};
  const receiverId = Number(receiver_id);
  if (!receiverId || (!content && !attachment_id)) {
    res.status(400).json({ error: 'Recipient and message content are required.' });
    return;
  }

  const blocked = db
    .prepare(
      `SELECT id FROM blocked_users WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`
    )
    .get(senderId, receiverId, receiverId, senderId);
  if (blocked) {
    res.status(403).json({ error: 'Messaging is disabled between blocked accounts.' });
    return;
  }

  const conn = db
    .prepare(
      `SELECT id FROM connections WHERE ((requester_id = ? AND receiver_id = ?) OR (requester_id = ? AND receiver_id = ?)) AND status = 'accepted'`
    )
    .get(senderId, receiverId, receiverId, senderId);
  if (!conn) {
    res.status(403).json({ error: 'You can only send direct messages to accepted connections.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO messages (sender_id, receiver_id, content, attachment_type, attachment_id, attachment_title, is_read)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      senderId,
      receiverId,
      String(content || '').trim(),
      String(attachment_type || ''),
      attachment_id ? Number(attachment_id) : null,
      String(attachment_title || '')
    );

  const created = db.prepare('SELECT * FROM messages WHERE id = ?').get(Number(info.lastInsertRowid));
  emitToUser(receiverId, 'message:new', created);
  emitToUser(senderId, 'message:new', created);

  createAndEmitNotification({
    userId: receiverId,
    type: 'new_message',
    title: 'New Message',
    body: `${req.user!.full_name}: ${String(content || attachment_title || 'Shared an academic item').slice(0, 70)}`,
    link: '/messages',
  });

  res.status(201).json({ message: created });
});

// Notifications
app.get('/api/notifications', requireAuth, (req: AuthRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.user!.id);
  res.json({ notifications: rows });
});

app.put('/api/notifications/:id/read', requireAuth, (req: AuthRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    Number(req.params.id),
    req.user!.id
  );
  res.json({ ok: true });
});

app.put('/api/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

// ============================================================
// 6. RESEARCH WORKSPACE (PROJECTS, MEMBERS, TASKS, MILESTONES, NOTES, COLLAB FINDER)
// ============================================================
app.get('/api/projects', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT DISTINCT rp.*, u.full_name as owner_name, pm.status as my_membership_status, pm.role_in_project
       FROM research_projects rp
       JOIN users u ON u.id = rp.owner_id
       LEFT JOIN project_members pm ON pm.project_id = rp.id AND pm.user_id = ?
       WHERE rp.owner_id = ? OR pm.user_id = ?
       ORDER BY rp.updated_at DESC`
    )
    .all(userId, userId, userId) as any[];

  const enriched = rows.map((p) => {
    const membersCount = (
      db.prepare(`SELECT COUNT(*) as c FROM project_members WHERE project_id = ? AND status = 'active'`).get(p.id) as {
        c: number;
      }
    ).c;
    const tasksTotal = (db.prepare(`SELECT COUNT(*) as c FROM project_tasks WHERE project_id = ?`).get(p.id) as { c: number })
      .c;
    const tasksDone = (
      db.prepare(`SELECT COUNT(*) as c FROM project_tasks WHERE project_id = ? AND status = 'done'`).get(p.id) as {
        c: number;
      }
    ).c;
    return {
      ...p,
      objectives: parseJsonArray(p.objectives_json),
      members_count: membersCount,
      tasks_total: tasksTotal,
      tasks_done: tasksDone,
    };
  });

  res.json({ projects: enriched });
});

app.post('/api/projects', requireAuth, (req: AuthRequest, res) => {
  const { title, abstract, domain, objectives, status, deadline } = req.body || {};
  if (!title || !abstract || !domain) {
    res.status(400).json({ error: 'Project title, abstract, and research domain are required.' });
    return;
  }
  const validStatus = [
    'Planning',
    'Literature Review',
    'Research in Progress',
    'Drafting',
    'Under Review',
    'Published',
    'Completed',
  ].includes(status)
    ? status
    : 'Planning';

  const info = db
    .prepare(
      `INSERT INTO research_projects (owner_id, title, abstract, domain, objectives_json, status, roadmap_step, deadline)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .run(
      req.user!.id,
      String(title).trim(),
      String(abstract).trim(),
      String(domain).trim(),
      JSON.stringify(Array.isArray(objectives) ? objectives : []),
      validStatus,
      String(deadline || '').trim()
    );

  const projectId = Number(info.lastInsertRowid);
  db.prepare(
    `INSERT INTO project_members (project_id, user_id, role_in_project, status) VALUES (?, ?, 'Principal Investigator', 'active')`
  ).run(projectId, req.user!.id);

  res.status(201).json({ id: projectId });
});

app.get('/api/projects/:id', requireAuth, (req: AuthRequest, res) => {
  const projectId = Number(req.params.id);
  const project = db
    .prepare(
      `SELECT rp.*, u.full_name as owner_name
       FROM research_projects rp JOIN users u ON u.id = rp.owner_id WHERE rp.id = ?`
    )
    .get(projectId) as any;

  if (!project) {
    res.status(404).json({ error: 'Research project not found.' });
    return;
  }

  const membership = db
    .prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?')
    .get(projectId, req.user!.id);
  if (!membership && project.owner_id !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You are not a member of this project.' });
    return;
  }

  const members = db
    .prepare(
      `SELECT pm.*, u.full_name, u.email, u.role as user_role, u.institution, u.avatar_url
       FROM project_members pm JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = ?`
    )
    .all(projectId);

  const tasks = db
    .prepare(
      `SELECT pt.*, u.full_name as assignee_name
       FROM project_tasks pt LEFT JOIN users u ON u.id = pt.assigned_to
       WHERE pt.project_id = ? ORDER BY pt.created_at DESC`
    )
    .all(projectId);

  const notes = db
    .prepare(
      `SELECT pn.*, u.full_name as author_name
       FROM project_notes pn JOIN users u ON u.id = pn.author_id
       WHERE pn.project_id = ? ORDER BY pn.created_at DESC`
    )
    .all(projectId);

  const milestones = db
    .prepare('SELECT * FROM project_milestones WHERE project_id = ? ORDER BY target_date ASC')
    .all(projectId);

  const resources = db
    .prepare(
      `SELECT r.id, r.title, r.category, r.file_type, r.file_size, r.author_name, pr.added_at
       FROM project_resources pr JOIN resources r ON r.id = pr.resource_id
       WHERE pr.project_id = ?`
    )
    .all(projectId);

  res.json({
    project: {
      ...project,
      objectives: parseJsonArray(project.objectives_json),
      members,
      tasks,
      notes,
      milestones,
      resources,
    },
  });
});

app.put('/api/projects/:id', requireAuth, (req: AuthRequest, res) => {
  const projectId = Number(req.params.id);
  const member = db
    .prepare(`SELECT id FROM project_members WHERE project_id = ? AND user_id = ? AND status = 'active'`)
    .get(projectId, req.user!.id);
  if (!member) {
    res.status(403).json({ error: 'Active project membership required.' });
    return;
  }
  const { status, roadmap_step, deadline } = req.body || {};
  const existing = db.prepare('SELECT * FROM research_projects WHERE id = ?').get(projectId) as any;
  db.prepare(
    `UPDATE research_projects SET status = ?, roadmap_step = ?, deadline = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
  ).run(
    status || existing.status,
    roadmap_step ? Math.min(10, Math.max(1, Number(roadmap_step))) : existing.roadmap_step,
    deadline !== undefined ? String(deadline) : existing.deadline,
    projectId
  );
  res.json({ ok: true });
});

app.post('/api/projects/:id/invite', requireAuth, (req: AuthRequest, res) => {
  const projectId = Number(req.params.id);
  const { user_id, role_in_project } = req.body || {};
  const targetUserId = Number(user_id);
  const project = db.prepare('SELECT * FROM research_projects WHERE id = ?').get(projectId) as any;
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  db.prepare(
    `INSERT OR IGNORE INTO project_members (project_id, user_id, role_in_project, status)
     VALUES (?, ?, ?, 'invited')`
  ).run(projectId, targetUserId, String(role_in_project || 'Collaborator').trim());

  createAndEmitNotification({
    userId: targetUserId,
    type: 'project_invite',
    title: 'Research Project Invitation',
    body: `${req.user!.full_name} invited you to collaborate on "${project.title}".`,
    link: `/workspace/${projectId}`,
  });

  res.status(201).json({ ok: true });
});

app.put('/api/projects/:id/accept-invite', requireAuth, (req: AuthRequest, res) => {
  const projectId = Number(req.params.id);
  db.prepare(`UPDATE project_members SET status = 'active' WHERE project_id = ? AND user_id = ?`).run(
    projectId,
    req.user!.id
  );
  res.json({ ok: true });
});

app.post('/api/projects/:id/tasks', requireAuth, (req: AuthRequest, res) => {
  const projectId = Number(req.params.id);
  const { title, description, assigned_to, due_date } = req.body || {};
  if (!title) {
    res.status(400).json({ error: 'Task title is required.' });
    return;
  }
  const info = db
    .prepare(
      `INSERT INTO project_tasks (project_id, title, description, assigned_to, status, due_date)
       VALUES (?, ?, ?, ?, 'todo', ?)`
    )
    .run(
      projectId,
      String(title).trim(),
      String(description || '').trim(),
      assigned_to ? Number(assigned_to) : null,
      String(due_date || '').trim()
    );

  if (assigned_to && Number(assigned_to) !== req.user!.id) {
    createAndEmitNotification({
      userId: Number(assigned_to),
      type: 'task_assigned',
      title: 'New Research Task Assigned',
      body: `You were assigned "${String(title).trim()}".`,
      link: `/workspace/${projectId}`,
    });
  }

  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/projects/:id/tasks/:taskId', requireAuth, (req: AuthRequest, res) => {
  const taskId = Number(req.params.taskId);
  const { status } = req.body || {};
  if (!['todo', 'in_progress', 'done'].includes(status)) {
    res.status(400).json({ error: 'Invalid task status.' });
    return;
  }
  db.prepare('UPDATE project_tasks SET status = ? WHERE id = ? AND project_id = ?').run(
    status,
    taskId,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.post('/api/projects/:id/notes', requireAuth, (req: AuthRequest, res) => {
  const projectId = Number(req.params.id);
  const { title, content } = req.body || {};
  if (!title || !content) {
    res.status(400).json({ error: 'Note title and content are required.' });
    return;
  }
  const info = db
    .prepare('INSERT INTO project_notes (project_id, author_id, title, content) VALUES (?, ?, ?, ?)')
    .run(projectId, req.user!.id, String(title).trim(), String(content).trim());
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.post('/api/projects/:id/milestones', requireAuth, (req: AuthRequest, res) => {
  const projectId = Number(req.params.id);
  const { title, target_date } = req.body || {};
  if (!title) {
    res.status(400).json({ error: 'Milestone title is required.' });
    return;
  }
  const info = db
    .prepare('INSERT INTO project_milestones (project_id, title, target_date, is_completed) VALUES (?, ?, ?, 0)')
    .run(projectId, String(title).trim(), String(target_date || '').trim());
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/projects/:id/milestones/:mId', requireAuth, (req: AuthRequest, res) => {
  db.prepare('UPDATE project_milestones SET is_completed = ? WHERE id = ? AND project_id = ?').run(
    req.body?.is_completed ? 1 : 0,
    Number(req.params.mId),
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.post('/api/projects/:id/resources', requireAuth, (req: AuthRequest, res) => {
  const projectId = Number(req.params.id);
  const resourceId = Number(req.body?.resource_id);
  db.prepare('INSERT OR IGNORE INTO project_resources (project_id, resource_id, added_by) VALUES (?, ?, ?)').run(
    projectId,
    resourceId,
    req.user!.id
  );
  res.status(201).json({ ok: true });
});

// Collaboration Finder
app.get('/api/collaborations', optionalAuth, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT co.*, u.full_name as author_name, u.institution as author_institution, u.role as author_role
       FROM collaboration_opportunities co
       JOIN users u ON u.id = co.author_id
       ORDER BY co.created_at DESC`
    )
    .all() as any[];
  res.json({
    opportunities: rows.map((o) => ({
      ...o,
      needed_skills: parseJsonArray(o.needed_skills_json),
    })),
  });
});

app.post('/api/collaborations', requireAuth, (req: AuthRequest, res) => {
  const { title, description, domain, needed_skills, opportunity_type } = req.body || {};
  if (!title || !description || !domain) {
    res.status(400).json({ error: 'Title, description, and research domain are required.' });
    return;
  }
  const info = db
    .prepare(
      `INSERT INTO collaboration_opportunities (author_id, title, description, domain, needed_skills_json, opportunity_type, status)
       VALUES (?, ?, ?, ?, ?, ?, 'open')`
    )
    .run(
      req.user!.id,
      String(title).trim(),
      String(description).trim(),
      String(domain).trim(),
      JSON.stringify(Array.isArray(needed_skills) ? needed_skills : []),
      String(opportunity_type || 'Co-Researcher').trim()
    );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

// ============================================================
// 7. RESEARCH TOPIC EXPLORER & DISCUSSION FORUM & RECOMMENDATIONS
// ============================================================
app.get('/api/recommendations', requireAuth, (req: AuthRequest, res) => {
  res.json(getSmartRecommendations(req.user!.id));
});

app.get('/api/topics/explore', optionalAuth, (req, res) => {
  const query = String(req.query.q || 'Machine Learning in Healthcare').trim();
  const matchedScholars = matchScholars({ topic: query }).slice(0, 6);

  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const resources = (
    db
      .prepare(
        `SELECT r.*, u.full_name as uploader_name
         FROM resources r JOIN users u ON u.id = r.uploader_id
         WHERE r.access_permission = 'public' AND r.is_flagged = 0`
      )
      .all() as any[]
  )
    .filter((r) => {
      const hay = `${r.title} ${r.description} ${r.subject} ${r.tags_json}`.toLowerCase();
      return terms.length === 0 || terms.some((t) => hay.includes(t));
    })
    .slice(0, 6)
    .map((r) => ({ ...r, tags: parseJsonArray(r.tags_json) }));

  const discussions = (
    db
      .prepare(
        `SELECT rd.*, u.full_name as author_name
         FROM research_discussions rd JOIN users u ON u.id = rd.author_id
         ORDER BY rd.upvotes DESC`
      )
      .all() as any[]
  )
    .filter((d) => {
      const hay = `${d.title} ${d.body} ${d.domain} ${d.tags_json}`.toLowerCase();
      return terms.length === 0 || terms.some((t) => hay.includes(t));
    })
    .slice(0, 5)
    .map((d) => ({ ...d, tags: parseJsonArray(d.tags_json) }));

  const opportunities = (
    db
      .prepare(
        `SELECT co.*, u.full_name as author_name, u.institution as author_institution
         FROM collaboration_opportunities co JOIN users u ON u.id = co.author_id WHERE co.status = 'open'`
      )
      .all() as any[]
  )
    .filter((o) => {
      const hay = `${o.title} ${o.description} ${o.domain} ${o.needed_skills_json}`.toLowerCase();
      return terms.length === 0 || terms.some((t) => hay.includes(t));
    })
    .map((o) => ({ ...o, needed_skills: parseJsonArray(o.needed_skills_json) }));

  const relatedDomainsSet = new Set<string>();
  const similarTopicsSet = new Set<string>();
  for (const s of matchedScholars) {
    s.research_domains.forEach((d) => relatedDomainsSet.add(d));
    s.specializations.forEach((sp) => similarTopicsSet.add(sp));
  }

  res.json({
    query,
    related_domains: Array.from(relatedDomainsSet).slice(0, 8),
    similar_topics: Array.from(similarTopicsSet).slice(0, 10),
    scholars: matchedScholars,
    resources,
    discussions,
    opportunities,
  });
});

app.get('/api/discussions', optionalAuth, (req, res) => {
  const domain = String(req.query.domain || 'All');
  const rows = db
    .prepare(
      `SELECT rd.*, u.full_name as author_name, u.institution as author_institution, u.role as author_role
       FROM research_discussions rd
       JOIN users u ON u.id = rd.author_id
       ORDER BY rd.created_at DESC`
    )
    .all() as any[];

  const filtered = domain !== 'All' ? rows.filter((r) => r.domain === domain) : rows;
  const enriched = filtered.map((d) => {
    const replies = db
      .prepare(
        `SELECT dr.*, u.full_name as author_name, u.role as author_role, u.institution as author_institution
         FROM discussion_replies dr JOIN users u ON u.id = dr.author_id
         WHERE dr.discussion_id = ? ORDER BY dr.created_at ASC`
      )
      .all(d.id);
    return {
      ...d,
      tags: parseJsonArray(d.tags_json),
      replies,
    };
  });

  res.json({ discussions: enriched });
});

app.post('/api/discussions', requireAuth, (req: AuthRequest, res) => {
  const { domain, title, body, tags } = req.body || {};
  if (!domain || !title || !body) {
    res.status(400).json({ error: 'Domain, title, and discussion body are required.' });
    return;
  }
  const info = db
    .prepare(`INSERT INTO research_discussions (author_id, domain, title, body, tags_json) VALUES (?, ?, ?, ?, ?)`)
    .run(
      req.user!.id,
      String(domain).trim(),
      String(title).trim(),
      String(body).trim(),
      JSON.stringify(Array.isArray(tags) ? tags : [])
    );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.post('/api/discussions/:id/replies', requireAuth, (req: AuthRequest, res) => {
  const discussionId = Number(req.params.id);
  const body = String(req.body?.body || '').trim();
  if (!body) {
    res.status(400).json({ error: 'Reply cannot be empty.' });
    return;
  }
  db.prepare('INSERT INTO discussion_replies (discussion_id, author_id, body) VALUES (?, ?, ?)').run(
    discussionId,
    req.user!.id,
    body
  );
  res.status(201).json({ ok: true });
});

app.post('/api/discussions/:id/upvote', requireAuth, (req, res) => {
  db.prepare('UPDATE research_discussions SET upvotes = upvotes + 1 WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ============================================================
// 8. REPORTING, DASHBOARD ANALYTICS & ADMIN CONSOLE
// ============================================================
app.post('/api/reports', requireAuth, (req: AuthRequest, res) => {
  const { target_type, target_id, reason, details } = req.body || {};
  if (!['resource', 'user', 'discussion'].includes(target_type) || !target_id || !reason) {
    res.status(400).json({ error: 'Target type, target ID, and reason are required.' });
    return;
  }
  db.prepare(
    `INSERT INTO user_reports (reporter_id, target_type, target_id, reason, details, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`
  ).run(req.user!.id, target_type, Number(target_id), String(reason).trim(), String(details || '').trim());
  res.status(201).json({ ok: true });
});

app.get('/api/users/directory', requireAuth, (req: AuthRequest, res) => {
  const users = db
    .prepare(
      `SELECT id, full_name, role, institution, department, avatar_url
       FROM users WHERE status = 'active' AND id != ? AND role != 'admin'
       ORDER BY full_name ASC`
    )
    .all(req.user!.id);
  res.json({ users });
});

app.get('/api/dashboard/scholar', requireAuth, requireRole('scholar'), (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const full = getFullUserRecord(userId);
  const pubs = full.publications || [];
  const totalCitations = pubs.reduce((acc: number, p: any) => acc + (Number(p.citation_count) || 0), 0);

  const sharedResources = db
    .prepare('SELECT id, title, category, downloads_count, likes_count, created_at FROM resources WHERE uploader_id = ?')
    .all(userId);

  const pendingConnections = db
    .prepare(
      `SELECT c.*, u.full_name as requester_name, u.institution as requester_institution, u.role as requester_role
       FROM connections c JOIN users u ON u.id = c.requester_id
       WHERE c.receiver_id = ? AND c.status = 'pending'`
    )
    .all(userId);

  const mentorshipRequests = db
    .prepare(
      `SELECT mr.*, u.full_name as student_name, u.institution as student_institution
       FROM mentorship_requests mr JOIN users u ON u.id = mr.student_id
       WHERE mr.scholar_id = ? ORDER BY mr.created_at DESC`
    )
    .all(userId);

  const projects = db
    .prepare(
      `SELECT rp.*, pm.role_in_project
       FROM research_projects rp JOIN project_members pm ON pm.project_id = rp.id
       WHERE pm.user_id = ? AND pm.status = 'active'
       ORDER BY rp.deadline ASC`
    )
    .all(userId);

  // Profile completion calculation
  let completion = 25;
  if (full.bio) completion += 15;
  if (full.scholar_profile?.qualifications) completion += 15;
  if (full.scholar_profile?.research_domains?.length) completion += 15;
  if (pubs.length > 0) completion += 15;
  if (full.scholar_profile?.availability_slots?.length) completion += 15;

  res.json({
    profile_completion: Math.min(100, completion),
    verification_status: full.scholar_profile?.verification_status || 'unverified',
    publications_count: pubs.length,
    total_citations: totalCitations,
    publications: pubs,
    shared_resources: sharedResources,
    pending_connections: pendingConnections,
    mentorship_requests: mentorshipRequests,
    projects,
  });
});

app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
  const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const totalScholars = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'scholar'`).get() as { c: number }).c;
  const verifiedScholars = (
    db.prepare(`SELECT COUNT(*) as c FROM scholar_profiles WHERE verification_status = 'verified'`).get() as { c: number }
  ).c;
  const totalResources = (db.prepare('SELECT COUNT(*) as c FROM resources').get() as { c: number }).c;
  const totalDownloads = (
    db.prepare('SELECT COALESCE(SUM(downloads_count), 0) as s FROM resources').get() as { s: number }
  ).s;
  const activeProjects = (db.prepare('SELECT COUNT(*) as c FROM research_projects').get() as { c: number }).c;
  const pendingVerifications = (
    db.prepare(`SELECT COUNT(*) as c FROM scholar_verification_requests WHERE status = 'pending'`).get() as { c: number }
  ).c;
  const pendingReports = (
    db.prepare(`SELECT COUNT(*) as c FROM user_reports WHERE status = 'pending'`).get() as { c: number }
  ).c;

  const categoryBreakdown = db
    .prepare(
      `SELECT category, COUNT(*) as count, COALESCE(SUM(downloads_count), 0) as downloads
       FROM resources GROUP BY category ORDER BY count DESC`
    )
    .all();

  const users = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.institution, u.status, u.created_at,
              sp.verification_status
       FROM users u
       LEFT JOIN scholar_profiles sp ON sp.user_id = u.id
       ORDER BY u.created_at DESC`
    )
    .all();

  const verifications = db
    .prepare(
      `SELECT svr.*, u.full_name as scholar_name, u.email as scholar_email, u.institution as scholar_institution
       FROM scholar_verification_requests svr
       JOIN users u ON u.id = svr.scholar_id
       ORDER BY svr.created_at DESC`
    )
    .all();

  const reports = db
    .prepare(
      `SELECT ur.*, u.full_name as reporter_name
       FROM user_reports ur
       JOIN users u ON u.id = ur.reporter_id
       ORDER BY ur.created_at DESC`
    )
    .all();

  const categories = db.prepare('SELECT * FROM resource_categories ORDER BY sort_order ASC').all();

  res.json({
    stats: {
      total_users: totalUsers,
      total_scholars: totalScholars,
      verified_scholars: verifiedScholars,
      total_resources: totalResources,
      total_downloads: totalDownloads,
      active_projects: activeProjects,
      pending_verifications: pendingVerifications,
      pending_reports: pendingReports,
    },
    category_breakdown: categoryBreakdown,
    users,
    verifications,
    reports,
    categories,
  });
});

app.put('/api/admin/verifications/:id', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  const reqId = Number(req.params.id);
  const { status, admin_notes } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Invalid verification decision.' });
    return;
  }
  const ver = db.prepare('SELECT * FROM scholar_verification_requests WHERE id = ?').get(reqId) as any;
  if (!ver) {
    res.status(404).json({ error: 'Verification request not found.' });
    return;
  }

  db.prepare(
    `UPDATE scholar_verification_requests
     SET status = ?, admin_notes = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(status, String(admin_notes || '').trim(), req.user!.id, reqId);

  const scholarStatus = status === 'approved' ? 'verified' : 'unverified';
  db.prepare('UPDATE scholar_profiles SET verification_status = ? WHERE user_id = ?').run(
    scholarStatus,
    ver.scholar_id
  );
  if (status === 'approved') {
    db.prepare('UPDATE scholar_publications SET is_verified = 1 WHERE scholar_id = ?').run(ver.scholar_id);
  }

  createAndEmitNotification({
    userId: ver.scholar_id,
    type: 'verification_update',
    title: status === 'approved' ? 'Scholar Credentials Verified' : 'Verification Update',
    body:
      status === 'approved'
        ? 'Your academic credentials and publications have been verified by the administration team.'
        : `Your verification request requires additional details: ${admin_notes || 'Please review your credentials.'}`,
    link: '/profile',
  });

  res.json({ ok: true });
});

app.put('/api/admin/users/:id/status', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  const targetId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['active', 'suspended'].includes(status)) {
    res.status(400).json({ error: 'Invalid user status.' });
    return;
  }
  if (targetId === req.user!.id) {
    res.status(400).json({ error: 'Cannot suspend your own admin account.' });
    return;
  }
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, targetId);
  res.json({ ok: true });
});

app.put('/api/admin/reports/:id', requireAuth, requireRole('admin'), (req, res) => {
  const reportId = Number(req.params.id);
  const { status, admin_resolution, flag_resource } = req.body || {};
  const rep = db.prepare('SELECT * FROM user_reports WHERE id = ?').get(reportId) as any;
  if (!rep) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  db.prepare('UPDATE user_reports SET status = ?, admin_resolution = ? WHERE id = ?').run(
    ['resolved', 'dismissed'].includes(status) ? status : 'resolved',
    String(admin_resolution || '').trim(),
    reportId
  );
  if (flag_resource && rep.target_type === 'resource') {
    db.prepare('UPDATE resources SET is_flagged = 1 WHERE id = ?').run(rep.target_id);
  }
  res.json({ ok: true });
});

app.post('/api/admin/categories', requireAuth, requireRole('admin'), (req, res) => {
  const { name, description } = req.body || {};
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const slug = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  db.prepare('INSERT OR IGNORE INTO resource_categories (name, slug, description, sort_order) VALUES (?, ?, ?, 99)').run(
    String(name).trim(),
    slug,
    String(description || '').trim()
  );
  res.status(201).json({ ok: true });
});

// Public summary stats for Landing Page
app.get('/api/public/summary', (_req, res) => {
  const verifiedScholarsCount = (
    db.prepare(`SELECT COUNT(*) as c FROM scholar_profiles WHERE verification_status = 'verified'`).get() as { c: number }
  ).c;
  const resourcesCount = (
    db.prepare(`SELECT COUNT(*) as c FROM resources WHERE access_permission = 'public' AND is_flagged = 0`).get() as {
      c: number;
    }
  ).c;
  const projectsCount = (db.prepare(`SELECT COUNT(*) as c FROM research_projects`).get() as { c: number }).c;
  const publicationsCount = (db.prepare(`SELECT COUNT(*) as c FROM scholar_publications`).get() as { c: number }).c;

  const featuredScholars = matchScholars({ sortBy: 'publications' }).slice(0, 3);
  const featuredResources = db
    .prepare(
      `SELECT r.id, r.title, r.category, r.subject, r.author_name, r.downloads_count, r.file_size, r.license_type, r.created_at
       FROM resources r WHERE r.access_permission = 'public' AND r.is_flagged = 0
       ORDER BY r.downloads_count DESC LIMIT 3`
    )
    .all();

  res.json({
    stats: {
      verified_scholars: verifiedScholarsCount,
      public_resources: resourcesCount,
      active_projects: projectsCount,
      indexed_publications: publicationsCount,
    },
    featured_scholars: featuredScholars,
    featured_resources: featuredResources,
  });
});

// ============================================================
// VITE MIDDLEWARE & STATIC ASSETS
// ============================================================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ScholarShare server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
