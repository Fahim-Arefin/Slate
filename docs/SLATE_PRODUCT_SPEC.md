# Slate — Product Overview, Feature Analysis & Multi-Role Guide

**Live Application:** [https://slate-pi-five.vercel.app](https://slate-pi-five.vercel.app)
**Admin Console:** [https://slate-pi-five.vercel.app/admin](https://slate-pi-five.vercel.app/admin)
**Architecture:** React 19 + Vite (Vercel) · PostgreSQL + Auth + Realtime + Edge Functions (Supabase) · Transactional Email (Brevo)
**Operating Cost:** $0/month Free-Tier Architecture
**Last Updated:** December 28, 2026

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
| Edit title, instructions, dates, priority, assignee, tags, links, images, recurrence | Allowed | Read-only (locked by owner) | Allowed | Allowed |
| Edit Collaborator Note, Blocked Flag & Threaded Comments | Allowed (views collab note; can comment & flag blocked) | Allowed (editable) | Allowed | Allowed |
| Checklists / Subtasks | Full add, edit, toggle, delete | Toggle completion only (DB enforced) | Full on own | Full on own |
| Bullet Points (with expandable details) | Full add, inline edit, reorder, delete | View & toggle expand/collapse only (DB enforced) | Full on own | Full on own |
| Manage personal Collaborators directory (removal auto-unassigns tasks) | Allowed | Not applicable | Allowed | Allowed |
| Access `/admin` Console | Denied ("Admin access denied") | Denied | Allowed | Allowed |
| Create regular users, reset regular user passwords, view analytics and audit logs | Not allowed | Not allowed | Allowed | Allowed |
| Create/promote/demote Admins & Super Admins, reset Admin passwords, delete Admin accounts | Not allowed | Not allowed | Not allowed | Exclusive |

### Role Descriptions

- **Regular User:** Has complete ownership of their own workspace—up to 3 projects, unlimited tasks, collaborator directory, and personal notification settings. Cannot access `/admin` or alter tasks owned by someone else beyond permitted collaborator actions.
- **Collaborator (Contextual Role):** Automatically applies whenever another user assigns you a task inside their project. You see that project in your **Collaborations** panel (labeled with the owner's email) and can only see tasks assigned to you in that project. You can update **Status**, drag-reorder, and write a **Collaborator Note**, while the owner's title, instructions, dates, priority, and delete controls stay strictly locked.
- **Admin:** Has all Regular User capabilities plus access to `/admin` to view workspace analytics, projects, activity logs, create new users (auto-confirmed), and reset regular user passwords. Cannot grant/revoke `super_admin` or delete Admin/Super Admin accounts.
- **Super Admin:** Ultimate workspace authority. Holds all Admin capabilities plus exclusive power to promote or demote Admins and Super Admins, reset Admin passwords, and delete any non-self account.

---

## 3. Core Workspace Features

### 3.1 Projects & Collaboration Separation
- **My Projects Panel (Max 3 per User):** Each account can create up to 3 projects (enforced in both UI and PostgreSQL trigger). Includes inline project creation, inline rename, open-task counters, and custom confirmation modal before deletion (always requiring at least 1 project to remain).
- **Collaborations Panel:** Completely separates external shared projects from your own projects, visually matching **My Projects** with dashed inactive / solid active bordered cards, title-aligned `Users` icons, indented **Owner Email** (`by owner@example.com`), and open task counts.
- **Multi-Boss Owner Filter:** When two or more people assign tasks to you, a `CustomSelect` owner dropdown (with collaborator avatars and rotating chevron, matching the toolbar Sort dropdown) automatically appears inside Collaborations so you can filter by which owner/boss assigned you.
- **Project Context Banner:** Clearly identifies whether you are viewing `My Project` or a `Collaboration` project owned by someone else, automatically hiding owner-only buttons (`New Task`, `Quick-Add`, `Clear All`) on shared projects.

### 3.2 Views, Kanban Board & Small-Team Productivity
- **Board / List / Calendar View Switcher:** Switch any project seamlessly between 3-column **Board** (`To Do`, `In Progress`, `Done`), compact scannable **List** table, and monthly **Calendar** grid plotting `start_date`/`end_date` deadlines.
- **Unified "My Focus / Today" Cockpit:** Sidebar workspace view aggregating every Overdue, Due/Starting Today, In Progress, and Blocked task across **all My Projects + Collaborations** in one morning agenda (preserving Option B read-only rules on shared tasks), with a persisted **Project Filter Selector** (`All Projects` or any specific Owned / Collaboration project with live focus task counts, saved in `localStorage`).
- **Delegated / Team Workload View:** Gives any project owner a cross-project breakdown of all tasks assigned to teammates, grouped by collaborator with open, in-progress, overdue, blocked, and done counts.
- **Checklists / Subtasks:** Add checkable subtasks inside any task with live `3/5` progress pills on cards; collaborators can check/uncheck steps while checklist text and deletion stay locked to the owner at the database layer.
- **Collapsible Bullet Points:** Dedicated 5th tab in the Task modal (`<= 30` points per task) showing bullet titles collapsed by default with independently toggleable detailed explanations (`Expand all / Collapse all`), drag-to-reorder, inline click-outside-to-commit editing, TaskCard bullet-count badge, board search matching, and owner-only write enforcement at the database layer.
- **Threaded Task Comments:** Append-only, Realtime-synced discussion thread (`<= 2,000` chars) inside every task modal for owner and assignee, replacing single-slot back-and-forth.
- **Optimized Task Image Uploads & Reference Links:** Attach up to **3 auto-compressed WebP images** (max 1280px, paste `Ctrl+V` / drag-and-drop / file picker, click-to-zoom lightbox) stored in a **private RLS-protected Supabase Storage bucket** (`task-attachments`, auto-cleaned when tasks are deleted) plus up to **5 structured web links** (Figma, Docs, GitHub, Loom).
- **Color-Coded Labels & One-Click Blocked Flag:** Add up to 8 color-coded tags per task, and let either the owner or collaborator flag a task as **Blocked** with a short reason (`<= 300` chars) that surfaces on the card and pings the other party in-app.
- **Recurring Tasks:** Set `Daily`, `Weekdays`, `Weekly`, or `Monthly` recurrence; completing a recurring task automatically spawns the next occurrence in `To Do` with shifted dates, duplicate-spawn protection, and a clear 7.5s `recurrence` toast confirming both completion and the newly created copy (with next due/start date).
- **Command Palette (`Cmd/Ctrl+K`) & Reusable Task Templates:** Jump to any project, view, task, or template in 2 keystrokes, and save up to 10 reusable task templates (pre-filled title, notes, priority, tags, and checklist).
- **Inline Quick-Add & Smooth Drag-and-Drop:** Capture tasks in 2 seconds; drag via a zero-dependency **Pointer Events** Kanban engine featuring a floating lifted card overlay, animated Ghost Drop Slot, FLIP sibling sliding, edge auto-scroll, ref-counted Realtime echo suppression, `localStorage`-persisted Board sort mode (`Manual`, `Smart`, `Due Date`, `Priority`, `Title`), and all-3-column visual-order locking when switching to `Manual`.
- **Reopen to Previous Column & Position:** Marking a task `Done` (via checkmark or drag-and-drop) persists `previous_status` and `previous_position` in Supabase (`015_task_previous_location.sql`) so reopening returns it to its exact prior column and row across devices.
- **Clickable Task Card & List Chips (Modal-Ordered):** Footer chips on Board cards and inline pills in List View are ordered to match the Edit Task modal tabs and jump straight to the matching tab/section—**Dates** & **Notes** → *Overview* (with subtle left-accent section highlight), **Recurrence**, **Collaborator Note**, **Blocked**, & **`+N` tags** → *People & Plan* (with section highlight), **Bullet Points**, **Checklist**, **Media & Links**, and **Comments** → dedicated *Comments* modal.
- **Safe Destructive Actions:** Custom confirmation modals for Project Delete, Task Delete, Clear All Done, and Collaborator Delete (which automatically unassigns that collaborator's tasks and revokes access)—paired with stacked Undo toast notifications.

### 3.3 Search, Filters & Adaptive Layout
- **Resizable Left Sidebar:** Grab and drag the right edge of the sidebar on desktop to resize both the sidebar and the main Kanban board together as a unified grid (persisted in `localStorage`; double-click to reset). Overview stat cards fluidly reflow via CSS container queries.
- **Mobile-Friendly Drawer:** On screens 960px and below, the sidebar collapses into a smooth slide-over drawer toggled from the header.
- **View-Aware Dynamic Filter Toolbar:** **Board** keeps its dedicated Search / Priority / Assignee / Sort (including `Manual`) toolbar untouched. Switching to **List** dynamically swaps in Status pills (`All / Active / To Do / In Progress / Done`), a Priority select, Assignee, and non-manual List Sort. Switching to **Calendar** swaps in Status pills (`All / Open / Done`), Priority pills, and an `Unscheduled On/Off` toggle.
- **Flexible Filter Reset:** Highlighted `Reset filters (N)` button with active filter count badge, plus an `Auto-reset filters on project switch` preference toggle.
- **Keyboard Shortcuts:** `N` (New Task), `/` (Focus Search), `Esc` (Clear Search / Close Modal).
- **Theme Support:** Seamless Light and Dark mode synced across tabs.

---

## 4. Real-Time Sync & Email Notification System

### 4.1 Live Multi-Device & Multi-User Sync
- **Supabase Realtime:** Changes to tasks and projects propagate live across open tabs and teammates' browsers without manual refresh.
- **Tab-Resume Refresh:** Returning to a backgrounded tab automatically performs a silent refresh to catch any missed events.

### 4.2 In-App Notification Bell & High-Signal Email Triggers (Brevo)
- **In-App Notification Bell (0 Brevo Quota):** Real-time header bell with unread badge for **Task Assigned**, **Task Completed**, **New Comments**, and **Task Blocked** events—populated by Postgres triggers and auto-pruned after 30 days. Comments and Blocked flags stay in-app only to protect Brevo's free quota.
- **Brevo Quota & Anti-Abuse Protections:** Atomic Postgres cooldown claims before sending, **20 emails/day per-user cap**, and a **250 emails/day global cap** reserving 50 Brevo credits/day for Auth emails and Daily Digests.
1. **Task Assigned (Instant Email to Collaborator):** Sent when an owner assigns a task to a teammate. Includes a **`Send email notification`** checkbox (on by default), atomic 60-second cooldown, `[Project Name]` badge, and direct `?task=<id>` deep link.
2. **Task Completed (Instant Email to Boss):** Automatically notifies the task owner when a collaborator marks an assigned task `Done`, including the `[Project Name]` badge, `Collaborator Note`, and direct review link (atomic 5-minute cooldown).
3. **Daily Morning Digest (Scheduled Cron):** Sends one consolidated digest per user covering `Overdue — Not Started`, `Overdue — Still In Progress`, `Starting Today`, and—for task owners—an **`Overdue on Your Team`** section. Respects each user's independent Bell mute toggle, local IANA timezone, and retry-safe per-recipient tracking.

---

## 5. Admin Console (`/admin`)

Accessible exclusively to **Admin** and **Super Admin** accounts via the `/admin` URL or the header **Admin** button. Non-admin users see a clean, neutral **"Admin access denied"** screen with no leaked identity details.

- **2-Column Layout:** Persistent left navigation sidebar (`Dashboard`, `Users & Roles`, `Projects`, `Activities`, `Emails`, `Security`) with collapsible mobile drawer.
- **Dashboard View:** Balanced 4×2 grid of 8 executive KPI cards (Total Users, Projects, Total Tasks, Completed %, Overdue, live **Brevo Quota Today**, **Bucket Storage**, and **Restricted Users**), visual Task Status Distribution bar, Top Active Users leaderboard (with clickable avatar preview lightbox), and Recent Activity preview.
- **Users & Roles View:** Inline **Create New User** form (auto-confirmed by default, bypassing auth email rate limits), searchable user directory with clickable uploaded profile pictures (large preview modal), project counts and task workload metrics, role assignment dropdowns, inline password reset, **Ban / Restrict & Unban** controls (blocks sign-in with a clear policy-violation message on the login screen and sends an immediate Brevo restriction email), and confirmed user deletion.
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

- **v2.11 (Dec 28, 2026):** **Pointer Board DnD Overhaul:** replaced HTML5 drag-and-drop with a zero-dependency Pointer Events engine featuring a floating lifted card overlay, animated Ghost Drop Slot, FLIP sibling sliding, edge auto-scroll, ref-counted Realtime echo suppression, `localStorage`-persisted Board sort mode, and all-3-column visual-order lock when switching into `Manual`. **Clear Recurring-Task Completion Toast:** added a 7.5s `recurrence` toast variant with primary + detail text and live-region announcement confirming both completion and the spawned copy in `To Do` with next due/start date. **Reopen to Previous Column & Row:** persisted `previous_status` and `previous_position` in Supabase (`015_task_previous_location.sql`) so unticking/reopening a `Done` task restores it to its exact prior column and slot across devices (with toast feedback and dynamic checkmark tooltip). **View-Aware Dynamic Filter Toolbar:** kept **Board** filters untouched while dynamically adapting **List** (`All / Active / To Do / In Progress / Done` status pills, Priority select, Assignee, non-manual Sort) and **Calendar** (`All / Open / Done` status pills, Priority pills, `Unscheduled On/Off` toggle). **Collaborations Sidebar Redesign:** replaced the native `<select>` with Slate's `CustomSelect` (matching Sort dropdown height, padding, avatars, and rotating chevron) and styled collaboration cards to match **My Projects** (dashed/solid bordered cards with title-aligned `Users` icon and indented owner email). **Clickable Modal-Ordered Card & List Chips:** converted TaskCard footer summary items, the `+N` tags pill, and List View pills into accessible buttons ordered to match the Edit Task modal tabs, jumping directly to their target tab/Comments modal with a subtle zero-layout-shift left-accent section highlight (`Dates`, `Notes`, `Recurrence`, `Blocked`, `Tags`, `Collaborator Note`).
- **v2.10 (Dec 24, 2026):** **Bullet Points Tab:** added a dedicated 5th Task Modal tab with collapsed-by-default expandable details (`Expand all / Collapse all`), Checklist-matched styling, inline edit with click-outside auto-commit, drag-to-reorder, owner-only DB enforcement (`014_task_bullet_points.sql`), TaskCard count chip, and board search support. **Expanded Modal Draft Protection:** typing/editing in **Checklist** (add & inline edit), **Reference Links**, **Bullet Points**, and **Custom Tags** immediately marks the modal dirty, activates **Save Changes / Create Task**, triggers the unsaved-changes guard on outside click / Escape, persists & restores unfinished input drafts in `localStorage`, and auto-commits valid pending inputs on Save. **My Focus Project Filter:** added a `localStorage`-persisted project selector (`All Projects` + all Owned & Collaboration projects with per-project focus counts and empty-state reset) in the My Focus view.
- **v2.9 (Dec 23, 2026):** Edit Task Modal & Drafts UX Polish: separated **Comments** out of the modal tab bar into a dedicated independent Comments modal triggered by a prominent accent-tinted header **Comments** button (with live count pill) leaving 4 unified form tabs (`Overview`, `People & Plan`, `Checklist`, `Media & Links`); added dynamic full-height Checklist expansion before scrolling; refined People & Plan **Tags** spacing, vertical alignment, and drag-to-reorder affordances; enabled Media & Links **Add** on either Label or URL with red invalid-URL highlighting; standardized disabled-until-ready styling across all modal action buttons; matched backdrop outside-click behavior to the `×`/Cancel **Unsaved Changes** guard; restyled the Calm Linear **You have unsaved changes** prompt with a themed **Keep as Draft** button; added distinct violet **Draft** badges on Board cards, List rows, and the Header **New Task** button; and added **Task Card & List comment count indicator icons** (`fetchCommentCountsForTasks` + Realtime sync).
- **v2.8 (Dec 23, 2026):** 10-Item Bug-Report Sprint: added drag-to-reorder & click-to-edit inline Checklists (on both New & Edit Task) unified under a single dirty-aware **Save Changes** footer across Overview/People/Checklist/Media (with Comments remaining instant-post), added `localStorage` **Unsaved Drafts** with restore banner + **Unsaved Changes** confirmation guard on Cancel/Esc/backdrop, added drag-to-reorder **Tags** in People & Plan, fixed filtered Board drag-and-drop snap-back (locked visual drop slot + RLS-safe reindex), added **Desktop Per-Column Vertical Scrollbars** (zero whole-page scroll on Board), added **Sidebar Project Drag-to-Reorder** + **Dynamic Project Limits** (global default in `/admin → Projects` + per-user override in `/admin → Users & Roles` via `013_project_order_and_limits.sql`), and upgraded bottom-right **Toast Notifications** with colored status accent bars, elevation, and animated pause-on-hover countdown bars.
- **v2.7 (Dec 23, 2026):** Storage Lifecycle & Orphan Cleanup Hardening: fixed the Undo-after-delete bug by deferring task image deletion until the 5-second Undo toast expires (covering both single task delete and Clear All Done), added automatic cleanup of unsaved task image uploads when closing Edit Task without saving, added cascade Storage cleanup on Project Delete and Admin User Delete (task attachments + profile avatar), updated `task-attachments` RLS (`012_storage_delete_owner_policy.sql`) so owners can delete attachments after parent rows are removed, and added a daily automatic orphan file sweeper inside `send-daily-reminders` (1-hour safety buffer).
- **v2.6 (Dec 23, 2026):** Selector & Date Picker Overhaul: fixed Edit Task modal dropdowns rendering inside native `<dialog>` top-layer (`triggerRef.closest('dialog')`), unified all main-app `CustomSelect` triggers (including Board Toolbar `Everyone` and `Smart` selectors) to left-aligned Admin Panel selector styling, and replaced native browser date inputs on **Start Date** and **End Date** with a custom, full-field-clickable **DatePicker** calendar popover matching Slate's Calm Linear theme.
- **v2.5 (Dec 23, 2026):** Admin Filters & Main UI Polish: added dedicated per-tab filters across every `/admin` panel (Users: separate Email search + Role + Status/Banned filter; Projects: Status filter; Activities: Action Category filter; Emails: Type + Status filters; Storage: Visibility filter), upgraded `CustomSelect` dropdowns to portal-rendered compact menus matching Slate's Calm Linear theme with no duplicate arrows or clipping, ensured assignee avatars render cleanly inside Board task cards, and added a 1-step confirmation modal before removing a profile photo.
- **v2.4 (Dec 23, 2026):** Admin Panel Polish & User Restriction System: added **Ban / Restrict & Unban** workflow in `/admin` and `admin-api` (blocks restricted users at Supabase Auth with a clear policy-violation notice on the sign-in screen and dispatches an immediate Brevo notification email logged to `email_logs` & `activity_logs`), balanced the Admin Dashboard KPI strip into a full **4×2 grid** (adding the `Restricted Users` card next to `Bucket Storage`), tightened Activity table rows into a 4-column layout with no middle gap, made uploaded user avatars clickable across `/admin` to open a **large profile picture preview modal**, and increased Admin Panel typography for better legibility.
- **v2.3 (Dec 23, 2026):** Dual-Track UI & Admin Release: replaced native Task Modal selects with custom dark/light `CustomSelect` dropdowns, fixed Comments vertical scrolling, separated Board Toolbar into 4 clean groups (Search / Priority / Assignee+Sort / Reset+Auto-reset), added interactive `ImageCropperModal` for both profile avatars (`1:1` circle) and task images (`Free/1:1/4:3/16:9` + zoom & rotate), synced `/admin` visual design to Slate's Calm Linear theme, replaced blocking admin loader with 5 independent non-blocking cached sections (`Map` + `sessionStorage` SWR), and added live **Supabase Bucket Storage Monitor** (`task-attachments` + `avatars` against Supabase's 1 GB free-tier limit) in `admin-api` & `/admin`.
- **v2.2 (Dec 23, 2026):** UI/UX Refinement Pass: new geometric Slate logo, true 3-column organized Header (centered Search + 5-item right bar + Account Menu with WebP **Profile Avatar Upload** shown across Header, Board cards, List, Delegated, and Comments via `user_profiles` + `avatars` bucket), zero-shift Project Filter Bar (Reset pinned in fixed right slot), wider fixed-size (`820×640`) **5-tab Task Modal** (`Overview`, `People & Plan`, `Checklist`, `Media & Links`, `Comments`) with **Download buttons** on all uploaded task images & lightbox, rounded dotted borders on unselected owned projects, and unified main-board design across `My Focus`, `Delegated`, and `Templates`.
- **v2.1 (Dec 23, 2026):** Shipped **Option A ("Calm Linear") UI/UX Redesign**: 3-Zone 56px Header with hairline-grouped actions, distinct `<Bell>` (In-App) vs `<Mail>/<MailX>` (Daily Email Digest) icons, Account Avatar menu, and `<Keyboard>` Shortcuts modal; Zero-Scroll Sidebar with filters moved into a compact Project Filter Bar; prominent accent-tinted Quick-Add bar (`Add ↵`); decluttered desktop Kanban cards; centered `680px` 3-tab Task Modal (`Details` with auto-expanding collapsible disclosures + dirty-aware `Save Changes`, decoupled auto-saved `Checklist` & `Comments` tabs with deferred image deletion); systemic icon/text/number-badge vertical alignment fixes; fixed List View sorting (`sortBy` + live `todayISO`), 4 orphaned CSS classes, and `My Focus` task deduplication.
- **v2.0 (Dec 22, 2026):** Full Security/Reliability Hardening (all P0/P1/P2 audit fixes: strict Admin-vs-Super-Admin enforcement, atomic Brevo cooldowns & 20/day per-user + 250/day global quota caps, CORS origin allowlist, advisory-locked max-3 projects, collaborator removal auto-unassign, filtered DnD reorder fix, Realtime duplicate-project fix, mobile header/drawer/touch fixes, lazy-loaded `/admin`) + All 9 Small-Team V2 Features (**My Focus/Today**, **Delegated Workload**, **Board/List/Calendar Views**, **Checklists/Subtasks**, **Threaded Comments**, **In-App Notification Bell**, **Optimized Private WebP Task Image Uploads + Reference Links**, **Color-Coded Labels + Blocked Flag**, **Recurring Tasks**, and **Command Palette `Cmd/Ctrl+K` + Task Templates**).
- **v1.1 (Dec 21, 2026):** Added live **Brevo Daily Email Quota Monitor & Delivery Logs** (`Emails` tab + Dashboard KPI card) in `/admin`, backed by `email_logs` table, Edge Function delivery logging, and live Brevo Account API credit lookup. Fixed drag-and-drop drop-release flicker via optimistic `flushSync` + Realtime echo suppression.
- **v1.0 (Dec 21, 2026):** Initial living specification covering Projects (max 3), separate Collaborations panel, Option B Collaborator Permissions, Smooth DnD Reordering & Manual Sort, Resizable Sidebar + Mobile Drawer, Boss & Daily Digest Email Triggers, Password Eye Toggles, and the 2-column `/admin` Super Admin Dashboard.
