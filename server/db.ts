import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { ensureSeedPdf } from './pdfGen.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'scholarshare.db'));

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, key] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'scholar', 'admin')),
      avatar_url TEXT DEFAULT '',
      institution TEXT DEFAULT '',
      department TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      online_status INTEGER NOT NULL DEFAULT 0,
      last_seen TEXT DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      degree TEXT DEFAULT '',
      graduation_year TEXT DEFAULT '',
      skills_json TEXT NOT NULL DEFAULT '[]',
      research_interests_json TEXT NOT NULL DEFAULT '[]',
      current_research_topic TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS scholar_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      designation TEXT DEFAULT '',
      qualifications TEXT DEFAULT '',
      research_domains_json TEXT NOT NULL DEFAULT '[]',
      specializations_json TEXT NOT NULL DEFAULT '[]',
      methodologies_json TEXT NOT NULL DEFAULT '[]',
      years_experience INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_status IN ('unverified', 'pending', 'verified')),
      mentorship_available INTEGER NOT NULL DEFAULT 1,
      mentorship_capacity INTEGER NOT NULL DEFAULT 3,
      mentorship_services_json TEXT NOT NULL DEFAULT '[]',
      collaboration_interests_json TEXT NOT NULL DEFAULT '[]',
      orcid_url TEXT DEFAULT '',
      google_scholar_url TEXT DEFAULT '',
      availability_slots_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS scholar_publications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scholar_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      journal_name TEXT NOT NULL,
      publication_date TEXT NOT NULL,
      doi TEXT DEFAULT '',
      publication_url TEXT DEFAULT '',
      citation_count INTEGER NOT NULL DEFAULT 0,
      keywords_json TEXT NOT NULL DEFAULT '[]',
      abstract TEXT DEFAULT '',
      is_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS scholar_verification_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scholar_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      credential_summary TEXT NOT NULL,
      evidence_url TEXT DEFAULT '',
      orcid_id TEXT DEFAULT '',
      institution_email TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      admin_notes TEXT DEFAULT '',
      reviewed_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS resource_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uploader_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      author_name TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      access_permission TEXT NOT NULL DEFAULT 'public' CHECK(access_permission IN ('public', 'private', 'restricted')),
      allowed_user_ids_json TEXT NOT NULL DEFAULT '[]',
      license_type TEXT NOT NULL DEFAULT 'CC BY 4.0',
      copyright_declaration INTEGER NOT NULL DEFAULT 1,
      version TEXT NOT NULL DEFAULT '1.0',
      downloads_count INTEGER NOT NULL DEFAULT 0,
      likes_count INTEGER NOT NULL DEFAULT 0,
      is_flagged INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS resource_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      version_number TEXT NOT NULL,
      changelog TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS resource_downloads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      downloaded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS resource_bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(resource_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS resource_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL DEFAULT 5 CHECK(rating >= 1 AND rating <= 5),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(resource_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS resource_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reading_lists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      topic TEXT DEFAULT '',
      is_shared INTEGER NOT NULL DEFAULT 1,
      resource_ids_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS connections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected')),
      message TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(requester_id, receiver_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      attachment_type TEXT DEFAULT '',
      attachment_id INTEGER,
      attachment_title TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS blocked_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(blocker_id, blocked_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mentorship_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scholar_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      topic TEXT NOT NULL,
      research_stage TEXT DEFAULT '',
      message TEXT NOT NULL,
      preferred_slot TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected', 'completed')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS mentorship_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL REFERENCES mentorship_requests(id) ON DELETE CASCADE,
      scholar_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scheduled_slot TEXT NOT NULL,
      agenda TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'completed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS scholar_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scholar_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reviewer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL,
      interaction_type TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(scholar_id, reviewer_id)
    );

    CREATE TABLE IF NOT EXISTS research_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      abstract TEXT NOT NULL,
      domain TEXT NOT NULL,
      objectives_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'Planning' CHECK(status IN ('Planning', 'Literature Review', 'Research in Progress', 'Drafting', 'Under Review', 'Published', 'Completed')),
      roadmap_step INTEGER NOT NULL DEFAULT 1,
      deadline TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS project_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_in_project TEXT NOT NULL DEFAULT 'Collaborator',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('invited', 'active')),
      joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(project_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS project_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo', 'in_progress', 'done')),
      due_date TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS project_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS project_milestones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      target_date TEXT DEFAULT '',
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS project_resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
      resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      added_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(project_id, resource_id)
    );

    CREATE TABLE IF NOT EXISTS research_discussions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      domain TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      upvotes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS discussion_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      discussion_id INTEGER NOT NULL REFERENCES research_discussions(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS collaboration_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      domain TEXT NOT NULL,
      needed_skills_json TEXT NOT NULL DEFAULT '[]',
      opportunity_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'closed')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL CHECK(target_type IN ('resource', 'user', 'discussion')),
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'resolved', 'dismissed')),
      admin_resolution TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS admin_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category);
    CREATE INDEX IF NOT EXISTS idx_resources_uploader ON resources(uploader_id);
    CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages(sender_id, receiver_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_publications_scholar ON scholar_publications(scholar_id);
  `);

  seedCategories();
  seedDemoData();
}

function seedCategories() {
  const existing = db.prepare('SELECT COUNT(*) as c FROM resource_categories').get() as { c: number };
  if (existing.c > 0) return;

  const categories = [
    ['Books and E-books', 'books-ebooks', 'Open-access academic textbooks and monographs', 1],
    ['Research Papers', 'research-papers', 'Preprints, conference papers, and working manuscripts', 2],
    ['Journal Articles', 'journal-articles', 'Peer-reviewed open-access journal articles', 3],
    ['PDFs and Study Materials', 'study-materials', 'Comprehensive course packets and reading guides', 4],
    ['Lecture Notes', 'lecture-notes', 'University lecture slides and annotated notes', 5],
    ['Project Reports', 'project-reports', 'Capstone, lab, and technical project reports', 6],
    ['Research Datasets', 'research-datasets', 'Curated CSV/JSON benchmarks and metadata dictionaries', 7],
    ['Presentations', 'presentations', 'Symposium, seminar, and conference slide decks', 8],
    ['Programming Resources', 'programming-resources', 'Reproducible research notebooks, scripts, and benchmarks', 9],
    ['Thesis and Dissertation Materials', 'thesis-dissertations', 'Graduate theses, proposals, and defense decks', 10],
    ['Tutorials and Learning Guides', 'tutorials-guides', 'Step-by-step methodology and tooling handbooks', 11],
  ];

  const stmt = db.prepare(
    'INSERT INTO resource_categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)'
  );
  for (const cat of categories) {
    stmt.run(cat[0], cat[1], cat[2], cat[3]);
  }
}

function seedDemoData() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
  if (userCount.c > 0) return;

  const demoPass = hashPassword('ScholarDemo2026!');

  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, full_name, role, avatar_url, institution, department, bio, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `);

  // 1: Student Arjun Mehta
  const arjun = insertUser.run(
    'arjun.mehta@stanford-demo.edu',
    demoPass,
    'Arjun Mehta',
    'student',
    '/src/assets/images/avatar_student_arjun_1795885276525.jpg',
    'Pacific Institute of Technology',
    'Department of Computer Science & Biomedical Informatics',
    'Graduate researcher investigating interpretable deep learning models for clinical triage and medical imaging diagnostics.'
  );
  const arjunId = Number(arjun.lastInsertRowid);

  db.prepare(`
    INSERT INTO student_profiles (user_id, degree, graduation_year, skills_json, research_interests_json, current_research_topic)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    arjunId,
    'M.S. in Computer Science',
    '2027',
    JSON.stringify(['Python', 'PyTorch', 'Medical Image Segmentation', 'Biostatistics', 'LaTeX']),
    JSON.stringify(['Machine Learning', 'Healthcare', 'Medical Image Processing', 'Deep Learning', 'Explainable AI']),
    'Machine Learning in Healthcare: Uncertainty-Aware Chest Radiograph Classification'
  );

  // 2: Scholar Dr. Elena Rostova (Verified)
  const elena = insertUser.run(
    'elena.rostova@medai-demo.edu',
    demoPass,
    'Dr. Elena Rostova',
    'scholar',
    '/src/assets/images/avatar_scholar_elena_1795885276439.jpg',
    'Johns Hopkins Center for Computational Medicine',
    'Biomedical Engineering & Clinical AI',
    'Associate Professor leading the Clinical Vision Lab. Focuses on trustworthy deep learning, medical image segmentation, and multi-center radiology validation.'
  );
  const elenaId = Number(elena.lastInsertRowid);

  db.prepare(`
    INSERT INTO scholar_profiles (
      user_id, designation, qualifications, research_domains_json, specializations_json, methodologies_json,
      years_experience, verification_status, mentorship_available, mentorship_capacity,
      mentorship_services_json, collaboration_interests_json, orcid_url, google_scholar_url, availability_slots_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    elenaId,
    'Associate Professor of Biomedical AI',
    'Ph.D. Biomedical Engineering, M.S. Applied Mathematics',
    JSON.stringify(['Machine Learning', 'Healthcare', 'Medical Image Processing', 'Artificial Intelligence in Medicine']),
    JSON.stringify(['Deep Learning', 'Radiology Vision Transformers', 'Clinical Model Calibration', 'Federated Learning']),
    JSON.stringify(['Experimental Benchmark Studies', 'Systematic Literature Review', 'Multi-center Prospective Validation']),
    11,
    'verified',
    1,
    4,
    JSON.stringify(['Research Methodology Design', 'Paper Writing & Structural Review', 'Journal Selection (IEEE TMI / Nature Digital Medicine)', 'Peer Review Response Strategy']),
    JSON.stringify(['Multi-institutional radiology datasets', 'Graduate co-authorship on clinical AI safety']),
    'https://orcid.org/0000-0002-1825-0097',
    'https://scholar.google.com',
    JSON.stringify(['Tue 14:00 - 15:30 UTC', 'Thu 16:00 - 17:30 UTC', 'Fri 10:00 - 11:00 UTC'])
  );

  const insertPub = db.prepare(`
    INSERT INTO scholar_publications (scholar_id, title, journal_name, publication_date, doi, publication_url, citation_count, keywords_json, abstract, is_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertPub.run(
    elenaId,
    'Uncertainty-Calibrated Vision Transformers for Multi-Center Chest Radiograph Triage',
    'IEEE Transactions on Medical Imaging',
    '2025-04-12',
    '10.1109/TMI.2025.3310482',
    'https://doi.org/10.1109/TMI.2025.3310482',
    84,
    JSON.stringify(['Machine Learning', 'Healthcare', 'Medical Image Processing', 'Deep Learning', 'Calibration']),
    'Evaluates conformal prediction and evidential deep learning across four hospital radiology cohorts.',
    1
  );
  insertPub.run(
    elenaId,
    'Federated Domain Generalization in Clinical MRI Segmentation Without Patient Data Sharing',
    'Medical Image Analysis',
    '2024-09-18',
    '10.1016/j.media.2024.103198',
    'https://doi.org/10.1016/j.media.2024.103198',
    129,
    JSON.stringify(['Federated Learning', 'Healthcare', 'MRI Segmentation', 'Artificial Intelligence in Medicine']),
    'Demonstrates privacy-preserving domain adaptation across heterogeneous scanner protocols.',
    1
  );

  // 3: Scholar Prof. Marcus Vance (Verified)
  const marcus = insertUser.run(
    'marcus.vance@syslab-demo.edu',
    demoPass,
    'Prof. Marcus Vance',
    'scholar',
    '/src/assets/images/avatar_scholar_marcus_1795885276439.jpg',
    'ETH Zurich Systems Group (Demo)',
    'Department of Computer Science',
    'Professor of Distributed Systems and Applied Cryptography. Advises graduate researchers on consensus protocols, formal verification, and systems benchmarking.'
  );
  const marcusId = Number(marcus.lastInsertRowid);

  db.prepare(`
    INSERT INTO scholar_profiles (
      user_id, designation, qualifications, research_domains_json, specializations_json, methodologies_json,
      years_experience, verification_status, mentorship_available, mentorship_capacity,
      mentorship_services_json, collaboration_interests_json, orcid_url, google_scholar_url, availability_slots_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    marcusId,
    'Professor of Distributed Systems',
    'Ph.D. Computer Science, Habilitation in Fault-Tolerant Computing',
    JSON.stringify(['Distributed Systems', 'Applied Cryptography', 'Cloud Infrastructure', 'Privacy-Preserving Computing']),
    JSON.stringify(['Byzantine Consensus', 'Zero-Knowledge Proofs', 'Edge Telemetry', 'Formal Verification']),
    JSON.stringify(['Systems Prototyping', 'Formal TLA+ Proofs', 'Empirical Latency Benchmarking']),
    16,
    'verified',
    1,
    3,
    JSON.stringify(['Systems Architecture Evaluation', 'Conference Rebuttal Coaching', 'ACM/IEEE Formatting & Artifact Evaluation']),
    JSON.stringify(['Verifiable federated training pipelines', 'Low-latency consensus benchmarks']),
    'https://orcid.org/0000-0001-5109-3700',
    'https://scholar.google.com',
    JSON.stringify(['Mon 15:00 - 16:30 UTC', 'Wed 11:00 - 12:30 UTC'])
  );

  insertPub.run(
    marcusId,
    'Verifiable Federated Aggregation via Succinct Polynomial Commitments',
    'ACM Transactions on Computer Systems',
    '2025-01-22',
    '10.1145/3649120',
    'https://doi.org/10.1145/3649120',
    63,
    JSON.stringify(['Applied Cryptography', 'Distributed Systems', 'Federated Learning', 'Zero-Knowledge Proofs']),
    'Provides constant-size cryptographic integrity proofs for distributed gradient updates.',
    1
  );

  // 4: Scholar Dr. Priya Nair (Verified)
  const priya = insertUser.run(
    'priya.nair@genomics-demo.edu',
    demoPass,
    'Dr. Priya Nair',
    'scholar',
    '/src/assets/images/avatar_scholar_priya_1795885276744.jpg',
    'Cambridge Institute for Computational Biology (Demo)',
    'Bioinformatics & Statistical Genetics',
    'Senior Research Fellow developing graph neural networks for protein-ligand binding and clinical pharmacogenomics.'
  );
  const priyaId = Number(priya.lastInsertRowid);

  db.prepare(`
    INSERT INTO scholar_profiles (
      user_id, designation, qualifications, research_domains_json, specializations_json, methodologies_json,
      years_experience, verification_status, mentorship_available, mentorship_capacity,
      mentorship_services_json, collaboration_interests_json, orcid_url, google_scholar_url, availability_slots_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    priyaId,
    'Senior Research Fellow in Bioinformatics',
    'Ph.D. Computational Biology, M.Sc. Bioinformatics',
    JSON.stringify(['Bioinformatics', 'Machine Learning', 'Healthcare', 'Computational Genomics']),
    JSON.stringify(['Graph Neural Networks', 'Drug Discovery', 'Single-Cell Transcriptomics', 'Deep Learning']),
    JSON.stringify(['Comparative Benchmark Design', 'Statistical Hypothesis Testing', 'Reproducible Pipeline Engineering']),
    9,
    'verified',
    1,
    5,
    JSON.stringify(['Literature Gap Discovery', 'Statistical Rigor Review', 'Open Data & Code Reproducibility']),
    JSON.stringify(['Clinical biomarker ML pipelines', 'Cross-domain healthcare graph modeling']),
    'https://orcid.org/0000-0003-4421-8812',
    'https://scholar.google.com',
    JSON.stringify(['Tue 09:30 - 11:00 UTC', 'Thu 13:00 - 14:30 UTC'])
  );

  insertPub.run(
    priyaId,
    'Equivariant Graph Attention for Clinical Pharmacogenomic Variant Prioritization',
    'Bioinformatics (Oxford Academic)',
    '2025-07-04',
    '10.1093/bioinformatics/btaf214',
    'https://doi.org/10.1093/bioinformatics/btaf214',
    41,
    JSON.stringify(['Bioinformatics', 'Machine Learning', 'Healthcare', 'Graph Neural Networks']),
    'Introduces symmetry-aware graph attention layers for clinically actionable genetic variants.',
    1
  );

  // 5: Scholar Dr. Daniel Okafor (Pending Verification - demonstrates distinction between unverified/pending vs verified)
  const daniel = insertUser.run(
    'daniel.okafor@climate-demo.edu',
    demoPass,
    'Dr. Daniel Okafor',
    'scholar',
    '',
    'University of Nairobi Climate Lab (Demo)',
    'Environmental Data Science',
    'Postdoctoral researcher applying spatiotemporal transformers to drought forecasting and hydrological modeling.'
  );
  const danielId = Number(daniel.lastInsertRowid);

  db.prepare(`
    INSERT INTO scholar_profiles (
      user_id, designation, qualifications, research_domains_json, specializations_json, methodologies_json,
      years_experience, verification_status, mentorship_available, mentorship_capacity,
      mentorship_services_json, collaboration_interests_json, orcid_url, google_scholar_url, availability_slots_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    danielId,
    'Postdoctoral Research Fellow',
    'Ph.D. Atmospheric Physics',
    JSON.stringify(['Climate Informatics', 'Machine Learning', 'Remote Sensing']),
    JSON.stringify(['Spatiotemporal Forecasting', 'Satellite Imagery Analysis', 'Deep Learning']),
    JSON.stringify(['Time-Series Cross Validation', 'Remote Sensing Calibration']),
    5,
    'pending',
    1,
    2,
    JSON.stringify(['Dataset Curation', 'Methodology Check']),
    JSON.stringify(['Open climate ML benchmarks']),
    'https://orcid.org/0000-0002-9910-1143',
    '',
    JSON.stringify(['Wed 14:00 - 15:00 UTC'])
  );

  insertPub.run(
    danielId,
    'Attention-Based Soil Moisture Assimilation from Multi-Spectral Satellite Feeds',
    'Environmental Modelling & Software',
    '2024-11-10',
    '10.1016/j.envsoft.2024.106112',
    'https://doi.org/10.1016/j.envsoft.2024.106112',
    19,
    JSON.stringify(['Climate Informatics', 'Remote Sensing', 'Deep Learning']),
    'Integrates Sentinel-2 and ERA5 reanalysis data for regional drought early warning.',
    0
  );

  // Verification request for Daniel (Pending Admin Review)
  db.prepare(`
    INSERT INTO scholar_verification_requests (scholar_id, credential_summary, evidence_url, orcid_id, institution_email, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(
    danielId,
    'Ph.D. Atmospheric Physics (2022), 5 years postdoctoral climate ML research, 1st-author publication in Environmental Modelling & Software.',
    'https://orcid.org/0000-0002-9910-1143',
    '0000-0002-9910-1143',
    'daniel.okafor@climate-demo.edu'
  );

  // 6: Student Maya Lin
  const maya = insertUser.run(
    'maya.lin@mit-demo.edu',
    demoPass,
    'Maya Lin',
    'student',
    '',
    'Eastern Polytechnic University',
    'Electrical Engineering & Computer Science',
    'Undergraduate honors student researching privacy-preserving edge ML for wearable health sensors.'
  );
  const mayaId = Number(maya.lastInsertRowid);

  db.prepare(`
    INSERT INTO student_profiles (user_id, degree, graduation_year, skills_json, research_interests_json, current_research_topic)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    mayaId,
    'B.S. in Electrical Engineering',
    '2026',
    JSON.stringify(['C++', 'PyTorch Mobile', 'Signal Processing', 'Differential Privacy']),
    JSON.stringify(['Healthcare', 'Edge AI', 'Distributed Systems', 'Applied Cryptography']),
    'Lightweight Differential Privacy for Wearable ECG Anomaly Detection'
  );

  // Seed Real PDF Resources
  const seedResources = [
    {
      uploaderId: elenaId,
      title: 'Clinical Calibration & Uncertainty Quantification in Medical Vision Models',
      description: 'Comprehensive graduate lecture monograph covering reliability diagrams, expected calibration error (ECE), conformal prediction sets, and clinical deployment thresholds for radiology deep learning.',
      category: 'Research Papers',
      subject: 'Medical Image Processing & AI',
      tags: ['Machine Learning', 'Healthcare', 'Calibration', 'Deep Learning', 'Radiology'],
      authorName: 'Dr. Elena Rostova',
      fileName: 'clinical_calibration_medical_vision_2025.pdf',
      license: 'CC BY 4.0',
      downloads: 142,
      likes: 38,
      abstract: 'Modern medical imaging neural networks frequently exhibit overconfidence on out-of-distribution hospital cohorts. This guide formalizes post-hoc temperature scaling, conformal risk control, and multi-site validation protocols.',
      sections: [
        { heading: '1. Clinical Motivation for Calibration', body: 'When automated triage systems output 0.98 confidence on shifted scanner inputs, downstream clinician trust degrades. Reliable probability estimates are essential before deployment.' },
        { heading: '2. Conformal Prediction Guarantees', body: 'Distribution-free conformal prediction wraps any black-box classifier to output prediction sets with finite-sample marginal coverage guarantees under exchangeability.' },
        { heading: '3. Evaluation Checklist', body: 'Report Expected Calibration Error (ECE), Brier score, and subgroup false-negative rates across age, sex, and scanner hardware.' }
      ]
    },
    {
      uploaderId: priyaId,
      title: 'Systematic Literature Review Protocol & PRISMA Synthesis Template',
      description: 'Step-by-step methodological handbook for conducting reproducible systematic literature reviews, screening criteria, bias evaluation, and meta-analytic synthesis.',
      category: 'Tutorials and Learning Guides',
      subject: 'Research Methodology',
      tags: ['Literature Review', 'PRISMA', 'Methodology', 'Publication', 'Bioinformatics'],
      authorName: 'Dr. Priya Nair',
      fileName: 'systematic_literature_review_prisma_guide.pdf',
      license: 'CC BY-SA 4.0',
      downloads: 215,
      likes: 64,
      abstract: 'A practical protocol template aligned with PRISMA 2020 guidelines, helping early-stage researchers formulate PICO questions, design Boolean database queries, and document inclusion/exclusion decisions.',
      sections: [
        { heading: '1. Formulating the Research Question', body: 'Define Population, Intervention/Method, Comparator, and Outcome (PICO) clearly prior to executing database queries across PubMed, IEEE Xplore, and ACM DL.' },
        { heading: '2. Screening & Inter-Rater Agreement', body: 'Use dual-reviewer title/abstract screening and report Cohen kappa statistics to establish objective selection rigor.' },
        { heading: '3. Synthesizing Research Gaps', body: 'Map existing literature by dataset scale, validation strategy, and failure modes to articulate verifiable open research gaps.' }
      ]
    },
    {
      uploaderId: marcusId,
      title: 'Distributed Consensus & Fault-Tolerant State Machines: Annotated Lecture Notes',
      description: 'Complete graduate course notes on Paxos, Raft, PBFT, partial synchrony models, and TLA+ safety invariants with worked safety proofs.',
      category: 'Lecture Notes',
      subject: 'Distributed Systems',
      tags: ['Distributed Systems', 'Consensus', 'TLA+', 'Fault Tolerance'],
      authorName: 'Prof. Marcus Vance',
      fileName: 'distributed_consensus_lecture_notes.pdf',
      license: 'CC BY 4.0',
      downloads: 189,
      likes: 51,
      abstract: 'Lecture packet covering asynchronous impossibility (FLP), safety vs liveness properties, leader election invariants, and practical Byzantine fault tolerance.',
      sections: [
        { heading: '1. System Models & Adversaries', body: 'Contrast synchronous, asynchronous, and partially synchronous network assumptions and crash vs Byzantine fault models.' },
        { heading: '2. Raft & Quorum Intersection', body: 'Prove log matching and leader completeness invariants through quorum intersection arguments across consecutive terms.' }
      ]
    },
    {
      uploaderId: arjunId,
      title: 'Benchmarking Attention U-Net Architectures on Open Chest X-Ray Cohorts',
      description: 'Preliminary project report comparing U-Net, Attention U-Net, and Swin-UNet segmentation accuracy and inference latency for lung field delineation.',
      category: 'Project Reports',
      subject: 'Machine Learning in Healthcare',
      tags: ['Machine Learning', 'Healthcare', 'U-Net', 'Segmentation', 'PyTorch'],
      authorName: 'Arjun Mehta',
      fileName: 'attention_unet_chest_xray_report.pdf',
      license: 'MIT / CC BY 4.0',
      downloads: 47,
      likes: 16,
      abstract: 'Comparative empirical evaluation across 1,400 open-access chest radiographs measuring Dice similarity coefficient, Hausdorff distance, and memory footprint.',
      sections: [
        { heading: '1. Experimental Setup', body: 'All architectures were trained with identical cosine learning rate schedules, 5-fold patient-level splits, and standardized intensity normalization.' },
        { heading: '2. Quantitative Findings', body: 'Swin-UNet achieved 0.961 Dice score while Attention U-Net offered 2.3x faster CPU inference for point-of-care edge deployment.' }
      ]
    },
    {
      uploaderId: elenaId,
      title: 'Open-Access Clinical Radiology Benchmark Dictionary & Preprocessing Spec',
      description: 'Data schema, DICOM anonymization checklist, and train/validation/test patient-split specification for reproducible healthcare ML.',
      category: 'Research Datasets',
      subject: 'Healthcare Data Engineering',
      tags: ['Datasets', 'Healthcare', 'DICOM', 'Reproducibility', 'Machine Learning'],
      authorName: 'Dr. Elena Rostova',
      fileName: 'clinical_radiology_dataset_spec.pdf',
      license: 'CC0 1.0 Public Domain',
      downloads: 98,
      likes: 29,
      abstract: 'Prevents data leakage in medical imaging experiments by enforcing strict patient-level splitting and standardized metadata schemas.',
      sections: [
        { heading: '1. Leakage Prevention Rules', body: 'Never split multiple scans from the same patient across training and test sets. Verify hospital site stratification.' },
        { heading: '2. De-identification Protocol', body: 'Strip all PHI DICOM tags and scrub burned-in pixel annotations prior to public benchmark release.' }
      ]
    },
    {
      uploaderId: marcusId,
      title: 'Journal Manuscript Formatting & Peer Review Rebuttal Workbook',
      description: 'Practical presentation and template guide for structuring high-impact IEEE/ACM/Elsevier manuscripts and writing constructive point-by-point reviewer responses.',
      category: 'Presentations',
      subject: 'Academic Publishing',
      tags: ['Publication', 'Paper Writing', 'Peer Review', 'Journal Selection'],
      authorName: 'Prof. Marcus Vance',
      fileName: 'manuscript_formatting_rebuttal_workbook.pdf',
      license: 'CC BY 4.0',
      downloads: 174,
      likes: 49,
      abstract: 'Actionable framework for organizing contributions, ablation tables, limitation statements, and polite, evidence-backed reviewer rebuttal letters.',
      sections: [
        { heading: '1. Structuring the Introduction', body: 'Follow the four-paragraph arc: Context, Specific Problem, Why Prior Work Falls Short, and Verifiable Contributions.' },
        { heading: '2. Handling Major Revisions', body: 'Quote each reviewer comment verbatim, state the exact manuscript change with section numbers, and summarize new empirical evidence.' }
      ]
    }
  ];

  const insertResource = db.prepare(`
    INSERT INTO resources (
      uploader_id, title, description, category, subject, tags_json, author_name,
      file_name, file_path, file_type, file_size, access_permission, allowed_user_ids_json,
      license_type, copyright_declaration, version, downloads_count, likes_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'application/pdf', ?, 'public', '[]', ?, 1, '1.0', ?, ?)
  `);

  const resourceIds: number[] = [];
  for (const r of seedResources) {
    const absPath = path.join(UPLOADS_DIR, r.fileName);
    const size = ensureSeedPdf(absPath, {
      title: r.title,
      author: r.authorName,
      category: r.category,
      subject: r.subject,
      license: r.license,
      abstract: r.abstract,
      sections: r.sections,
    });
    const info = insertResource.run(
      r.uploaderId,
      r.title,
      r.description,
      r.category,
      r.subject,
      JSON.stringify(r.tags),
      r.authorName,
      r.fileName,
      r.fileName,
      size,
      r.license,
      r.downloads,
      r.likes
    );
    const resId = Number(info.lastInsertRowid);
    resourceIds.push(resId);
    db.prepare(`
      INSERT INTO resource_versions (resource_id, version_number, changelog, file_name, file_path, file_size)
      VALUES (?, '1.0', 'Initial peer-shared release', ?, ?, ?)
    `).run(resId, r.fileName, r.fileName, size);
  }

  // Seed Connections (Arjun <-> Elena accepted, Arjun <-> Priya pending)
  db.prepare(`
    INSERT INTO connections (requester_id, receiver_id, status, message)
    VALUES (?, ?, 'accepted', 'Hello Dr. Rostova, I am researching uncertainty-aware chest X-ray triage and would love to connect.')
  `).run(arjunId, elenaId);

  db.prepare(`
    INSERT INTO connections (requester_id, receiver_id, status, message)
    VALUES (?, ?, 'pending', 'Hi Dr. Nair, I read your bioinformatics graph attention paper and would value connecting.')
  `).run(arjunId, priyaId);

  db.prepare(`
    INSERT INTO connections (requester_id, receiver_id, status, message)
    VALUES (?, ?, 'accepted', 'Connecting regarding federated medical imaging security benchmarks.')
  `).run(elenaId, marcusId);

  // Seed Messages between Arjun & Elena
  db.prepare(`
    INSERT INTO messages (sender_id, receiver_id, content, attachment_type, attachment_id, attachment_title, is_read)
    VALUES (?, ?, 'Welcome to ScholarShare, Arjun! I reviewed your chest X-ray benchmarking report. Have you tested temperature scaling across external hospital splits yet?', 'resource', ?, ?, 1)
  `).run(elenaId, arjunId, resourceIds[0], seedResources[0].title);

  db.prepare(`
    INSERT INTO messages (sender_id, receiver_id, content, is_read)
    VALUES (?, ?, 'Thank you Dr. Rostova! I am setting up the cross-site calibration experiments this week and will share the updated evaluation table in our project workspace.', 1)
  `).run(arjunId, elenaId);

  // Seed Mentorship Request (Accepted between Arjun & Elena so Arjun has a recorded interaction!)
  const mReq = db.prepare(`
    INSERT INTO mentorship_requests (student_id, scholar_id, topic, research_stage, message, preferred_slot, status)
    VALUES (?, ?, 'Uncertainty Calibration for Clinical Chest X-Ray Triage', 'Experimentation', 'Seeking guidance on multi-site calibration validation and target journal selection (IEEE TMI vs Medical Image Analysis).', 'Tue 14:00 - 15:30 UTC', 'accepted')
  `).run(arjunId, elenaId);

  db.prepare(`
    INSERT INTO mentorship_sessions (request_id, scholar_id, student_id, scheduled_slot, agenda, notes, status)
    VALUES (?, ?, ?, 'Tue 14:00 - 15:30 UTC', 'Review patient-level split protocol and conformal prediction baselines', 'Confirmed 5-fold patient stratification and ECE binning setup.', 'scheduled')
  `).run(Number(mReq.lastInsertRowid), elenaId, arjunId);

  // Seed Verified-Interaction Scholar Review
  db.prepare(`
    INSERT INTO scholar_reviews (scholar_id, reviewer_id, rating, comment, interaction_type)
    VALUES (?, ?, 5, 'Dr. Rostova gave rigorous, actionable feedback on patient-level validation splits and calibration metrics that immediately strengthened our experimental design.', 'Mentorship Session')
  `).run(elenaId, arjunId);

  // Seed Research Project
  const proj = db.prepare(`
    INSERT INTO research_projects (owner_id, title, abstract, domain, objectives_json, status, roadmap_step, deadline)
    VALUES (?, ?, ?, ?, ?, 'Research in Progress', 6, '2027-02-15')
  `).run(
    arjunId,
    'Uncertainty-Aware Multi-Center Chest Radiograph Triage',
    'Investigating evidential deep learning and conformal prediction sets to minimize silent false-negative triage errors across heterogeneous hospital radiology cohorts.',
    'Machine Learning in Healthcare',
    JSON.stringify([
      'Benchmark Attention U-Net and ViT backbones under distribution shift',
      'Implement split-conformal coverage guarantees at 95% clinical sensitivity',
      'Prepare reproducible artifact and submit manuscript for peer review'
    ])
  );
  const projId = Number(proj.lastInsertRowid);

  db.prepare(`INSERT INTO project_members (project_id, user_id, role_in_project, status) VALUES (?, ?, 'Principal Investigator', 'active')`).run(projId, arjunId);
  db.prepare(`INSERT INTO project_members (project_id, user_id, role_in_project, status) VALUES (?, ?, 'Faculty Mentor', 'active')`).run(projId, elenaId);
  db.prepare(`INSERT INTO project_members (project_id, user_id, role_in_project, status) VALUES (?, ?, 'Cryptography Advisor', 'invited')`).run(projId, marcusId);

  db.prepare(`
    INSERT INTO project_tasks (project_id, title, description, assigned_to, status, due_date)
    VALUES (?, 'Verify patient-level 5-fold cross-validation splits', 'Ensure zero patient overlap between train, calibration, and test folds.', ?, 'done', '2026-11-20')
  `).run(projId, arjunId);
  db.prepare(`
    INSERT INTO project_tasks (project_id, title, description, assigned_to, status, due_date)
    VALUES (?, 'Run Expected Calibration Error (ECE) ablation across scanner sites', 'Generate reliability diagrams before and after temperature scaling.', ?, 'in_progress', '2026-12-08')
  `).run(projId, arjunId);
  db.prepare(`
    INSERT INTO project_tasks (project_id, title, description, assigned_to, status, due_date)
    VALUES (?, 'Review journal formatting checklist for IEEE TMI', 'Confirm figure DPI, ethics statement, and data availability wording.', ?, 'todo', '2026-12-20')
  `).run(projId, elenaId);

  db.prepare(`INSERT INTO project_milestones (project_id, title, target_date, is_completed) VALUES (?, 'Literature Review & Gap Matrix Finalized', '2026-11-10', 1)`).run(projId);
  db.prepare(`INSERT INTO project_milestones (project_id, title, target_date, is_completed) VALUES (?, 'Cross-Site Calibration Experiments Complete', '2026-12-15', 0)`).run(projId);
  db.prepare(`INSERT INTO project_milestones (project_id, title, target_date, is_completed) VALUES (?, 'Manuscript Draft Ready for Co-Author Review', '2027-01-20', 0)`).run(projId);

  db.prepare(`
    INSERT INTO project_notes (project_id, author_id, title, content)
    VALUES (?, ?, 'Calibration Set Sizing Observation', 'Holding out 15% of each hospital cohort for split-conformal calibration stabilized 95% coverage variance to +/- 0.8% across unseen scanners.')
  `).run(projId, arjunId);

  db.prepare(`INSERT INTO project_resources (project_id, resource_id, added_by) VALUES (?, ?, ?)`).run(projId, resourceIds[0], elenaId);
  db.prepare(`INSERT INTO project_resources (project_id, resource_id, added_by) VALUES (?, ?, ?)`).run(projId, resourceIds[3], arjunId);

  // Seed Reading List
  db.prepare(`
    INSERT INTO reading_lists (owner_id, title, description, topic, is_shared, resource_ids_json)
    VALUES (?, 'Trustworthy Medical Vision Core Reading List', 'Foundational papers and dataset standards for calibrated clinical AI.', 'Machine Learning in Healthcare', 1, ?)
  `).run(arjunId, JSON.stringify([resourceIds[0], resourceIds[3], resourceIds[4]]));

  // Seed Research Gap Discussions
  const d1 = db.prepare(`
    INSERT INTO research_discussions (author_id, domain, title, body, tags_json, upvotes)
    VALUES (?, 'Machine Learning in Healthcare', 'How should multi-center radiology studies report calibration drift on underrepresented scanner manufacturers?', 'Many papers report aggregate AUROC on pooled test sets, masking severe calibration degradation on older portable X-ray units. What standardized subgroup calibration metrics are reviewers expecting in 2026?', ?, 14)
  `).run(arjunId, JSON.stringify(['Calibration', 'Radiology', 'Subgroup Fairness', 'Research Gap']));

  db.prepare(`
    INSERT INTO discussion_replies (discussion_id, author_id, body)
    VALUES (?, ?, 'Great question. Reviewers at IEEE TMI and Nature Digital Medicine increasingly expect stratified ECE, adaptive calibration error (ACE), and decision-curve net benefit curves per hospital site.')
  `).run(Number(d1.lastInsertRowid), elenaId);

  db.prepare(`
    INSERT INTO research_discussions (author_id, domain, title, body, tags_json, upvotes)
    VALUES (?, 'Distributed Systems', 'Trade-offs between differential privacy noise budgets and Byzantine-robust aggregation in cross-silo clinical ML', 'When clipping and noising gradients locally for DP guarantees, standard median or Krum Byzantine filters can mistakenly flag legitimate minority-cohort updates as outliers.', ?, 9)
  `).run(marcusId, JSON.stringify(['Federated Learning', 'Differential Privacy', 'Byzantine Robustness']));

  // Seed Collaboration Opportunities
  db.prepare(`
    INSERT INTO collaboration_opportunities (author_id, title, description, domain, needed_skills_json, opportunity_type, status)
    VALUES (?, 'Looking for a biostatistics or ML researcher to co-author a multi-site calibration benchmark', 'We have finalized the evaluation protocol across three open clinical imaging benchmarks and need a collaborator experienced in statistical confidence intervals and PyTorch evaluation scripts.', 'Machine Learning in Healthcare', ?, 'Co-author for Literature & Benchmark', 'open')
  `).run(elenaId, JSON.stringify(['PyTorch', 'Biostatistics', 'Medical Imaging']));

  db.prepare(`
    INSERT INTO collaboration_opportunities (author_id, title, description, domain, needed_skills_json, opportunity_type, status)
    VALUES (?, 'Seeking formal verification collaborator for verifiable federated gradient proofs', 'Evaluating communication overhead of polynomial commitments in cross-hospital federated learning setups.', 'Distributed Systems', ?, 'Systems & Cryptography Co-Investigator', 'open')
  `).run(marcusId, JSON.stringify(['Rust', 'Applied Cryptography', 'Distributed Systems']));

  // Seed Resource Comments
  db.prepare(`
    INSERT INTO resource_comments (resource_id, user_id, content)
    VALUES (?, ?, 'Section 2 on conformal risk control gave me the exact formulation needed for our clinical triage ablation.')
  `).run(resourceIds[0], arjunId);

  // Seed Notifications
  db.prepare(`
    INSERT INTO notifications (user_id, type, title, body, link, is_read)
    VALUES (?, 'mentorship_accepted', 'Mentorship Request Accepted', 'Dr. Elena Rostova accepted your mentorship request for Uncertainty Calibration.', '/scholars/' || ?, 0)
  `).run(arjunId, elenaId);

  db.prepare(`
    INSERT INTO notifications (user_id, type, title, body, link, is_read)
    VALUES (?, 'connection_request', 'New Connection Request', 'Arjun Mehta sent you a connection request.', '/connections', 0)
  `).run(priyaId);

  db.prepare(`
    INSERT INTO notifications (user_id, type, title, body, link, is_read)
    VALUES (?, 'project_invite', 'Project Collaboration Invitation', 'Arjun Mehta invited you to join Uncertainty-Aware Multi-Center Chest Radiograph Triage.', '/workspace/' || ?, 0)
  `).run(marcusId, projId);
}
