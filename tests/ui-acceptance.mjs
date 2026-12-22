/**
 * Black-box headless Chrome CDP UI Acceptance Verification Harness (R1–R5)
 *
 * Usage:
 *   node tests/ui-acceptance.mjs
 *
 * Strictly local: spawns `npm run preview -- --host 127.0.0.1 --port 4173`,
 * launches `/usr/bin/google-chrome` headless with CDP, intercepts Supabase API
 * calls locally with deterministic fixtures (zero live network mutations),
 * and verifies R1–R5 in both desktop (1440x900) and mobile (390x844) viewports.
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CHROME_BIN = '/usr/bin/google-chrome';
const PREVIEW_PORT = Number(process.env.SLATE_PREVIEW_PORT || 4173);
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

// ---------- Fixtures ----------

const MOCK_USER = {
  id: '11111111-1111-4111-8111-111111111111',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'admin@slate.local',
  email_confirmed_at: '2026-01-01T00:00:00.000Z',
  user_metadata: { full_name: 'Slate Admin' },
  app_metadata: { provider: 'email', providers: ['email'] },
};

const MOCK_PROJECTS = [
  {
    id: '22222222-2222-4222-8222-222222222221',
    owner_id: MOCK_USER.id,
    owner_email: MOCK_USER.email,
    name: 'Personal',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    owner_id: MOCK_USER.id,
    owner_email: MOCK_USER.email,
    name: 'Product Launch',
    created_at: '2026-01-02T00:00:00.000Z',
    updated_at: '2026-01-02T00:00:00.000Z',
  },
];

const MOCK_COLLABORATORS = [
  {
    id: '33333333-3333-4333-8333-333333333331',
    owner_id: MOCK_USER.id,
    name: 'Alice Chen',
    email: 'alice@slate.local',
    created_at: '2026-01-03T00:00:00.000Z',
  },
  {
    id: '33333333-3333-4333-8333-333333333332',
    owner_id: MOCK_USER.id,
    name: 'Bob Patel',
    email: 'bob@slate.local',
    created_at: '2026-01-04T00:00:00.000Z',
  },
];

const MOCK_TASKS = [
  {
    id: '44444444-4444-4444-8444-444444444441',
    user_id: MOCK_USER.id,
    project_id: MOCK_PROJECTS[0].id,
    title: 'Audit Slate UI & Comments',
    notes: 'Verify custom dropdowns and comment scrolling.',
    collaborator_note: 'Pinned note: please verify scroll behavior with 25+ comments.',
    start_date: '2026-12-20',
    end_date: '2026-12-28',
    priority: 'high',
    status: 'in_progress',
    position: 1000,
    assignee_name: 'Alice Chen',
    assignee_email: 'alice@slate.local',
    tags: ['design', 'urgent'],
    is_blocked: false,
    blocked_reason: '',
    links: [],
    images: [],
    recurrence_rule: 'weekly',
    recurrence_spawned_at: null,
    created_at: '2026-12-20T10:00:00.000Z',
    updated_at: '2026-12-22T10:00:00.000Z',
  },
  {
    id: '44444444-4444-4444-8444-444444444442',
    user_id: MOCK_USER.id,
    project_id: MOCK_PROJECTS[0].id,
    title: 'Prepare Release Notes',
    notes: '',
    collaborator_note: '',
    start_date: '2026-12-21',
    end_date: '2026-12-29',
    priority: 'medium',
    status: 'todo',
    position: 2000,
    assignee_name: null,
    assignee_email: null,
    tags: ['docs'],
    is_blocked: false,
    blocked_reason: '',
    links: [],
    images: [],
    recurrence_rule: null,
    recurrence_spawned_at: null,
    created_at: '2026-12-21T10:00:00.000Z',
    updated_at: '2026-12-21T10:00:00.000Z',
  },
];

const MOCK_COMMENTS = Array.from({ length: 26 }, (_, i) => ({
  id: `55555555-5555-4555-8555-${String(i + 1).padStart(12, '0')}`,
  task_id: MOCK_TASKS[0].id,
  author_id: i % 2 === 0 ? MOCK_USER.id : '66666666-6666-4666-8666-666666666666',
  author_email: i % 2 === 0 ? MOCK_USER.email : 'alice@slate.local',
  body: `Comment #${i + 1}: Reviewing layout spacing, keyboard accessibility, and scroll behavior across long threads.`,
  created_at: new Date(Date.UTC(2026, 11, 20, 10, i)).toISOString(),
}));

function buildAdminFixtures() {
  const currentUser = { id: MOCK_USER.id, email: MOCK_USER.email, role: 'super_admin' };
  const users = [
    {
      id: MOCK_USER.id,
      email: MOCK_USER.email,
      role: 'super_admin',
      emailConfirmed: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      lastSignInAt: '2026-12-22T18:00:00.000Z',
      projectsCount: 2,
      tasksOwned: 12,
      tasksAssigned: 3,
      tasksDone: 7,
      tasksOverdue: 1,
    },
    {
      id: '66666666-6666-4666-8666-666666666666',
      email: 'alice@slate.local',
      role: 'user',
      emailConfirmed: true,
      createdAt: '2026-01-03T00:00:00.000Z',
      lastSignInAt: '2026-12-22T17:00:00.000Z',
      projectsCount: 1,
      tasksOwned: 5,
      tasksAssigned: 2,
      tasksDone: 3,
      tasksOverdue: 0,
    },
  ];
  const summary = {
    totalUsers: 2,
    confirmedUsers: 2,
    superAdmins: 1,
    admins: 0,
    regularUsers: 1,
    totalProjects: 3,
    totalCollaborators: 2,
    totalTasks: 17,
    todoTasks: 4,
    inProgressTasks: 3,
    doneTasks: 10,
    overdueTasks: 1,
  };
  const projects = [
    {
      id: MOCK_PROJECTS[0].id,
      name: 'Personal',
      ownerEmail: MOCK_USER.email,
      tasksCount: 10,
      doneCount: 6,
      overdueCount: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: MOCK_PROJECTS[1].id,
      name: 'Product Launch',
      ownerEmail: MOCK_USER.email,
      tasksCount: 7,
      doneCount: 4,
      overdueCount: 0,
      createdAt: '2026-01-02T00:00:00.000Z',
    },
  ];
  const activityLogs = [
    {
      id: 'act-1',
      action: 'task_created',
      entity_type: 'task',
      entity_id: MOCK_TASKS[0].id,
      actor_email: MOCK_USER.email,
      actor_role: 'super_admin',
      details: { title: 'Audit Slate UI & Comments', assignee_email: 'alice@slate.local' },
      created_at: '2026-12-22T12:00:00.000Z',
    },
    {
      id: 'act-2',
      action: 'task_completed',
      entity_type: 'task',
      entity_id: 'task-99',
      actor_email: 'alice@slate.local',
      actor_role: 'user',
      details: { title: 'Verify dark tokens' },
      created_at: '2026-12-22T11:30:00.000Z',
    },
  ];
  const emailStats = {
    source: 'brevo_live',
    sentToday: 18,
    slateSentToday: 12,
    remainingToday: 282,
    dailyLimit: 300,
    planType: 'free',
    failedToday: 0,
    resetsAt: '00:00 UTC',
  };
  const emailLogs = [
    {
      id: 'email-1',
      kind: 'task_assigned',
      recipient_email: 'alice@slate.local',
      subject: 'Assigned: Audit Slate UI & Comments',
      status: 'sent',
      error_message: null,
      created_at: '2026-12-22T12:01:00.000Z',
    },
  ];
  const storageStats = {
    source: 'supabase_live',
    limitBytes: 1073741824,
    limitMb: 1024,
    usedBytes: 15728640, // 15.0 MB
    usedMb: 15.0,
    remainingBytes: 1058013184,
    remainingMb: 1009.0,
    usagePct: 1.5,
    totalBuckets: 2,
    totalFiles: 42,
    truncated: false,
  };
  const buckets = [
    {
      id: 'task-attachments',
      name: 'task-attachments',
      public: false,
      fileCount: 30,
      usedBytes: 12582912, // 12.0 MB
      usedMb: 12.0,
      pctOfLimit: 1.17,
      fileSizeLimitBytes: 1048576,
      allowedMimeTypes: ['image/webp', 'image/png', 'image/jpeg', 'image/gif'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-12-22T10:00:00.000Z',
    },
    {
      id: 'avatars',
      name: 'avatars',
      public: true,
      fileCount: 12,
      usedBytes: 3145728, // 3.0 MB
      usedMb: 3.0,
      pctOfLimit: 0.29,
      fileSizeLimitBytes: 524288,
      allowedMimeTypes: ['image/webp', 'image/png', 'image/jpeg'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-12-22T09:00:00.000Z',
    },
  ];

  return {
    users_summary: { currentUser, summary, users },
    projects: { currentUser, projects },
    activities: { currentUser, activityLogs },
    emails: { currentUser, emailStats, emailLogs },
    storage: { currentUser, storageStats, buckets },
    overview: {
      currentUser,
      summary,
      users,
      projects,
      activityLogs,
      emailStats,
      emailLogs,
    },
  };
}

// ---------- Helpers ----------

function getSupabaseProjectRef() {
  const envPaths = [
    path.join(ROOT_DIR, '.env.local'),
    path.join(ROOT_DIR, '.env'),
  ];
  for (const p of envPaths) {
    if (!fs.existsSync(p)) continue;
    const content = fs.readFileSync(p, 'utf8');
    const match = content.match(/VITE_SUPABASE_URL\s*=\s*(.+)/);
    if (match) {
      const rawUrl = match[1].trim().replace(/^['"]|['"]$/g, '');
      try {
        const host = new URL(rawUrl).hostname;
        return host.split('.')[0];
      } catch {
        // ignore
      }
    }
  }
  return 'mock-project';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(`${msg.error.message} (${msg.error.code})`));
          } else {
            entry.resolve(msg.result);
          }
        }
      } else if (msg.method) {
        const handlers = this.eventHandlers.get(msg.method) || [];
        for (const fn of handlers) fn(msg.params);
      }
    });
  }

  on(method, fn) {
    if (!this.eventHandlers.has(method)) {
      this.eventHandlers.set(method, []);
    }
    this.eventHandlers.get(method).push(fn);
  }

  send(method, params = {}, sessionId = undefined) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  async eval(expression, sessionId = undefined) {
    const res = await this.send(
      'Runtime.evaluate',
      {
        expression,
        awaitPromise: true,
        returnByValue: true,
      },
      sessionId,
    );
    if (res.exceptionDetails) {
      const desc =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Eval exception';
      throw new Error(`Browser eval failed: ${desc}`);
    }
    return res.result?.value;
  }

  close() {
    this.ws?.close();
  }
}

async function waitForSelector(cdp, selector, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await cdp.eval(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    if (found) return true;
    await sleep(80);
  }
  throw new Error(`Timed out waiting for selector: ${selector}`);
}

async function waitForCondition(cdp, fnExpr, description, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await cdp.eval(fnExpr);
    if (ok) return ok;
    await sleep(80);
  }
  throw new Error(`Timed out waiting for condition: ${description}`);
}

async function dispatchKey(cdp, key, { ctrl = false, meta = false } = {}) {
  let modifiers = 0;
  if (ctrl) modifiers |= 2;
  if (meta) modifiers |= 4;
  const code =
    key === 'Escape'
      ? 'Escape'
      : key === '/'
        ? 'Slash'
        : `Key${key.toUpperCase()}`;
  const windowsVirtualKeyCode =
    key === 'Escape'
      ? 27
      : key === '/'
        ? 191
        : key.toUpperCase().charCodeAt(0);
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    key,
    code,
    windowsVirtualKeyCode,
    modifiers,
  });
  if (key.length === 1 && !ctrl && !meta) {
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'char',
      text: key,
      unmodifiedText: key,
      modifiers,
    });
  }
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code,
    windowsVirtualKeyCode,
    modifiers,
  });
}

async function launchPreviewServer() {
  const viteBin = path.join(ROOT_DIR, 'node_modules', '.bin', 'vite');
  const proc = spawn(
    viteBin,
    ['preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    {
      cwd: ROOT_DIR,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
    },
  );
  let logs = '';
  proc.stdout.on('data', (d) => { logs += d.toString(); });
  proc.stderr.on('data', (d) => { logs += d.toString(); });
  try {
    await waitForHttp(BASE_URL, 15000);
  } catch (err) {
    try { process.kill(-proc.pid, 'SIGTERM'); } catch {}
    throw new Error(`Preview server failed to start: ${err.message}\n${logs}`);
  }
  return proc;
}

async function launchChrome() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'slate-cdp-'));
  const proc = spawn(
    CHROME_BIN,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );

  let stderr = '';
  const wsUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools WS URL.\n${stderr}`));
    }, 15000);

    const onData = (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}): ${stderr}`));
    });
  });

  return { proc, wsUrl, userDataDir };
}

// ---------- Main Acceptance Suite ----------

async function runAcceptance() {
  if (!fs.existsSync(CHROME_BIN)) {
    throw new Error(`Missing Chrome binary at ${CHROME_BIN}`);
  }
  const distDir = path.join(ROOT_DIR, 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ not found. Run `npm run build` before running tests/ui-acceptance.mjs.');
  }

  const projectRef = getSupabaseProjectRef();
  const previewProc = await launchPreviewServer();
  const chrome = await launchChrome();
  const browserCdp = new CDPClient(chrome.wsUrl);

  const consoleErrors = [];
  const pageExceptions = [];
  const adminActionCalls = [];
  const uploadedStoragePaths = [];

  // Control flags for R4 delayed/failing section tests
  const scenario = {
    delayEmailsMs: 0,
    failStorageCount: 0,
    storageErrorExpected: false,
  };

  const adminFixtures = buildAdminFixtures();

  try {
    await browserCdp.connect();
    const { targetInfos } = await browserCdp.send('Target.getTargets');
    let pageTarget = targetInfos.find((t) => t.type === 'page');
    if (!pageTarget) {
      const created = await browserCdp.send('Target.createTarget', { url: 'about:blank' });
      pageTarget = { targetId: created.targetId };
    }

    const targetsRes = await fetch(chrome.wsUrl.replace(/^ws:/, 'http:').replace(/\/devtools\/browser\/.*/, '/json/list'));
    const pages = await targetsRes.json();
    const pageWsUrl = pages.find((p) => p.type === 'page')?.webSocketDebuggerUrl;
    assert.ok(pageWsUrl, 'Expected a CDP page WebSocket URL');

    const cdp = new CDPClient(pageWsUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('DOM.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // Track console & runtime errors
    cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        if (scenario.storageErrorExpected && /500|storage|admin-api/i.test(text)) {
          return;
        }
        consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (params) => {
      pageExceptions.push(params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Unknown exception');
    });

    // Seed mock Supabase session + dark theme before app boot
    const mockSession = {
      access_token: 'mock-access-token',
      refresh_token: 'mock-refresh-token',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      token_type: 'bearer',
      user: MOCK_USER,
    };

    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        try {
          localStorage.setItem('slate-color-scheme', 'dark');
          localStorage.setItem(${JSON.stringify(`sb-${projectRef}-auth-token`)}, ${JSON.stringify(JSON.stringify(mockSession))});
          localStorage.setItem('slate-active-project', ${JSON.stringify(MOCK_PROJECTS[0].id)});
        } catch (e) {}
      `,
    });

    // Intercept all Supabase requests locally (match both http/https and any Supabase host)
    await cdp.send('Fetch.enable', {
      patterns: [
        { urlPattern: '*/auth/v1/*', requestStage: 'Request' },
        { urlPattern: '*/rest/v1/*', requestStage: 'Request' },
        { urlPattern: '*/functions/v1/*', requestStage: 'Request' },
        { urlPattern: '*/storage/v1/*', requestStage: 'Request' },
      ],
    });

    cdp.on('Fetch.requestPaused', async (reqEvent) => {
      const { requestId, request } = reqEvent;
      const url = new URL(request.url);
      const pathname = url.pathname;
      const method = request.method.toUpperCase();

      const reqAllowHeaders =
        request.headers?.['Access-Control-Request-Headers'] ||
        request.headers?.['access-control-request-headers'] ||
        'authorization, x-client-info, apikey, content-type, accept, prefer, x-supabase-api-version';

      const fulfillJson = async (payload, status = 200) => {
        const body = JSON.stringify(payload);
        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: status,
          responseHeaders: [
            { name: 'Content-Type', value: 'application/json' },
            { name: 'Access-Control-Allow-Origin', value: '*' },
            { name: 'Access-Control-Allow-Headers', value: '*' },
            { name: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, PATCH, DELETE, OPTIONS' },
          ],
          body: Buffer.from(body).toString('base64'),
        });
      };

      if (method === 'OPTIONS') {
        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: 204,
          responseHeaders: [
            { name: 'Access-Control-Allow-Origin', value: '*' },
            { name: 'Access-Control-Allow-Headers', value: reqAllowHeaders },
            { name: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, PATCH, DELETE, OPTIONS' },
          ],
          body: '',
        });
        return;
      }

      // Auth endpoints
      if (pathname.startsWith('/auth/v1/user')) {
        await fulfillJson(MOCK_USER);
        return;
      }
      if (pathname.startsWith('/auth/v1/token')) {
        await fulfillJson(mockSession);
        return;
      }

      // Edge functions: admin-api
      if (pathname === '/functions/v1/admin-api') {
        let parsedBody = {};
        try {
          parsedBody = request.postData ? JSON.parse(request.postData) : {};
        } catch {
          parsedBody = {};
        }
        const action = parsedBody.action || 'overview';
        adminActionCalls.push(action);

        if (action === 'emails' && scenario.delayEmailsMs > 0) {
          await sleep(scenario.delayEmailsMs);
        }
        if (action === 'storage' && scenario.failStorageCount > 0) {
          scenario.failStorageCount -= 1;
          await fulfillJson({ error: 'Simulated storage scan timeout (500)' }, 500);
          return;
        }
        if (adminFixtures[action]) {
          await fulfillJson(adminFixtures[action]);
          return;
        }
        await fulfillJson({ error: `Unknown action: ${action}` }, 400);
        return;
      }

      // Storage uploads & signed URLs
      if (pathname.startsWith('/storage/v1/object/')) {
        if (method === 'POST' || method === 'PUT') {
          uploadedStoragePaths.push(pathname);
          await fulfillJson({ Key: pathname.replace('/storage/v1/object/', ''), Id: 'mock-obj-id' });
          return;
        }
        await fulfillJson({ ok: true });
        return;
      }

      // REST tables
      if (pathname === '/rest/v1/user_roles') {
        const wantsSingle = String(request.headers?.Accept || request.headers?.accept || '').includes('vnd.pgrst.object');
        await fulfillJson(wantsSingle ? { role: 'super_admin' } : [{ role: 'super_admin' }]);
        return;
      }
      if (pathname === '/rest/v1/projects') {
        await fulfillJson(MOCK_PROJECTS);
        return;
      }
      if (pathname === '/rest/v1/collaborators') {
        await fulfillJson(MOCK_COLLABORATORS);
        return;
      }
      if (pathname === '/rest/v1/tasks') {
        await fulfillJson(MOCK_TASKS);
        return;
      }
      if (pathname === '/rest/v1/task_comments') {
        await fulfillJson(MOCK_COMMENTS);
        return;
      }
      if (pathname === '/rest/v1/task_subtasks') {
        await fulfillJson([]);
        return;
      }
      if (pathname === '/rest/v1/notifications') {
        await fulfillJson([]);
        return;
      }
      if (pathname === '/rest/v1/task_templates') {
        await fulfillJson([]);
        return;
      }
      if (pathname === '/rest/v1/user_profiles') {
        if (method === 'POST' || method === 'PATCH') {
          await fulfillJson([{ user_id: MOCK_USER.id, email: MOCK_USER.email, avatar_url: 'https://mock.local/avatar.webp' }]);
          return;
        }
        await fulfillJson([]);
        return;
      }
      if (pathname === '/rest/v1/user_preferences' || pathname === '/rest/v1/user_notification_prefs') {
        const wantsSingle = String(request.headers?.Accept || request.headers?.accept || '').includes('vnd.pgrst.object');
        const row = {
          user_id: MOCK_USER.id,
          email_notifications: true,
          email_enabled: true,
          timezone: 'Asia/Dhaka',
        };
        await fulfillJson(wantsSingle ? row : [row]);
        return;
      }

      // Default fallback for any other Supabase REST/RPC call
      await fulfillJson([]);
    });

    // Navigate to app
    console.log('1. Loading Slate main app on local vite preview...');
    await cdp.send('Page.navigate', { url: BASE_URL });
    await waitForSelector(cdp, '.board-toolbar');
    await waitForSelector(cdp, '.task-card');

    // Capture main Slate visual tokens (dark theme) for R4 visual parity audit
    const mainVisualTokensDark = await cdp.eval(`(() => {
      const body = getComputedStyle(document.body);
      const header = getComputedStyle(document.querySelector('.app-header'));
      const sidebar = getComputedStyle(document.querySelector('.sidebar'));
      const toolbar = getComputedStyle(document.querySelector('.board-toolbar'));
      return {
        bodyBg: body.backgroundColor,
        fontFamily: body.fontFamily,
        headerHeight: document.querySelector('.app-header')?.getBoundingClientRect().height || 0,
        headerBg: header.backgroundColor,
        sidebarWidth: document.querySelector('.sidebar')?.getBoundingClientRect().width || 0,
        sidebarBg: sidebar.backgroundColor,
        cardBg: toolbar.backgroundColor,
        cardBorderRadius: toolbar.borderRadius,
      };
    })()`);

    // ---------- R2: Board Toolbar Grouping (Desktop 1440x900) ----------
    console.log('2. Verifying R2: Board Toolbar grouping (1440x900 & 390x844)...');
    const desktopToolbar = await cdp.eval(`(() => {
      const toolbar = document.querySelector('.board-toolbar');
      const search = toolbar.querySelector('.toolbar-search');
      const priorityGroup = toolbar.querySelector('.toolbar-priority-group');
      const controlsGroup = toolbar.querySelector('.toolbar-controls-group');
      const assigneeCtrl = toolbar.querySelector('[aria-label="Filter by assignee"]');
      const sortCtrl = toolbar.querySelector('#slate-sort-select, [aria-label="Sort"], [aria-labelledby]');
      const right = toolbar.querySelector('.toolbar-right');
      const autoReset = right?.querySelector('.toolbar-auto-reset');
      const resetBtn = right?.querySelector('.toolbar-reset-btn');
      const chips = [...(priorityGroup?.querySelectorAll('.priority-chip') || [])].map(el => el.textContent.trim());
      return {
        hasControlsGroup: Boolean(controlsGroup),
        controlsHasAssignee: Boolean(controlsGroup && assigneeCtrl && controlsGroup.contains(assigneeCtrl)),
        controlsHasSort: Boolean(controlsGroup && (controlsGroup.textContent.includes('Sort') || sortCtrl)),
        priorityNotInControls: Boolean(controlsGroup && priorityGroup && !controlsGroup.contains(priorityGroup)),
        chips,
        searchRect: search?.getBoundingClientRect().toJSON(),
        priorityRect: priorityGroup?.getBoundingClientRect().toJSON(),
        controlsRect: controlsGroup?.getBoundingClientRect().toJSON(),
        rightRect: right?.getBoundingClientRect().toJSON(),
        autoResetRect: autoReset?.getBoundingClientRect().toJSON(),
        resetRect: resetBtn?.getBoundingClientRect().toJSON(),
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    })()`);

    assert.equal(desktopToolbar.horizontalOverflow, false, 'Desktop should have zero horizontal overflow');
    assert.deepEqual(desktopToolbar.chips, ['All', 'High', 'Medium', 'Low'], 'Priority group chips must be All, High, Medium, Low');
    assert.ok(desktopToolbar.hasControlsGroup, 'Toolbar must render separate .toolbar-controls-group');
    assert.ok(desktopToolbar.controlsHasAssignee, 'Assignee control must be inside .toolbar-controls-group');
    assert.ok(desktopToolbar.controlsHasSort, 'Sort control must be inside .toolbar-controls-group');
    assert.ok(desktopToolbar.priorityNotInControls, 'Priority group must be separate from .toolbar-controls-group');
    assert.ok(desktopToolbar.searchRect.right < desktopToolbar.priorityRect.left, 'Search must be to the left of Priority group');
    assert.ok(desktopToolbar.priorityRect.right < desktopToolbar.controlsRect.left, 'Priority group must be to the left of Everyone+Sort group');
    assert.ok(desktopToolbar.controlsRect.right <= desktopToolbar.rightRect.left + 2, 'Controls group must precede .toolbar-right');
    assert.ok(desktopToolbar.autoResetRect.left < desktopToolbar.resetRect.left, 'Auto-reset must remain before Reset inside .toolbar-right');

    // Mobile viewport check (390x844)
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(150);
    const mobileToolbar = await cdp.eval(`(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      controlsGroup: document.querySelector('.toolbar-controls-group')?.getBoundingClientRect().toJSON(),
      priorityGroup: document.querySelector('.toolbar-priority-group')?.getBoundingClientRect().toJSON(),
    }))()`);
    assert.ok(mobileToolbar.scrollWidth <= mobileToolbar.innerWidth, `Mobile toolbar overflowed: ${mobileToolbar.scrollWidth} > ${mobileToolbar.innerWidth}`);
    assert.ok(mobileToolbar.controlsGroup && mobileToolbar.controlsGroup.width > 0, 'Controls group visible on mobile');

    // Restore desktop viewport
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sleep(150);

    // Regression: Clicking ul.custom-select-menu padding keeps focus and blocks global shortcuts
    console.log('2b. Verifying CustomSelect menu padding click preserves focus & blocks n/Escape leaks...');
    const menuRect = await cdp.eval(`(() => {
      const trigger = document.getElementById('slate-sort-select');
      trigger.focus();
      trigger.click();
      return new Promise((resolve) => {
        setTimeout(() => {
          const menu = document.querySelector('.board-toolbar ul.custom-select-menu');
          resolve(menu ? menu.getBoundingClientRect().toJSON() : null);
        }, 60);
      });
    })()`);
    assert.ok(menuRect && menuRect.width > 0, 'BoardToolbar Sort CustomSelect menu must open');
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: Math.round(menuRect.left + 2),
      y: Math.round(menuRect.top + 2),
      button: 'left',
      clickCount: 1,
    });
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: Math.round(menuRect.left + 2),
      y: Math.round(menuRect.top + 2),
      button: 'left',
      clickCount: 1,
    });
    await sleep(50);

    const afterPaddingClick = await cdp.eval(`({
      activeId: document.activeElement?.id || '',
      menuStillOpen: Boolean(document.querySelector('.board-toolbar ul.custom-select-menu')),
    })`);
    assert.equal(afterPaddingClick.activeId, 'slate-sort-select', 'Clicking ul.custom-select-menu padding must NOT drop trigger focus');
    assert.ok(afterPaddingClick.menuStillOpen, 'Clicking ul.custom-select-menu padding must keep menu open');

    await dispatchKey(cdp, 'n');
    await dispatchKey(cdp, '/');
    await sleep(50);
    const afterShortcutWhileOpen = await cdp.eval(`({
      taskModalOpened: Boolean(document.querySelector('dialog.task-modal[open]')),
      activeId: document.activeElement?.id || '',
    })`);
    assert.equal(afterShortcutWhileOpen.taskModalOpened, false, 'Pressing n while CustomSelect is open must NOT open New Task modal');
    assert.equal(afterShortcutWhileOpen.activeId, 'slate-sort-select', 'Pressing / while CustomSelect is open must NOT steal focus to search');

    await dispatchKey(cdp, 'Escape');
    await sleep(50);
    const afterEscape = await cdp.eval(`({
      menuOpen: Boolean(document.querySelector('.board-toolbar ul.custom-select-menu')),
      activeId: document.activeElement?.id || '',
    })`);
    assert.equal(afterEscape.menuOpen, false, 'Escape must close CustomSelect menu');
    assert.equal(afterEscape.activeId, 'slate-sort-select', 'Escape must restore/keep focus on CustomSelect trigger');

    // ---------- R1: TaskModal CustomSelects & Comment Scrolling ----------
    console.log('3. Verifying R1: TaskModal CustomSelects & Comment Scrolling...');
    await cdp.eval(`document.querySelector('.task-card')?.click()`);
    await waitForSelector(cdp, 'dialog.task-modal[open]');

    const nativeSelectCount = await cdp.eval(`document.querySelectorAll('dialog.task-modal select').length`);
    assert.equal(nativeSelectCount, 0, 'TaskModal must have zero native <select> elements');

    // Verify Overview CustomSelects (Status & Priority) including keyboard navigation + value change
    const overviewSelectResult = await cdp.eval(`(async () => {
      const modal = document.querySelector('dialog.task-modal[open]:not(.cropper-modal)');
      const triggers = [...modal.querySelectorAll('[role="combobox"]')];
      const results = [];
      for (const trigger of triggers) {
        trigger.click();
        await new Promise(r => setTimeout(r, 60));
        const listbox = modal.querySelector('[role="listbox"]');
        const rect = listbox?.getBoundingClientRect();
        const bg = listbox ? getComputedStyle(listbox).backgroundColor : '';
        results.push({
          opened: Boolean(listbox),
          insideModal: Boolean(listbox && modal.contains(listbox)),
          inViewport: Boolean(rect && rect.left >= 0 && rect.right <= window.innerWidth && rect.bottom <= window.innerHeight && rect.height > 20),
          bg,
          optionCount: listbox ? listbox.querySelectorAll('[role="option"]').length : 0,
        });
        // Close via Escape on trigger
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise(r => setTimeout(r, 40));
      }
      // Also test selecting an option on Status CustomSelect via ArrowDown + Enter
      const statusTrigger = triggers[0];
      const initialLabel = statusTrigger.textContent.trim();
      statusTrigger.focus();
      statusTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      await new Promise(r => setTimeout(r, 40));
      statusTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      await new Promise(r => setTimeout(r, 40));
      statusTrigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await new Promise(r => setTimeout(r, 40));
      const nextLabel = statusTrigger.textContent.trim();
      const closedAfterEnter = !modal.querySelector('[role="listbox"]');
      return { count: triggers.length, results, initialLabel, nextLabel, closedAfterEnter };
    })()`);
    assert.ok(overviewSelectResult.count >= 2, 'Overview tab should have Status & Priority CustomSelects');
    assert.notEqual(overviewSelectResult.nextLabel, overviewSelectResult.initialLabel, 'Keyboard ArrowDown + Enter must update CustomSelect value');
    assert.ok(overviewSelectResult.closedAfterEnter, 'CustomSelect must close on Enter commit');
    for (const r of overviewSelectResult.results) {
      assert.ok(r.opened && r.insideModal, 'CustomSelect listbox must render inside TaskModal top layer');
      assert.ok(r.inViewport, 'CustomSelect listbox must fit cleanly inside viewport');
      assert.ok(r.optionCount >= 3, 'CustomSelect listbox must render options');
      assert.notEqual(r.bg, 'rgb(255, 255, 255)', 'Dark theme CustomSelect listbox must not render white OS background');
    }

    // Switch to People & Plan tab and verify Project, Assign To, Recurrence CustomSelects
    await cdp.eval(`(() => {
      const tabs = [...document.querySelectorAll('dialog.task-modal[open]:not(.cropper-modal) [role="tab"]')];
      tabs.find(t => t.textContent.includes('People'))?.click();
    })()`);
    await sleep(80);
    const planSelectResult = await cdp.eval(`(async () => {
      const modal = document.querySelector('dialog.task-modal[open]:not(.cropper-modal)');
      const triggers = [...modal.querySelectorAll('[role="combobox"]')];
      const results = [];
      for (const trigger of triggers) {
        trigger.click();
        await new Promise(r => setTimeout(r, 60));
        const listbox = modal.querySelector('[role="listbox"]');
        const rect = listbox?.getBoundingClientRect();
        results.push({
          opened: Boolean(listbox),
          inViewport: Boolean(rect && rect.width > 100 && rect.height > 20 && rect.bottom <= window.innerHeight),
          optionCount: listbox ? listbox.querySelectorAll('[role="option"]').length : 0,
        });
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise(r => setTimeout(r, 40));
      }
      return { count: triggers.length, results };
    })()`);
    assert.ok(planSelectResult.count >= 3, 'People & Plan tab should have Project, Assign To, Recurrence CustomSelects');
    for (const r of planSelectResult.results) {
      assert.ok(r.opened && r.inViewport && r.optionCount >= 2, 'People & Plan CustomSelects must open cleanly inside viewport');
    }

    // Switch to Comments tab and verify comment scrolling
    await cdp.eval(`(() => {
      const tabs = [...document.querySelectorAll('dialog.task-modal[open]:not(.cropper-modal) [role="tab"]')];
      tabs.find(t => t.textContent.includes('Comments'))?.click();
    })()`);
    await waitForSelector(cdp, '.v2-comments-list');
    await sleep(100);

    const commentScroll = await cdp.eval(`(() => {
      const list = document.querySelector('.v2-comments-list');
      const style = getComputedStyle(list);
      const before = list.scrollTop;
      list.scrollTop = list.scrollHeight;
      const after = list.scrollTop;
      const lastItem = list.lastElementChild?.getBoundingClientRect();
      const listRect = list.getBoundingClientRect();
      return {
        overflowY: style.overflowY,
        scrollHeight: list.scrollHeight,
        clientHeight: list.clientHeight,
        before,
        after,
        lastVisible: Boolean(lastItem && lastItem.bottom <= listRect.bottom + 2),
      };
    })()`);
    assert.ok(['auto', 'scroll'].includes(commentScroll.overflowY), `Comments list overflowY must be auto/scroll (got ${commentScroll.overflowY})`);
    assert.ok(commentScroll.scrollHeight > commentScroll.clientHeight, 'Comments list must overflow with 26 comments');
    assert.ok(commentScroll.after > commentScroll.before, 'Comments list must be scrollable to bottom');
    assert.ok(commentScroll.lastVisible, 'Last comment must scroll cleanly into view');

    // ---------- R3: Task Image Cropper & Avatar Cropper ----------
    console.log('4. Verifying R3: Interactive Photo Cropper (Task Image & Avatar)...');
    // Switch to Media & Links tab
    await cdp.eval(`(() => {
      const tabs = [...document.querySelectorAll('dialog.task-modal[open]:not(.cropper-modal) [role="tab"]')];
      tabs.find(t => t.textContent.includes('Media'))?.click();
    })()`);
    await waitForSelector(cdp, '.v2-image-dropzone input[type="file"]');

    // Dispatch a synthetic PNG file to the task image input
    await cdp.eval(`(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(0, 0, 240, 160);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(40, 30, 160, 100);
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      const file = new File([blob], 'sample-task.png', { type: 'image/png' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const input = document.querySelector('.v2-image-dropzone input[type="file"]');
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);

    await waitForSelector(cdp, 'dialog.cropper-modal[open]');
    const taskCropperCheck = await cdp.eval(`(() => {
      const cropModal = document.querySelector('dialog.cropper-modal[open]');
      const taskModal = document.querySelector('dialog.task-modal[open]:not(.cropper-modal)');
      return {
        cropperOpen: Boolean(cropModal),
        isSibling: Boolean(cropModal && taskModal && !taskModal.contains(cropModal)),
        hasButtons: Boolean(cropModal?.querySelectorAll('button').length >= 3),
        text: cropModal?.textContent || '',
      };
    })()`);
    assert.ok(taskCropperCheck.cropperOpen, 'Task image upload must open ImageCropperModal');
    assert.ok(taskCropperCheck.isSibling, 'ImageCropperModal must render as a sibling outside TaskModal');

    // Click confirm/apply button inside ImageCropperModal
    const uploadCountBefore = uploadedStoragePaths.length;
    await cdp.eval(`(() => {
      const cropModal = document.querySelector('dialog.cropper-modal[open]');
      const btns = [...cropModal.querySelectorAll('button')];
      const applyBtn = btns.find(b => /apply|crop|save|confirm/i.test(b.textContent) && !b.disabled);
      applyBtn?.click();
    })()`);
    await waitForCondition(
      cdp,
      `!document.querySelector('dialog.cropper-modal[open]')`,
      'Task ImageCropperModal should close after apply',
    );
    await waitForCondition(
      cdp,
      `document.querySelectorAll('.v2-image-thumb').length >= 1`,
      'Cropped task image thumbnail should appear after confirm',
    );
    assert.ok(uploadedStoragePaths.length > uploadCountBefore, 'Confirmed task image crop must trigger storage upload');

    // Close TaskModal
    await cdp.eval(`document.querySelector('dialog.task-modal[open]')?.close()`);
    await sleep(80);

    // Regression: New Task (!editingTaskId) with 2 cropped pendingImages keeps BOTH previews loaded
    console.log('4b. Verifying R3 regression: 2 cropped pendingImages on new task stay loaded...');
    await cdp.eval(`(() => {
      const btn = [...document.querySelectorAll('.app-header button')].find(b => b.textContent.includes('New Task'));
      btn?.click();
    })()`);
    await waitForSelector(cdp, 'dialog.task-modal[open]:not(.cropper-modal)');
    await cdp.eval(`(() => {
      const tabs = [...document.querySelectorAll('dialog.task-modal[open]:not(.cropper-modal) [role="tab"]')];
      tabs.find(t => t.textContent.includes('Media'))?.click();
    })()`);
    await waitForSelector(cdp, '.v2-image-dropzone input[type="file"]');

    await cdp.eval(`(async () => {
      const makeFile = async (name, color) => {
        const canvas = document.createElement('canvas');
        canvas.width = 180;
        canvas.height = 120;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 180, 120);
        const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
        return new File([blob], name, { type: 'image/png' });
      };
      const dt = new DataTransfer();
      dt.items.add(await makeFile('pending-1.png', '#2563eb'));
      dt.items.add(await makeFile('pending-2.png', '#16a34a'));
      const input = document.querySelector('.v2-image-dropzone input[type="file"]');
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);

    // Apply crop for Image 1 of 2
    await waitForSelector(cdp, 'dialog.cropper-modal[open]');
    await cdp.eval(`(() => {
      const cropModal = document.querySelector('dialog.cropper-modal[open]');
      const applyBtn = [...cropModal.querySelectorAll('button')].find(b => /apply|crop|save|confirm/i.test(b.textContent) && !b.disabled);
      applyBtn?.click();
    })()`);

    // Wait for Image 2 of 2 and apply crop
    await waitForCondition(
      cdp,
      `document.querySelector('dialog.cropper-modal[open]')?.textContent?.includes('Image 2 of 2')`,
      'Second pending image cropper should open (Image 2 of 2)',
    );
    await cdp.eval(`(() => {
      const cropModal = document.querySelector('dialog.cropper-modal[open]');
      const applyBtn = [...cropModal.querySelectorAll('button')].find(b => /apply|crop|save|confirm/i.test(b.textContent) && !b.disabled);
      applyBtn?.click();
    })()`);
    await waitForCondition(
      cdp,
      `!document.querySelector('dialog.cropper-modal[open]')`,
      'Cropper should close after 2nd pending image',
    );
    await waitForCondition(
      cdp,
      `(() => {
        const imgs = [...document.querySelectorAll('dialog.task-modal[open]:not(.cropper-modal) .v2-image-thumb img')];
        return imgs.length === 2 && imgs.every(img => img.complete && img.naturalWidth > 0);
      })()`,
      'Both pendingImages preview <img> elements must stay loaded (complete && naturalWidth > 0)',
    );

    await cdp.eval(`document.querySelector('dialog.task-modal[open]:not(.cropper-modal)')?.close()`);
    await sleep(80);

    // Avatar cropper flow in Header + global shortcut isolation regression (n, /, Ctrl/Cmd+K)
    await cdp.eval(`document.querySelector('.header-avatar-btn')?.click()`);
    await waitForSelector(cdp, '.header-account-menu');
    await cdp.eval(`(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 200;
      canvas.height = 140;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#4f46e5';
      ctx.fillRect(0, 0, 200, 140);
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      const file = new File([blob], 'avatar-photo.png', { type: 'image/png' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const input = document.querySelector('.header-account-wrap input[type="file"]');
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);

    await waitForSelector(cdp, 'dialog.cropper-modal[open]');
    const avatarApertureOk = await cdp.eval(`Boolean(document.querySelector('dialog.cropper-modal .cropper-avatar-aperture'))`);
    assert.ok(avatarApertureOk, 'Avatar cropper must render 1:1 circular aperture mask');

    // Regression: n, /, Ctrl+K, Cmd+K while Avatar ImageCropperModal is open must NOT trigger underlying shortcuts
    await dispatchKey(cdp, 'n');
    await dispatchKey(cdp, '/');
    await dispatchKey(cdp, 'k', { ctrl: true });
    await dispatchKey(cdp, 'k', { meta: true });
    await sleep(80);
    const shortcutIsolation = await cdp.eval(`({
      cropperStillOpen: Boolean(document.querySelector('dialog.cropper-modal[open]')),
      taskModalOpened: Boolean(document.querySelector('dialog.task-modal[open]:not(.cropper-modal)')),
      cmdkOpened: Boolean(document.querySelector('dialog.v2-cmdk-dialog[open]')),
      searchFocused: document.activeElement?.id === 'slate-search-input',
    })`);
    assert.ok(shortcutIsolation.cropperStillOpen, 'Avatar ImageCropperModal must remain open after n / Ctrl+K');
    assert.equal(shortcutIsolation.taskModalOpened, false, 'Pressing n inside Avatar ImageCropperModal must NOT open New Task modal behind it');
    assert.equal(shortcutIsolation.cmdkOpened, false, 'Pressing Ctrl/Cmd+K inside Avatar ImageCropperModal must NOT open CommandPalette behind it');
    assert.equal(shortcutIsolation.searchFocused, false, 'Pressing / inside Avatar ImageCropperModal must NOT focus search behind it');
    const avatarUploadBefore = uploadedStoragePaths.length;
    await cdp.eval(`(() => {
      const cropModal = document.querySelector('dialog.cropper-modal[open]');
      const btns = [...cropModal.querySelectorAll('button')];
      const applyBtn = btns.find(b => /apply|crop|save|confirm/i.test(b.textContent) && !b.disabled);
      applyBtn?.click();
    })()`);
    await waitForCondition(
      cdp,
      `!document.querySelector('dialog.cropper-modal[open]')`,
      'Avatar ImageCropperModal should close after apply',
    );
    await sleep(250);
    assert.ok(
      uploadedStoragePaths.some((p) => p.includes('/avatars/')) && uploadedStoragePaths.length > avatarUploadBefore,
      'Confirmed avatar crop must upload cropped file to avatars bucket',
    );

    // ---------- R4 & R5: Admin Panel Non-Blocking Cached Loading, Design Sync & Bucket Storage ----------
    console.log('5. Verifying R4 & R5: Admin Panel Non-Blocking Loading, Caching, Design Sync & Bucket Storage...');
    scenario.delayEmailsMs = 900;
    scenario.failStorageCount = 1;
    scenario.storageErrorExpected = true;
    adminActionCalls.length = 0;

    // Open Admin Console via account menu
    await cdp.eval(`document.querySelector('.header-avatar-btn')?.click()`);
    await waitForSelector(cdp, '.header-account-menu');
    await cdp.eval(`(() => {
      const items = [...document.querySelectorAll('.header-account-menu-item')];
      items.find(el => el.textContent.includes('Admin Console'))?.click();
    })()`);

    // Immediately verify non-blocking render while `emails` is delayed 900ms and `storage` failed 500
    await waitForSelector(cdp, '.admin-layout');
    await waitForCondition(
      cdp,
      `document.querySelector('.admin-kpi-grid') && document.body.textContent.includes('Total Users')`,
      'Admin KPI grid should render without blocking parent loader',
      4000,
    );

    const earlyAdminState = await cdp.eval(`(() => ({
      hasBlockingLoader: Boolean(document.querySelector('.admin-loading')),
      hasLogoSvg: Boolean(document.querySelector('.admin-sidebar .brand-logo-svg')),
      sidebarWidth: document.querySelector('.admin-sidebar')?.getBoundingClientRect().width || 0,
      sidebarBg: getComputedStyle(document.querySelector('.admin-sidebar')).backgroundColor,
      topbarHeight: document.querySelector('.admin-topbar')?.getBoundingClientRect().height || 0,
      topbarBg: getComputedStyle(document.querySelector('.admin-topbar')).backgroundColor,
      layoutBg: getComputedStyle(document.querySelector('.admin-layout')).backgroundColor,
      fontFamily: getComputedStyle(document.body).fontFamily,
      cardBg: getComputedStyle(document.querySelector('.admin-kpi-card')).backgroundColor,
      cardRadius: getComputedStyle(document.querySelector('.admin-kpi-card')).borderRadius,
      kpiTabularNums: (() => {
        const val = document.querySelector('.admin-kpi-value');
        return val ? getComputedStyle(val).fontVariantNumeric : '';
      })(),
      bodyText: document.body.innerText,
    }))()`);

    assert.equal(earlyAdminState.hasBlockingLoader, false, 'AdminDashboard must NOT render a blocking .admin-loading gate');
    assert.ok(earlyAdminState.hasLogoSvg, 'Admin sidebar must use Slate 3-tile SVG logo (.brand-logo-svg)');
    assert.ok(Math.abs(earlyAdminState.sidebarWidth - mainVisualTokensDark.sidebarWidth) <= 2, `Admin sidebar width (${earlyAdminState.sidebarWidth}) should match main sidebar (${mainVisualTokensDark.sidebarWidth})`);
    assert.ok(Math.abs(earlyAdminState.topbarHeight - mainVisualTokensDark.headerHeight) <= 2, `Admin topbar height (${earlyAdminState.topbarHeight}) should match main header (${mainVisualTokensDark.headerHeight})`);
    assert.equal(earlyAdminState.fontFamily, mainVisualTokensDark.fontFamily, 'Admin font-family must match main Slate app');
    assert.equal(earlyAdminState.layoutBg, mainVisualTokensDark.bodyBg, 'Admin canvas background must match main Slate --bg token');
    assert.equal(earlyAdminState.sidebarBg, mainVisualTokensDark.sidebarBg, 'Admin sidebar surface must match main Slate --surface-sidebar');
    assert.equal(earlyAdminState.cardBg, mainVisualTokensDark.cardBg, 'Admin card surface must match main Slate --surface-card');
    assert.equal(earlyAdminState.cardRadius, mainVisualTokensDark.cardBorderRadius, 'Admin card radius must match main Slate --radius-md');
    assert.ok(earlyAdminState.kpiTabularNums.includes('tabular-nums'), 'Admin KPI values must use tabular-nums');

    // Wait for delayed emails to resolve and verify storage error isolated to storage card/section with Retry
    await sleep(1100);
    scenario.storageErrorExpected = false;

    const afterDelayState = await cdp.eval(`(() => {
      const kpiText = document.querySelector('.admin-kpi-grid')?.textContent || '';
      const hasEmailQuota = kpiText.includes('18 / 300') || kpiText.includes('282 remaining');
      const hasRetry = Boolean([...document.querySelectorAll('button')].find(b => /retry/i.test(b.textContent)));
      return { hasEmailQuota, hasRetry, kpiText };
    })()`);
    assert.ok(afterDelayState.hasEmailQuota, 'Delayed emails slice should populate Brevo Quota KPI once resolved');
    assert.ok(afterDelayState.hasRetry, 'Failed storage slice should show per-section Retry button without blocking other sections');

    // Click Retry for storage
    await cdp.eval(`(() => {
      const retryBtn = [...document.querySelectorAll('button')].find(b => /retry/i.test(b.textContent));
      retryBtn?.click();
    })()`);
    await waitForCondition(
      cdp,
      `(document.querySelector('.admin-kpi-grid')?.textContent || '').includes('15')`,
      'Bucket Storage KPI should render 15 MB after Retry',
      5000,
    );

    // Navigate to Bucket Storage tab (R5)
    await cdp.eval(`(() => {
      const navBtns = [...document.querySelectorAll('.admin-nav-item')];
      navBtns.find(b => b.textContent.includes('Bucket Storage'))?.click();
    })()`);
    await waitForCondition(
      cdp,
      `document.body.textContent.includes('Supabase Free-Tier Storage Quota') && document.body.textContent.includes('task-attachments')`,
      'Bucket Storage view should render quota summary and per-bucket table',
    );

    const storageViewCheck = await cdp.eval(`(() => {
      const text = document.body.textContent;
      const progressBar = document.querySelector('[role="progressbar"]');
      return {
        hasLimit1024: text.includes('1,024 MB') || text.includes('1024 MB'),
        has1GB: text.includes('1 GB'),
        hasTaskAttachments: text.includes('task-attachments'),
        hasAvatars: text.includes('avatars'),
        hasProgressBar: Boolean(progressBar),
        ariaNow: progressBar?.getAttribute('aria-valuenow'),
      };
    })()`);
    assert.ok(storageViewCheck.hasLimit1024 && storageViewCheck.has1GB, 'Storage view must show 1 GB (1,024 MB) free-tier limit');
    assert.ok(storageViewCheck.hasTaskAttachments && storageViewCheck.hasAvatars, 'Storage view must list task-attachments and avatars buckets');
    assert.ok(storageViewCheck.hasProgressBar, 'Storage view must render capacity progressbar');

    // Test Light theme parity in Admin Panel vs Main App
    await cdp.eval(`(() => {
      const themeBtn = [...document.querySelectorAll('.admin-sidebar-footer button')].find(b => /light/i.test(b.textContent));
      themeBtn?.click();
    })()`);
    await sleep(100);
    const adminLightTokens = await cdp.eval(`(() => ({
      scheme: document.querySelector('meta[name="color-scheme"]')?.getAttribute('content'),
      layoutBg: getComputedStyle(document.querySelector('.admin-layout')).backgroundColor,
      sidebarBg: getComputedStyle(document.querySelector('.admin-sidebar')).backgroundColor,
    }))()`);
    assert.equal(adminLightTokens.scheme, 'light', 'Admin light theme toggle should sync color-scheme meta');
    assert.notEqual(adminLightTokens.layoutBg, earlyAdminState.layoutBg, 'Light theme layout background must differ from dark theme');

    // Verify repeat / -> /admin navigation serves cached data without extra network reloads
    const callsBeforeNav = adminActionCalls.length;
    await cdp.eval(`(() => {
      const backBtn = [...document.querySelectorAll('.admin-sidebar-footer button')].find(b => b.textContent.includes('Back to Slate Board'));
      backBtn?.click();
    })()`);
    await waitForSelector(cdp, '.board-toolbar');

    const mainLightTokens = await cdp.eval(`(() => ({
      bodyBg: getComputedStyle(document.body).backgroundColor,
      sidebarBg: getComputedStyle(document.querySelector('.sidebar')).backgroundColor,
    }))()`);
    assert.equal(adminLightTokens.layoutBg, mainLightTokens.bodyBg, 'Light theme Admin canvas must match Main Slate --bg token');
    assert.equal(adminLightTokens.sidebarBg, mainLightTokens.sidebarBg, 'Light theme Admin sidebar must match Main Slate --surface-sidebar');

    await cdp.eval(`document.querySelector('.header-avatar-btn')?.click()`);
    await waitForSelector(cdp, '.header-account-menu');
    await cdp.eval(`(() => {
      const items = [...document.querySelectorAll('.header-account-menu-item')];
      items.find(el => el.textContent.includes('Admin Console'))?.click();
    })()`);
    await waitForSelector(cdp, '.admin-layout');
    await sleep(200);
    assert.equal(
      adminActionCalls.length,
      callsBeforeNav,
      `Repeat visit to /admin within 60s TTL should hydrate synchronously from cache without network calls (before=${callsBeforeNav}, after=${adminActionCalls.length})`,
    );

    // Final console/page error check
    assert.deepEqual(pageExceptions, [], `Uncaught page exceptions detected: ${pageExceptions.join('; ')}`);
    assert.deepEqual(consoleErrors, [], `Console errors detected: ${consoleErrors.join('; ')}`);

    console.log('ALL R1–R5 HEADLESS CHROME ACCEPTANCE CHECKS PASSED!');
    cdp.close();
  } finally {
    try { browserCdp.close(); } catch {}
    const killAndWait = (proc, group = false) => new Promise((resolve) => {
      if (!proc || proc.exitCode !== null) return resolve();
      const killTarget = (sig) => {
        try {
          if (group && proc.pid) process.kill(-proc.pid, sig);
          else proc.kill(sig);
        } catch {}
      };
      const t = setTimeout(() => {
        killTarget('SIGKILL');
        resolve();
      }, 2000);
      proc.once('exit', () => { clearTimeout(t); resolve(); });
      killTarget('SIGTERM');
    });
    await Promise.all([killAndWait(chrome.proc, false), killAndWait(previewProc, true)]);
    try {
      fs.rmSync(chrome.userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Best-effort cleanup
    }
  }
}

runAcceptance().catch((err) => {
  console.error('UI Acceptance failed:', err);
  process.exitCode = 1;
});
