# ScholarShare — Research Collaboration and Resource Sharing Management System

**Share Knowledge. Connect with Scholars. Collaborate. Research. Publish.**

ScholarShare is a full-stack academic research collaboration and resource sharing web application built with React, TypeScript, Tailwind CSS, Express, Socket.IO, and SQLite (`node:sqlite`).

## Key Capabilities

1. **Find Your Research Mentor**: Topic, domain, keyword, methodology, experience, publication count, and availability matching with transparent relevance breakdown and clear distinction between admin-verified credentials and self-reported profiles.
2. **Resource Sharing Library**: 11 academic categories, inline PDF preview, version history, public/private/restricted collaborator permissions, licensing declarations, bookmarks, ratings, comments, and content reporting.
3. **Research Workspace**: Collaborative research projects with 7-stage status tracking, interactive 10-step research roadmap, team invitations, task assignments, milestones, research notes, and Collaboration Finder.
4. **Real-Time Networking & Messaging**: Connection requests, live online presence, Socket.IO direct messaging with inline resource and project invite attachments, live notifications, and block/report controls.
5. **Publish Your Research & Topic Explorer**: 10-step research roadmap, interactive Journal Credibility Checklist to spot predatory journals, Research Gap Discussion Forum, and Topic Explorer.
6. **Role-Based Dashboards & Admin Governance**: Dedicated dashboards for Students, Scholars, and Administrators, including first-run admin setup, scholar credential verification review, and content moderation.

## Architecture & Database Schema

- **Backend**: `server.ts`, `server/db.ts`, `server/auth.ts`, `server/matching.ts`, `server/socket.ts`, `server/pdfGen.ts`
- **Database**: Relational SQLite database stored at `data/scholarshare.db` with tables for users, student/scholar profiles, publications, verification requests, resources, versions, bookmarks, likes, comments, reading lists, connections, messages, notifications, mentorship requests/sessions, reviews, research projects, tasks, milestones, notes, discussions, collaboration opportunities, and reports.
- **Authentication & Security**: `scrypt` password hashing, in-memory `Authorization: Bearer` JWT tokens, role-based access control, rate limiting, file type/size validation, path traversal confinement, and interaction-gated scholar reviews.

## Installation & Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the full-stack development server (Express + Socket.IO + Vite on port 3000):
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Demo Accounts

- **Student**: `arjun.mehta@stanford-demo.edu` / `ScholarDemo2026!`
- **Verified Scholar**: `elena.rostova@medai-demo.edu` / `ScholarDemo2026!`
- **Administrator**: Configure `ADMIN_PASSCODE` in environment secrets or use the inline first-run admin claim form under the Administrator tab on `/login`.
