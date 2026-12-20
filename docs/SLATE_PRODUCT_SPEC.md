# Slate — Product Overview, Feature Analysis & Multi-Role Guide

**Live Application:** [https://slate-pi-five.vercel.app](https://slate-pi-five.vercel.app)
**Admin Console:** [https://slate-pi-five.vercel.app/admin](https://slate-pi-five.vercel.app/admin)
**Architecture:** React 19 + Vite (Vercel) · PostgreSQL + Auth + Realtime + Edge Functions (Supabase) · Transactional Email (Brevo)
**Operating Cost:** $0/month Free-Tier Architecture
**Last Updated:** December 21, 2026

---

## 1. Executive Summary

**Slate** is a fast, minimal, cloud-synced Kanban task management web application designed for **personal productivity and small-team collaboration**. Every user gets their own private workspace (up to 3 projects) with full control over their tasks, while seamlessly collaborating on tasks assigned to them by others in a strictly separated **Collaborations** panel.

For workspace administrators, Slate includes a dedicated, role-gated **Admin Console (`/admin`)** with user provisioning, role management, cross-workspace project oversight, analytics, and an automatic activity audit trail.

---

## 2. User Roles & Permission Model

Slate enforces a **4-tier permission model** at both the **UI layer** and the **PostgreSQL database layer** (Row-Level Security + column-level triggers):

| Capability | Regular User (Own Projects) | Collaborator (Others' Projects) | Admin | Super Admin |
| :--- | :--- | :--- | :--- | :--- |
| Create, rename, and delete own projects (max 3) | Allowed | Locked to owner | Allowed | Allowed |
| Create, edit, delete, and Clear All tasks | Allowed | Blocked (hidden + DB enforced) | Allowed | Allowed |
| Move task status (To Do, In Progress, Done) | Allowed | Allowed | Allowed | Allowed |
| Drag-and-drop reorder within and across columns | Allowed | Allowed | Allowed | Allowed |
| Edit title, instructions, dates, priority, assignee | Allowed | Read-only (locked by owner) | Allowed | Allowed |
| Edit Collaborator Note | Read-only (views teammate note) | Allowed (editable) | Read-only on own | Read-only on own |
| Manage personal Collaborators directory | Allowed | Not applicable | Allowed | Allowed |
| Access `/admin` Console | Denied ("Admin access denied") | Denied | Allowed | Allowed |
| Create users, reset regular user passwords, view analytics and audit logs | Not allowed | Not allowed | Allowed | Allowed |
| Promote/demote Admins & Super Admins, delete Admin accounts | Not allowed | Not allowed | Not allowed | Exclusive |

### Role Descriptions

- **Regular User:** Has complete ownership of their own workspace—up to 3 projects, unlimited tasks, collaborator directory, and personal notification settings. Cannot access `/admin` or alter tasks owned by someone else beyond permitted collaborator actions.
- **Collaborator (Contextual Role):** Automatically applies whenever another user assigns you a task inside their project. You see that project in your **Collaborations** panel (labeled with the owner's email) and can only see tasks assigned to you in that project. You can update **Status**, drag-reorder, and write a **Collaborator Note**, while the owner's title, instructions, dates, priority, and delete controls stay strictly locked.
- **Admin:** Has all Regular User capabilities plus access to `/admin` to view workspace analytics, projects, activity logs, create new users (auto-confirmed), and reset regular user passwords. Cannot grant/revoke `super_admin` or delete Admin/Super Admin accounts.
- **Super Admin:** Ultimate workspace authority. Holds all Admin capabilities plus exclusive power to promote or demote Admins and Super Admins, reset Admin passwords, and delete any non-self account.

---

## 3. Core Workspace Features

### 3.1 Projects & Collaboration Separation
- **My Projects Panel (Max 3 per User):** Each account can create up to 3 projects (enforced in both UI and PostgreSQL trigger). Includes inline project creation, inline rename, open-task counters, and custom confirmation modal before deletion (always requiring at least 1 project to remain).
- **Collaborations Panel:** Completely separates external shared projects from your own projects. Each entry displays the **Project Name**, **Owner Email** (`by owner@example.com`), and open task count.
- **Multi-Boss Owner Filter:** When two or more people assign tasks to you, a dropdown automatically appears inside Collaborations so you can filter by which owner/boss assigned you.
- **Project Context Banner:** Clearly identifies whether you are viewing `My Project` or a `Collaboration` project owned by someone else, automatically hiding owner-only buttons (`New Task`, `Quick-Add`, `Clear All`) on shared projects.

### 3.2 Kanban Board & Fast Task Capture
- **3-Column Workflow:** `To Do`, `In Progress`, and `Done` with live per-column counts.
- **Inline Quick-Add:** Type directly at the top of `To Do` and press Enter to capture a task in 2 seconds.
- **Click-Anywhere Card Editing:** Click any card body to open the detail modal; use one-click due-date preset chips (`Today`, `Tomorrow`, `Next Week`, `Clear`) and a `Project` selector to move tasks across your own projects.
- **Smooth Drag-and-Drop Reordering (Within & Across Columns):** Optimistic UI updates with zero snap-back lag, visual blue drop-insertion bars above/below cards, and persistent fractional `position` ordering in PostgreSQL.
- **Flexible Sorting:** Supports `Manual (Custom Order)` (auto-activated when dragging to reorder), `Smart (Urgency)`, `Due Date`, `Priority`, and `Title (A-Z)`.
- **Polished "Done" Card State:** Completed cards feature an emerald left border, `Completed` pill badge, solid green one-click check toggle (desktop & mobile friendly), and clean legible typography.
- **Safe Destructive Actions:** Custom dark/light confirmation modals for Project Delete, Task Delete, Clear All Done, and Collaborator Delete—paired with stacked Undo toast notifications.

### 3.3 Search, Filters & Adaptive Layout
- **Resizable Left Sidebar:** Grab and drag the right edge of the sidebar on desktop to resize both the sidebar and the main Kanban board together as a unified grid (persisted in `localStorage`; double-click to reset). Overview stat cards fluidly reflow via CSS container queries.
- **Mobile-Friendly Drawer:** On screens 960px and below, the sidebar collapses into a smooth slide-over drawer toggled from the header.
- **Flexible Filter Reset:** Highlighted `Reset filters (N)` button with active filter count badge, plus an `Auto-reset filters on project switch` preference toggle.
- **Keyboard Shortcuts:** `N` (New Task), `/` (Focus Search), `Esc` (Clear Search / Close Modal).
- **Theme Support:** Seamless Light and Dark mode synced across tabs.

---

## 4. Real-Time Sync & Email Notification System

### 4.1 Live Multi-Device & Multi-User Sync
- **Supabase Realtime:** Changes to tasks and projects propagate live across open tabs and teammates' browsers without manual refresh.
- **Tab-Resume Refresh:** Returning to a backgrounded tab automatically performs a silent refresh to catch any missed events.

### 4.2 High-Signal Email Triggers (Brevo)
1. **Task Assigned (Instant Email to Collaborator):** Sent when an owner assigns a task to a teammate. Includes a **`Send email notification`** checkbox (on by default) so owners can opt out during bulk creation, a 60-second anti-spam cooldown, `[Project Name]` badge, and a direct `?task=<id>` deep link that switches to the right project and opens the task upon sign-in.
2. **Task Completed (Instant Email to Boss):** Automatically notifies the task owner when a collaborator marks an assigned task `Done`, including the `[Project Name]` badge, the teammate's `Collaborator Note`, and a direct review link (with a 5-minute cooldown).
3. **Daily Morning Digest (Scheduled Cron):** Sends one consolidated digest per user covering `Overdue — Not Started`, `Overdue — Still In Progress`, `Starting Today`, and—for task owners—an **`Overdue on Your Team`** section highlighting overdue tasks assigned to teammates. Respects each user's independent Bell mute toggle and auto-detected local IANA timezone.

---

## 5. Admin Console (`/admin`)

Accessible exclusively to **Admin** and **Super Admin** accounts via the `/admin` URL or the header **Admin** button. Non-admin users see a clean, neutral **"Admin access denied"** screen with no leaked identity details.

- **2-Column Layout:** Persistent left navigation sidebar (`Dashboard`, `Users & Roles`, `Projects`, `Activities`, `Emails`, `Security`) with collapsible mobile drawer.
- **Dashboard View:** 6 executive KPI cards (Total Users, Projects, Total Tasks, Completed %, Overdue, and live **Brevo Quota Today** showing sent/300 & remaining credits), visual Task Status Distribution bar, Top Active Users leaderboard, and Recent Activity preview.
- **Users & Roles View:** Inline **Create New User** form (auto-confirmed by default, bypassing auth email rate limits), searchable user directory with project counts and task workload metrics, role assignment dropdowns, inline password reset, and confirmed user deletion.
- **Projects View:** Searchable directory of all projects across all accounts showing owner, task breakdown, completion progress bar, and creation date.
- **Activities View:** Automatic PostgreSQL trigger-backed audit trail capturing task, project, collaborator, and admin events—filterable by `All Activity`, `My Activity`, `Super Admin Activity`, and `Users Activity`.
- **Emails View (Brevo Quota Monitor):** Live Brevo free-tier email quota dashboard (`Sent Today`, `Remaining Today`, `Daily Free Limit: 300`, `Failed Today`, color-coded usage bar, `Live from Brevo` status badge, and `00:00 UTC` daily reset indicator) paired with a searchable delivery log table of all Task Assigned, Task Completed, and Daily Digest emails.
- **Security View:** Self-service admin password update (with password visibility eye toggle) and Role Boundaries reference.

---

## 6. Authentication & Security Highlights

- **Email & Password Auth with Visibility Toggles:** Sign In, Create Account, and Forgot Password / Password Recovery flows—every password field includes an Eye/EyeOff toggle.
- **Duplicate Signup & Rate-Limit Handling:** Detects already-registered accounts cleanly with a **Resend confirmation email** option and clear guidance on rate limits.
- **Database-Enforced Security:** Row-Level Security on `tasks`, `projects`, `collaborators`, `user_notification_prefs`, `user_roles`, and `activity_logs`, backed by column-level update triggers (`enforce_task_update_permissions`, `enforce_max_three_projects`, `enforce_task_project_ownership`).

---

## 7. Changelog

- **v1.1 (Dec 21, 2026):** Added live **Brevo Daily Email Quota Monitor & Delivery Logs** (`Emails` tab + Dashboard KPI card) in `/admin`, backed by `email_logs` table, Edge Function delivery logging, and live Brevo Account API credit lookup. Fixed drag-and-drop drop-release flicker via optimistic `flushSync` + Realtime echo suppression.
- **v1.0 (Dec 21, 2026):** Initial living specification covering Projects (max 3), separate Collaborations panel, Option B Collaborator Permissions, Smooth DnD Reordering & Manual Sort, Resizable Sidebar + Mobile Drawer, Boss & Daily Digest Email Triggers, Password Eye Toggles, and the 2-column `/admin` Super Admin Dashboard.
