import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const APP_URL = (Deno.env.get("SLATE_APP_URL") || "https://slate-pi-five.vercel.app").replace(/\/+$/, "");
const ALLOWED_ORIGINS = new Set([
  APP_URL,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);
const PAGE_SIZE = 1000;
const BYTES_PER_MB = 1_048_576;
const FREE_TIER_LIMIT_MB = 1024;
const FREE_TIER_LIMIT_BYTES = 1_073_741_824;
const STORAGE_MAX_CONCURRENCY = 4;
const STORAGE_MAX_OBJECTS = 20_000;
const STORAGE_MAX_FOLDERS = 5_000;

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get("origin") || "").replace(/\/+$/, "");
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : APP_URL;
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

const VALID_ROLES = new Set(["super_admin", "admin", "viewer", "user"]);
const READ_ONLY_ACTIONS = new Set([
  "users_summary",
  "projects",
  "activities",
  "activities_query",
  "emails",
  "emails_query",
  "storage",
  "storage_details",
  "overview",
]);

function canManageTargetRole(callerRole: string, targetRole: string): boolean {
  if (callerRole === "super_admin") return true;
  if (callerRole === "admin") return targetRole === "user" || targetRole === "viewer";
  return false;
}

type AuthUserRecord = {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  created_at: string;
  last_sign_in_at?: string | null;
  banned_until?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isUserCurrentlyBanned(u: AuthUserRecord): boolean {
  if (!u.banned_until) return false;
  const ts = Date.parse(u.banned_until);
  return Number.isFinite(ts) && ts > Date.now();
}

async function fetchAllAuthUsers(
  // deno-lint-ignore no-explicit-any
  adminClient: any,
): Promise<{ users: AuthUserRecord[]; error: { message: string } | null }> {
  const allUsers: AuthUserRecord[] = [];
  for (let page = 1; ; page += 1) {
    const { data: usersPage, error: usersErr } = await adminClient.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (usersErr) {
      return { users: [], error: usersErr };
    }
    const list = usersPage?.users || [];
    allUsers.push(...list);
    if (list.length < 1000) break;
  }
  return { users: allUsers, error: null };
}

async function computeEmailStats(todayEmailRows: Array<{ id: string; status: string }>) {
  const slateSentToday = (todayEmailRows || []).filter((r) => r.status === "sent").length;
  const slateFailedToday = (todayEmailRows || []).filter((r) => r.status === "failed").length;

  const brevoApiKey = Deno.env.get("BREVO_API_KEY")?.trim();
  const dailyLimit = 300;
  let brevoLiveRemaining: number | null = null;
  let brevoPlanType: string | null = null;
  let brevoSource: "brevo_live" | "slate_logs" = "slate_logs";

  if (brevoApiKey) {
    try {
      const brevoRes = await fetch("https://api.brevo.com/v3/account", {
        headers: { "api-key": brevoApiKey, accept: "application/json" },
      });
      if (brevoRes.ok) {
        const acc = await brevoRes.json();
        const plans = Array.isArray(acc?.plan) ? acc.plan : [];
        const emailPlan =
          plans.find((p: Record<string, unknown>) => p?.type === "free") ||
          plans.find((p: Record<string, unknown>) => p?.creditsType === "sendLimit") ||
          plans[0];
        if (emailPlan && typeof emailPlan.credits === "number") {
          brevoLiveRemaining = Math.max(0, Math.round(emailPlan.credits));
          brevoPlanType = typeof emailPlan.type === "string" ? emailPlan.type : "free";
          brevoSource = "brevo_live";
        }
      }
    } catch (e) {
      console.error("Brevo account quota check error:", e);
    }
  }

  const remainingToday =
    brevoLiveRemaining !== null
      ? brevoLiveRemaining
      : Math.max(0, dailyLimit - slateSentToday);
  const sentToday =
    brevoLiveRemaining !== null
      ? Math.max(slateSentToday, dailyLimit - brevoLiveRemaining)
      : slateSentToday;

  return {
    provider: "brevo",
    planType: brevoPlanType || "free",
    source: brevoSource,
    dailyLimit,
    sentToday,
    remainingToday,
    slateSentToday,
    failedToday: slateFailedToday,
    resetsAt: "00:00 UTC",
  };
}

async function fetchAllRows<T>(
  buildQuery: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery(from, from + PAGE_SIZE - 1);
    if (error) return { data: [], error };
    const rows = data || [];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return { data: all, error: null };
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const jsonResponse = (payload: unknown, status = 200) =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authHeader = req.headers.get("Authorization");

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return jsonResponse({ error: "Missing Supabase environment variables" }, 500);
  }

  if (!authHeader) {
    return jsonResponse({ error: "Missing authorization header" }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user: caller },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !caller) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: callerRoleRow, error: callerRoleErr } = await adminClient
    .from("user_roles")
    .select("role")
    .eq("user_id", caller.id)
    .maybeSingle();

  if (callerRoleErr) {
    console.error("Failed to look up caller role:", callerRoleErr.message);
    return jsonResponse({ error: "Failed to verify caller role" }, 500);
  }

  const callerRole = callerRoleRow?.role || "user";
  const callerEmail = (caller.email || "").trim().toLowerCase();

  if (callerRole !== "super_admin" && callerRole !== "admin" && callerRole !== "viewer") {
    return jsonResponse({ error: "Forbidden: Admin console access required" }, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const action = typeof body.action === "string" ? body.action.trim() : "";

  if (callerRole === "viewer" && !READ_ONLY_ACTIONS.has(action)) {
    return jsonResponse(
      { error: "Forbidden: Read-only viewer accounts cannot modify data." },
      403,
    );
  }

  async function logAdminAction(
    logAction: string,
    entityType: string,
    entityId: string | null,
    details: Record<string, unknown>,
  ) {
    const rawTargetEmail =
      typeof details.target_email === "string" ? details.target_email.trim().toLowerCase() : "";
    await adminClient.from("activity_logs").insert({
      actor_id: caller!.id,
      actor_email: callerEmail,
      actor_role: callerRole,
      action: logAction,
      entity_type: entityType,
      entity_id: entityId,
      target_email: rawTargetEmail || null,
      category: "admin",
      details,
    });
  }

  const currentUserPayload = { id: caller.id, email: callerEmail, role: callerRole };

  // 1a. USERS & SUMMARY: independent fast telemetry slice
  if (action === "users_summary") {
    const [
      { users: allUsers, error: usersErr },
      { data: rolesRows, error: rolesErr },
      { data: projectsRows, error: projectsErr },
      { data: tasksRows, error: tasksErr },
      { data: collabRows, error: collabErr },
      { data: profilesRows },
      { data: defaultLimitRow },
    ] = await Promise.all([
      fetchAllAuthUsers(adminClient),
      fetchAllRows<{ user_id: string; role: string; project_limit: number | null; updated_at: string }>((from, to) =>
        adminClient.from("user_roles").select("user_id, role, project_limit, updated_at").range(from, to),
      ),
      fetchAllRows<{ id: string; owner_id: string }>((from, to) =>
        adminClient.from("projects").select("id, owner_id").range(from, to),
      ),
      fetchAllRows<{
        id: string;
        user_id: string;
        assignee_email: string | null;
        status: string;
        end_date: string | null;
      }>((from, to) =>
        adminClient
          .from("tasks")
          .select("id, user_id, assignee_email, status, end_date")
          .range(from, to),
      ),
      fetchAllRows<{ id: string }>((from, to) =>
        adminClient.from("collaborators").select("id").range(from, to),
      ),
      fetchAllRows<{ user_id: string; email: string | null; avatar_url: string | null }>((from, to) =>
        adminClient.from("user_profiles").select("user_id, email, avatar_url").range(from, to),
      ),
      adminClient
        .from("app_settings")
        .select("value")
        .eq("key", "default_project_limit")
        .maybeSingle(),
    ]);

    if (usersErr) return jsonResponse({ error: usersErr.message }, 500);
    if (rolesErr) return jsonResponse({ error: "Failed to load user roles" }, 500);
    if (projectsErr || tasksErr || collabErr) {
      const msg = projectsErr?.message || tasksErr?.message || collabErr?.message;
      return jsonResponse({ error: msg || "Failed to load users summary" }, 500);
    }

    const parsedGlobalLimit = Number(defaultLimitRow?.value);
    const defaultProjectLimit =
      Number.isInteger(parsedGlobalLimit) && parsedGlobalLimit >= 1 ? parsedGlobalLimit : 3;

    const roleMap = new Map<string, string>();
    const projectLimitMap = new Map<string, number>();
    for (const r of rolesRows || []) {
      roleMap.set(r.user_id, r.role);
      if (typeof r.project_limit === "number" && r.project_limit >= 1) {
        projectLimitMap.set(r.user_id, r.project_limit);
      }
    }

    const avatarByUserId = new Map<string, string>();
    const avatarByEmail = new Map<string, string>();
    for (const p of profilesRows || []) {
      if (p.avatar_url) {
        avatarByUserId.set(p.user_id, p.avatar_url);
        if (p.email) avatarByEmail.set(p.email.trim().toLowerCase(), p.avatar_url);
      }
    }

    const projectsByOwner = new Map<string, number>();
    for (const p of projectsRows || []) {
      projectsByOwner.set(p.owner_id, (projectsByOwner.get(p.owner_id) || 0) + 1);
    }

    const todayISO = new Date().toISOString().slice(0, 10);
    const ownedTasksCount = new Map<string, number>();
    const assignedTasksCount = new Map<string, number>();
    const doneTasksCount = new Map<string, number>();
    const overdueTasksCount = new Map<string, number>();

    let todoTotal = 0;
    let inProgressTotal = 0;
    let doneTotal = 0;
    let overdueTotal = 0;

    for (const t of tasksRows || []) {
      ownedTasksCount.set(t.user_id, (ownedTasksCount.get(t.user_id) || 0) + 1);
      if (t.status === "done") {
        doneTotal += 1;
        doneTasksCount.set(t.user_id, (doneTasksCount.get(t.user_id) || 0) + 1);
      } else {
        if (t.status === "in_progress") inProgressTotal += 1;
        else todoTotal += 1;
        if (t.end_date && t.end_date < todayISO) {
          overdueTotal += 1;
          overdueTasksCount.set(t.user_id, (overdueTasksCount.get(t.user_id) || 0) + 1);
        }
      }
      if (t.assignee_email) {
        const clean = String(t.assignee_email).trim().toLowerCase();
        assignedTasksCount.set(clean, (assignedTasksCount.get(clean) || 0) + 1);
      }
    }

    let superAdminCount = 0;
    let adminCount = 0;
    let viewerCount = 0;
    let confirmedUsersCount = 0;
    let bannedUsersCount = 0;

    const users = allUsers
      .map((u) => {
        const email = (u.email || "").trim().toLowerCase();
        const role = roleMap.get(u.id) || "user";
        const isBanned = isUserCurrentlyBanned(u);
        const banReason =
          typeof u.user_metadata?.ban_reason === "string" ? u.user_metadata.ban_reason.trim() : "";
        if (role === "super_admin") superAdminCount += 1;
        else if (role === "admin") adminCount += 1;
        else if (role === "viewer") viewerCount += 1;
        if (u.email_confirmed_at) confirmedUsersCount += 1;
        if (isBanned) bannedUsersCount += 1;

        return {
          id: u.id,
          email,
          avatarUrl: avatarByUserId.get(u.id) || avatarByEmail.get(email) || null,
          role,
          isBanned,
          banReason,
          emailConfirmed: Boolean(u.email_confirmed_at),
          createdAt: u.created_at,
          lastSignInAt: u.last_sign_in_at || null,
          projectsCount: projectsByOwner.get(u.id) || 0,
          projectLimit: projectLimitMap.get(u.id) ?? null,
          effectiveProjectLimit: projectLimitMap.get(u.id) ?? defaultProjectLimit,
          tasksOwned: ownedTasksCount.get(u.id) || 0,
          tasksAssigned: assignedTasksCount.get(email) || 0,
          tasksDone: doneTasksCount.get(u.id) || 0,
          tasksOverdue: overdueTasksCount.get(u.id) || 0,
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    return jsonResponse({
      currentUser: currentUserPayload,
      summary: {
        totalUsers: users.length,
        confirmedUsers: confirmedUsersCount,
        unverifiedUsers: users.length - confirmedUsersCount,
        bannedUsers: bannedUsersCount,
        superAdmins: superAdminCount,
        admins: adminCount,
        viewers: viewerCount,
        regularUsers: users.length - superAdminCount - adminCount - viewerCount,
        totalProjects: (projectsRows || []).length,
        defaultProjectLimit,
        totalTasks: (tasksRows || []).length,
        todoTasks: todoTotal,
        inProgressTasks: inProgressTotal,
        doneTasks: doneTotal,
        overdueTasks: overdueTotal,
        totalCollaborators: (collabRows || []).length,
      },
      users,
    });
  }

  // 1b. PROJECTS: independent telemetry slice
  if (action === "projects") {
    const [
      { users: allUsers, error: usersErr },
      { data: projectsRows, error: projectsErr },
      { data: tasksRows, error: tasksErr },
    ] = await Promise.all([
      fetchAllAuthUsers(adminClient),
      fetchAllRows<{
        id: string;
        owner_id: string;
        owner_email: string | null;
        name: string;
        created_at: string;
      }>((from, to) =>
        adminClient
          .from("projects")
          .select("id, owner_id, owner_email, name, created_at")
          .range(from, to),
      ),
      fetchAllRows<{
        project_id: string | null;
        status: string;
        end_date: string | null;
      }>((from, to) =>
        adminClient
          .from("tasks")
          .select("project_id, status, end_date")
          .range(from, to),
      ),
    ]);

    if (usersErr) return jsonResponse({ error: usersErr.message }, 500);
    if (projectsErr || tasksErr) {
      const msg = projectsErr?.message || tasksErr?.message;
      return jsonResponse({ error: msg || "Failed to load projects" }, 500);
    }

    const todayISO = new Date().toISOString().slice(0, 10);
    const projectStats = new Map<string, { total: number; done: number; overdue: number }>();
    for (const t of tasksRows || []) {
      if (!t.project_id) continue;
      const st = projectStats.get(t.project_id) || { total: 0, done: 0, overdue: 0 };
      st.total += 1;
      if (t.status === "done") {
        st.done += 1;
      } else if (t.end_date && t.end_date < todayISO) {
        st.overdue += 1;
      }
      projectStats.set(t.project_id, st);
    }

    const emailById = new Map<string, string>();
    for (const u of allUsers) {
      if (u.email) emailById.set(u.id, u.email.trim().toLowerCase());
    }

    const projects = (projectsRows || [])
      .map((p) => {
        const st = projectStats.get(p.id) || { total: 0, done: 0, overdue: 0 };
        return {
          id: p.id,
          name: p.name,
          ownerId: p.owner_id,
          ownerEmail: (p.owner_email || emailById.get(p.owner_id) || "").trim().toLowerCase(),
          tasksCount: st.total,
          doneCount: st.done,
          overdueCount: st.overdue,
          createdAt: p.created_at,
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    return jsonResponse({
      currentUser: currentUserPayload,
      projects,
    });
  }

  // 1c. ACTIVITIES: independent audit feed slice
  if (action === "activities") {
    const { data: logsRows, error: logsErr } = await adminClient
      .from("activity_logs")
      .select("id, actor_id, actor_email, actor_role, action, entity_type, entity_id, details, created_at")
      .order("created_at", { ascending: false })
      .limit(150);

    if (logsErr) {
      return jsonResponse({ error: logsErr.message || "Failed to load activity logs" }, 500);
    }

    return jsonResponse({
      currentUser: currentUserPayload,
      activityLogs: logsRows || [],
    });
  }

  // 1d. EMAILS: independent Brevo quota & delivery logs slice
  if (action === "emails") {
    const todayStartUTC = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
    const [{ data: emailLogsRows, error: emailLogsErr }, { data: todayEmailRows, error: todayEmailErr }] =
      await Promise.all([
        adminClient
          .from("email_logs")
          .select("id, provider, kind, recipient_email, subject, status, error_message, created_at")
          .order("created_at", { ascending: false })
          .limit(80),
        fetchAllRows<{ id: string; status: string }>((from, to) =>
          adminClient
            .from("email_logs")
            .select("id, status")
            .gte("created_at", todayStartUTC)
            .range(from, to),
        ),
      ]);

    if (emailLogsErr || todayEmailErr) {
      const msg = emailLogsErr?.message || todayEmailErr?.message;
      return jsonResponse({ error: msg || "Failed to load email telemetry" }, 500);
    }

    const emailStats = await computeEmailStats(todayEmailRows || []);
    return jsonResponse({
      currentUser: currentUserPayload,
      emailStats,
      emailLogs: emailLogsRows || [],
    });
  }

  // 1e. STORAGE: live Supabase bucket storage usage vs 1 GB (1,024 MB) free-tier limit
  if (action === "storage") {
    const { data: bucketsRaw, error: bucketsErr } = await adminClient.storage.listBuckets();
    if (bucketsErr) {
      console.error("Failed to list storage buckets:", bucketsErr.message);
      return jsonResponse({ error: bucketsErr.message || "Failed to list storage buckets" }, 500);
    }

    const bucketList = bucketsRaw || [];
    const bucketAggs = bucketList.map(() => ({ fileCount: 0, usedBytes: 0 }));
    const queue: Array<{ bucketIndex: number; bucketId: string; prefix: string }> = bucketList.map(
      (b, idx) => ({ bucketIndex: idx, bucketId: b.id, prefix: "" }),
    );

    let nextIdx = 0;
    let totalFiles = 0;
    let foldersVisited = 0;
    let truncated = false;
    let fatalError: string | null = null;

    async function scanFolder(job: { bucketIndex: number; bucketId: string; prefix: string }) {
      for (let offset = 0; ; offset += PAGE_SIZE) {
        if (fatalError || truncated) return;
        const { data: items, error: listErr } = await adminClient.storage
          .from(job.bucketId)
          .list(job.prefix, { limit: PAGE_SIZE, offset });

        if (listErr) {
          fatalError = listErr.message || `Failed to list objects in bucket ${job.bucketId}`;
          return;
        }

        const entries = items || [];
        for (const entry of entries) {
          if (!entry || !entry.name) continue;
          if (entry.id === null) {
            if (foldersVisited >= STORAGE_MAX_FOLDERS) {
              truncated = true;
              return;
            }
            foldersVisited += 1;
            const nextPrefix = job.prefix ? `${job.prefix}/${entry.name}` : entry.name;
            queue.push({ bucketIndex: job.bucketIndex, bucketId: job.bucketId, prefix: nextPrefix });
          } else {
            if (totalFiles >= STORAGE_MAX_OBJECTS) {
              truncated = true;
              return;
            }
            const rawSize = Number(entry.metadata?.size ?? entry.metadata?.contentLength ?? 0);
            const sizeBytes = Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 0;
            bucketAggs[job.bucketIndex].fileCount += 1;
            bucketAggs[job.bucketIndex].usedBytes += sizeBytes;
            totalFiles += 1;
          }
        }

        if (entries.length < PAGE_SIZE) break;
      }
    }

    const inFlight = new Set<Promise<void>>();
    while (nextIdx < queue.length || inFlight.size > 0) {
      if (fatalError || truncated) break;
      while (
        inFlight.size < STORAGE_MAX_CONCURRENCY &&
        nextIdx < queue.length &&
        !fatalError &&
        !truncated
      ) {
        const job = queue[nextIdx++];
        const promise = scanFolder(job).finally(() => {
          inFlight.delete(promise);
        });
        inFlight.add(promise);
      }
      if (inFlight.size > 0) {
        await Promise.race(inFlight);
      }
    }
    if (inFlight.size > 0) {
      await Promise.allSettled(inFlight);
    }

    if (fatalError) {
      console.error("Storage scan failed:", fatalError);
      return jsonResponse({ error: fatalError }, 500);
    }

    let totalUsedBytes = 0;
    const buckets = bucketList
      .map((b, idx) => {
        const agg = bucketAggs[idx];
        totalUsedBytes += agg.usedBytes;
        return {
          id: b.id,
          name: b.name || b.id,
          public: Boolean(b.public),
          fileCount: agg.fileCount,
          usedBytes: agg.usedBytes,
          usedMb: agg.usedBytes / BYTES_PER_MB,
          pctOfLimit: Math.min(
            100,
            Math.round((agg.usedBytes / FREE_TIER_LIMIT_BYTES) * 10000) / 100,
          ),
          fileSizeLimitBytes: typeof b.file_size_limit === "number" ? b.file_size_limit : null,
          allowedMimeTypes: Array.isArray(b.allowed_mime_types) ? b.allowed_mime_types : null,
          createdAt: b.created_at || null,
          updatedAt: b.updated_at || null,
        };
      })
      .sort((a, b) => b.usedBytes - a.usedBytes || a.name.localeCompare(b.name));

    const remainingBytes = Math.max(0, FREE_TIER_LIMIT_BYTES - totalUsedBytes);

    return jsonResponse({
      currentUser: currentUserPayload,
      storageStats: {
        source: "supabase_live",
        limitBytes: FREE_TIER_LIMIT_BYTES,
        limitMb: FREE_TIER_LIMIT_MB,
        usedBytes: totalUsedBytes,
        usedMb: totalUsedBytes / BYTES_PER_MB,
        remainingBytes,
        remainingMb: remainingBytes / BYTES_PER_MB,
        usagePct: Math.min(
          100,
          Math.round((totalUsedBytes / FREE_TIER_LIMIT_BYTES) * 1000) / 10,
        ),
        totalBuckets: bucketList.length,
        totalFiles,
        truncated,
      },
      buckets,
    });
  }

  // 1. OVERVIEW: users, roles, stats, and activity feed (preserved for backwards compatibility)
  if (action === "overview") {
    const { users: allUsers, error: usersErr } = await fetchAllAuthUsers(adminClient);
    if (usersErr) {
      return jsonResponse({ error: usersErr.message }, 500);
    }

    const todayStartUTC = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
    const [
      { data: rolesRows, error: rolesErr },
      { data: projectsRows, error: projectsErr },
      { data: tasksRows, error: tasksErr },
      { data: collabRows, error: collabErr },
      { data: logsRows },
      { data: emailLogsRows },
      { data: todayEmailRows, error: todayEmailErr },
      { data: profilesRows },
      { data: defaultLimitRow },
    ] = await Promise.all([
      fetchAllRows<{ user_id: string; role: string; project_limit: number | null; updated_at: string }>((from, to) =>
        adminClient.from("user_roles").select("user_id, role, project_limit, updated_at").range(from, to),
      ),
      fetchAllRows<{
        id: string;
        owner_id: string;
        owner_email: string | null;
        name: string;
        created_at: string;
      }>((from, to) =>
        adminClient
          .from("projects")
          .select("id, owner_id, owner_email, name, created_at")
          .range(from, to),
      ),
      fetchAllRows<{
        id: string;
        user_id: string;
        project_id: string | null;
        assignee_email: string | null;
        status: string;
        priority: string;
        end_date: string | null;
        created_at: string;
      }>((from, to) =>
        adminClient
          .from("tasks")
          .select("id, user_id, project_id, assignee_email, status, priority, end_date, created_at")
          .range(from, to),
      ),
      fetchAllRows<{ id: string; owner_id: string }>((from, to) =>
        adminClient.from("collaborators").select("id, owner_id").range(from, to),
      ),
      adminClient
        .from("activity_logs")
        .select("id, actor_id, actor_email, actor_role, action, entity_type, entity_id, details, created_at")
        .order("created_at", { ascending: false })
        .limit(150),
      adminClient
        .from("email_logs")
        .select("id, provider, kind, recipient_email, subject, status, error_message, created_at")
        .order("created_at", { ascending: false })
        .limit(80),
      fetchAllRows<{ id: string; status: string }>((from, to) =>
        adminClient
          .from("email_logs")
          .select("id, status")
          .gte("created_at", todayStartUTC)
          .range(from, to),
      ),
      fetchAllRows<{ user_id: string; email: string | null; avatar_url: string | null }>((from, to) =>
        adminClient.from("user_profiles").select("user_id, email, avatar_url").range(from, to),
      ),
      adminClient
        .from("app_settings")
        .select("value")
        .eq("key", "default_project_limit")
        .maybeSingle(),
    ]);

    if (rolesErr) {
      console.error("Failed to fetch user_roles:", rolesErr.message);
      return jsonResponse({ error: "Failed to load user roles" }, 500);
    }
    if (projectsErr || tasksErr || collabErr || todayEmailErr) {
      const msg =
        projectsErr?.message || tasksErr?.message || collabErr?.message || todayEmailErr?.message;
      console.error("Failed to load overview data:", msg);
      return jsonResponse({ error: msg || "Failed to load overview data" }, 500);
    }

    const emailStats = await computeEmailStats(todayEmailRows || []);

    const parsedGlobalLimit = Number(defaultLimitRow?.value);
    const defaultProjectLimit =
      Number.isInteger(parsedGlobalLimit) && parsedGlobalLimit >= 1 ? parsedGlobalLimit : 3;

    const roleMap = new Map<string, string>();
    const projectLimitMap = new Map<string, number>();
    for (const r of rolesRows || []) {
      roleMap.set(r.user_id, r.role);
      if (typeof r.project_limit === "number" && r.project_limit >= 1) {
        projectLimitMap.set(r.user_id, r.project_limit);
      }
    }

    const avatarByUserId = new Map<string, string>();
    const avatarByEmail = new Map<string, string>();
    for (const p of profilesRows || []) {
      if (p.avatar_url) {
        avatarByUserId.set(p.user_id, p.avatar_url);
        if (p.email) avatarByEmail.set(p.email.trim().toLowerCase(), p.avatar_url);
      }
    }

    const projectsByOwner = new Map<string, number>();
    for (const p of projectsRows || []) {
      projectsByOwner.set(p.owner_id, (projectsByOwner.get(p.owner_id) || 0) + 1);
    }

    const todayISO = new Date().toISOString().slice(0, 10);
    const ownedTasksCount = new Map<string, number>();
    const assignedTasksCount = new Map<string, number>();
    const doneTasksCount = new Map<string, number>();
    const overdueTasksCount = new Map<string, number>();
    const projectStats = new Map<string, { total: number; done: number; overdue: number }>();

    let todoTotal = 0;
    let inProgressTotal = 0;
    let doneTotal = 0;
    let overdueTotal = 0;

    for (const t of tasksRows || []) {
      ownedTasksCount.set(t.user_id, (ownedTasksCount.get(t.user_id) || 0) + 1);
      const pStat = t.project_id
        ? projectStats.get(t.project_id) || { total: 0, done: 0, overdue: 0 }
        : null;
      if (pStat) pStat.total += 1;

      if (t.status === "done") {
        doneTotal += 1;
        doneTasksCount.set(t.user_id, (doneTasksCount.get(t.user_id) || 0) + 1);
        if (pStat) pStat.done += 1;
      } else {
        if (t.status === "in_progress") inProgressTotal += 1;
        else todoTotal += 1;
        if (t.end_date && t.end_date < todayISO) {
          overdueTotal += 1;
          overdueTasksCount.set(t.user_id, (overdueTasksCount.get(t.user_id) || 0) + 1);
          if (pStat) pStat.overdue += 1;
        }
      }
      if (t.project_id && pStat) {
        projectStats.set(t.project_id, pStat);
      }
      if (t.assignee_email) {
        const clean = String(t.assignee_email).trim().toLowerCase();
        assignedTasksCount.set(clean, (assignedTasksCount.get(clean) || 0) + 1);
      }
    }

    const emailById = new Map<string, string>();
    for (const u of allUsers) {
      if (u.email) emailById.set(u.id, u.email.trim().toLowerCase());
    }

    const projects = (projectsRows || [])
      .map((p) => {
        const st = projectStats.get(p.id) || { total: 0, done: 0, overdue: 0 };
        return {
          id: p.id,
          name: p.name,
          ownerId: p.owner_id,
          ownerEmail: (p.owner_email || emailById.get(p.owner_id) || "").trim().toLowerCase(),
          tasksCount: st.total,
          doneCount: st.done,
          overdueCount: st.overdue,
          createdAt: p.created_at,
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    let superAdminCount = 0;
    let adminCount = 0;
    let confirmedUsersCount = 0;
    let bannedUsersCount = 0;

    const users = allUsers
      .map((u) => {
        const email = (u.email || "").trim().toLowerCase();
        const role = roleMap.get(u.id) || "user";
        const isBanned = isUserCurrentlyBanned(u);
        const banReason =
          typeof u.user_metadata?.ban_reason === "string" ? u.user_metadata.ban_reason.trim() : "";
        if (role === "super_admin") superAdminCount += 1;
        else if (role === "admin") adminCount += 1;
        if (u.email_confirmed_at) confirmedUsersCount += 1;
        if (isBanned) bannedUsersCount += 1;

        return {
          id: u.id,
          email,
          avatarUrl: avatarByUserId.get(u.id) || avatarByEmail.get(email) || null,
          role,
          isBanned,
          banReason,
          emailConfirmed: Boolean(u.email_confirmed_at),
          createdAt: u.created_at,
          lastSignInAt: u.last_sign_in_at || null,
          projectsCount: projectsByOwner.get(u.id) || 0,
          projectLimit: projectLimitMap.get(u.id) ?? null,
          effectiveProjectLimit: projectLimitMap.get(u.id) ?? defaultProjectLimit,
          tasksOwned: ownedTasksCount.get(u.id) || 0,
          tasksAssigned: assignedTasksCount.get(email) || 0,
          tasksDone: doneTasksCount.get(u.id) || 0,
          tasksOverdue: overdueTasksCount.get(u.id) || 0,
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    return jsonResponse({
      currentUser: { id: caller.id, email: callerEmail, role: callerRole },
      summary: {
        totalUsers: users.length,
        confirmedUsers: confirmedUsersCount,
        bannedUsers: bannedUsersCount,
        superAdmins: superAdminCount,
        admins: adminCount,
        totalProjects: (projectsRows || []).length,
        defaultProjectLimit,
        totalTasks: (tasksRows || []).length,
        todoTasks: todoTotal,
        inProgressTasks: inProgressTotal,
        doneTasks: doneTotal,
        overdueTasks: overdueTotal,
        totalCollaborators: (collabRows || []).length,
      },
      users,
      projects,
      activityLogs: logsRows || [],
      emailStats,
      emailLogs: emailLogsRows || [],
    });
  }

  // 2. CREATE USER (auto-confirmed, bypasses email rate limit!)
  if (action === "create_user") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = typeof body.role === "string" ? body.role.trim() : "user";
    const autoConfirm = body.autoConfirm !== false;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: "Please enter a valid email address." }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ error: "Password must be at least 6 characters." }, 400);
    }
    if (!VALID_ROLES.has(role)) {
      return jsonResponse({ error: "Invalid role." }, 400);
    }
    if (!canManageTargetRole(callerRole, role)) {
      return jsonResponse(
        { error: "Only a Super Admin can create Admin or Super Admin accounts." },
        403,
      );
    }

    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: autoConfirm,
    });

    if (createErr || !created?.user) {
      return jsonResponse({ error: createErr?.message || "Failed to create user." }, 400);
    }

    const newUserId = created.user.id;

    const { error: roleUpsertErr } = await adminClient.from("user_roles").upsert(
      {
        user_id: newUserId,
        email,
        role,
        assigned_by: caller.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (roleUpsertErr) {
      console.error("Failed to assign role for new user:", roleUpsertErr.message);
      return jsonResponse(
        { error: `User created, but failed to assign role: ${roleUpsertErr.message}` },
        500,
      );
    }

    // Give the new user a ready-to-use default Personal project
    const { error: projectInsertErr } = await adminClient.from("projects").insert({
      owner_id: newUserId,
      owner_email: email,
      name: "Personal",
    });

    if (projectInsertErr) {
      console.error("Failed to create default Personal project:", projectInsertErr.message);
    }

    await logAdminAction("admin_user_created", "user", newUserId, {
      target_email: email,
      role,
      auto_confirmed: autoConfirm,
    });

    return jsonResponse({
      ok: true,
      user: { id: newUserId, email, role },
      ...(projectInsertErr ? { warning: "Default project creation failed." } : {}),
    });
  }

  // 3. UPDATE ROLE
  if (action === "update_role") {
    const targetUserId = typeof body.userId === "string" ? body.userId.trim() : "";
    const nextRole = typeof body.role === "string" ? body.role.trim() : "";

    if (!targetUserId || !VALID_ROLES.has(nextRole)) {
      return jsonResponse({ error: "Valid userId and role are required." }, 400);
    }
    if (targetUserId === caller.id) {
      return jsonResponse({ error: "You cannot change your own role." }, 400);
    }

    const { data: targetUserRes, error: targetErr } =
      await adminClient.auth.admin.getUserById(targetUserId);
    if (targetErr || !targetUserRes?.user) {
      return jsonResponse({ error: "User not found." }, 404);
    }

    const { data: currentTargetRoleRow, error: targetRoleErr } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (targetRoleErr) {
      console.error("Failed to look up target role:", targetRoleErr.message);
      return jsonResponse({ error: "Failed to verify target user role" }, 500);
    }
    const prevRole = currentTargetRoleRow?.role || "user";

    if (!canManageTargetRole(callerRole, prevRole) || !canManageTargetRole(callerRole, nextRole)) {
      return jsonResponse(
        { error: "Only a Super Admin can assign or modify Admin or Super Admin roles." },
        403,
      );
    }

    const targetEmail = (targetUserRes.user.email || "").trim().toLowerCase();

    const { error: upsertErr } = await adminClient.from("user_roles").upsert(
      {
        user_id: targetUserId,
        email: targetEmail,
        role: nextRole,
        assigned_by: caller.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (upsertErr) {
      return jsonResponse({ error: upsertErr.message }, 500);
    }

    await logAdminAction("admin_role_updated", "user", targetUserId, {
      target_email: targetEmail,
      from_role: prevRole,
      to_role: nextRole,
    });

    return jsonResponse({ ok: true, userId: targetUserId, role: nextRole });
  }

  // 4. RESET USER PASSWORD
  if (action === "reset_password") {
    const targetUserId = typeof body.userId === "string" ? body.userId.trim() : "";
    const newPassword = typeof body.password === "string" ? body.password : "";

    if (!targetUserId || newPassword.length < 6) {
      return jsonResponse({ error: "Valid userId and password (min 6 chars) are required." }, 400);
    }
    if (targetUserId === caller.id) {
      return jsonResponse(
        { error: "You cannot reset your own password here. Use the Security tab instead." },
        400,
      );
    }

    const { data: targetRoleRow, error: targetRoleErr } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (targetRoleErr) {
      console.error("Failed to look up target role:", targetRoleErr.message);
      return jsonResponse({ error: "Failed to verify target user role" }, 500);
    }

    const targetRole = targetRoleRow?.role || "user";
    if (!canManageTargetRole(callerRole, targetRole)) {
      return jsonResponse(
        { error: "Only a Super Admin can reset an Admin or Super Admin's password." },
        403,
      );
    }

    const { data: updated, error: updateErr } = await adminClient.auth.admin.updateUserById(
      targetUserId,
      { password: newPassword, email_confirm: true },
    );

    if (updateErr || !updated?.user) {
      return jsonResponse({ error: updateErr?.message || "Failed to update password." }, 400);
    }

    await logAdminAction("admin_password_reset", "user", targetUserId, {
      target_email: (updated.user.email || "").trim().toLowerCase(),
    });

    return jsonResponse({ ok: true });
  }

  // 5. DELETE USER
  if (action === "delete_user") {
    const targetUserId = typeof body.userId === "string" ? body.userId.trim() : "";
    if (!targetUserId) {
      return jsonResponse({ error: "userId is required." }, 400);
    }
    if (targetUserId === caller.id) {
      return jsonResponse({ error: "You cannot delete your own account from the admin panel." }, 400);
    }

    const { data: targetUserRes } = await adminClient.auth.admin.getUserById(targetUserId);
    const { data: targetRoleRow, error: targetRoleErr } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (targetRoleErr) {
      console.error("Failed to look up target role:", targetRoleErr.message);
      return jsonResponse({ error: "Failed to verify target user role" }, 500);
    }
    const targetRole = targetRoleRow?.role || "user";

    if (!canManageTargetRole(callerRole, targetRole)) {
      return jsonResponse({ error: "Only a Super Admin can delete admins." }, 403);
    }

    const targetEmail = (targetUserRes?.user?.email || "").trim().toLowerCase();

    // Clean up all Storage files belonging to this user (task attachments + avatar) before deleting
    try {
      const { data: userTasks } = await fetchAllRows<{ id: string; images: unknown }>((from, to) =>
        adminClient
          .from("tasks")
          .select("id, images")
          .eq("user_id", targetUserId)
          .range(from, to),
      );
      const attachmentPaths: string[] = [];
      for (const t of userTasks || []) {
        if (Array.isArray(t.images)) {
          for (const img of t.images) {
            const p =
              typeof img === "string"
                ? img
                : img && typeof img === "object" && typeof (img as Record<string, unknown>).path === "string"
                  ? String((img as Record<string, unknown>).path)
                  : "";
            if (p.trim()) attachmentPaths.push(p.trim());
          }
        }
      }
      for (let i = 0; i < attachmentPaths.length; i += 100) {
        await adminClient.storage
          .from("task-attachments")
          .remove(attachmentPaths.slice(i, i + 100));
      }
      await adminClient.storage.from("avatars").remove([`${targetUserId}/avatar.webp`]);
    } catch (storageErr) {
      console.error("Best-effort storage cleanup on user delete failed:", storageErr);
    }

    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(targetUserId);
    if (deleteErr) {
      return jsonResponse({ error: deleteErr.message }, 400);
    }

    await logAdminAction("admin_user_deleted", "user", targetUserId, {
      target_email: targetEmail,
      target_role: targetRole,
    });

    return jsonResponse({ ok: true, deletedUserId: targetUserId });
  }

  // 6. BAN USER (+ immediate Brevo notification email)
  if (action === "ban_user") {
    const targetUserId = typeof body.userId === "string" ? body.userId.trim() : "";
    const reason =
      typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";

    if (!targetUserId) {
      return jsonResponse({ error: "userId is required." }, 400);
    }
    if (targetUserId === caller.id) {
      return jsonResponse({ error: "You cannot ban your own account." }, 400);
    }

    const { data: targetUserRes, error: targetErr } =
      await adminClient.auth.admin.getUserById(targetUserId);
    if (targetErr || !targetUserRes?.user) {
      return jsonResponse({ error: "User not found." }, 404);
    }

    const { data: targetRoleRow, error: targetRoleErr } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (targetRoleErr) {
      return jsonResponse({ error: "Failed to verify target user role" }, 500);
    }
    const targetRole = targetRoleRow?.role || "user";
    if (!canManageTargetRole(callerRole, targetRole)) {
      return jsonResponse({ error: "Only a Super Admin can ban an Admin or Super Admin." }, 403);
    }

    const prevMeta = (targetUserRes.user.user_metadata || {}) as Record<string, unknown>;
    const { error: banErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
      ban_duration: "876000h",
      user_metadata: {
        ...prevMeta,
        ban_reason: reason || "Account restricted by administrator.",
        banned_at: new Date().toISOString(),
      },
    });
    if (banErr) {
      return jsonResponse({ error: banErr.message || "Failed to ban user." }, 400);
    }

    const targetEmail = (targetUserRes.user.email || "").trim().toLowerCase();
    await logAdminAction("admin_user_banned", "user", targetUserId, {
      target_email: targetEmail,
      reason: reason || "Account restricted by administrator.",
    });

    // Send immediate ban notification email via Brevo
    let emailSent = false;
    const brevoApiKey = Deno.env.get("BREVO_API_KEY")?.trim();
    const brevoSenderEmail = Deno.env.get("BREVO_SENDER_EMAIL")?.trim();
    const brevoSenderName = Deno.env.get("BREVO_SENDER_NAME")?.trim() || "Slate";
    if (targetEmail && brevoApiKey && brevoSenderEmail) {
      const subject = "Slate: Your account access has been restricted";
      const reasonBlock = reason
        ? `<div style="margin:14px 0;padding:12px 14px;background:#171b24;border:1px solid #242a36;border-left:3px solid #f87171;border-radius:8px;font-size:13px;color:#e2e8f0;"><strong style="display:block;margin-bottom:4px;color:#fca5a5;">Reason:</strong>${escapeHtml(reason)}</div>`
        : "";
      const htmlContent = `
        <div style="margin:0;padding:24px;background:#0b0d11;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#f1f5f9;">
          <div style="max-width:560px;margin:0 auto;background:#101319;border:1px solid #242a36;border-radius:14px;padding:24px;">
            <div style="font-size:18px;font-weight:700;color:#fca5a5;margin-bottom:6px;">Account Access Restricted</div>
            <p style="margin:0 0 12px;font-size:14px;color:#cbd5e1;line-height:1.5;">
              Your Slate account (<strong>${escapeHtml(targetEmail)}</strong>) has been restricted by a workspace administrator and can no longer sign in.
            </p>
            ${reasonBlock}
            <p style="margin:14px 0 0;font-size:12px;color:#94a3b8;">
              If you believe this was a mistake, please contact your workspace administrator.
            </p>
          </div>
        </div>
      `;
      const textContent = [
        `Your Slate account (${targetEmail}) has been restricted by a workspace administrator and can no longer sign in.`,
        reason ? `Reason: ${reason}` : "",
        "If you believe this was a mistake, please contact your workspace administrator.",
      ]
        .filter(Boolean)
        .join("\n\n");

      try {
        const sendRes = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "Content-Type": "application/json", "api-key": brevoApiKey },
          body: JSON.stringify({
            sender: { name: brevoSenderName, email: brevoSenderEmail },
            to: [{ email: targetEmail }],
            subject,
            htmlContent,
            textContent,
          }),
        });
        emailSent = sendRes.ok;
        await adminClient.from("email_logs").insert({
          provider: "brevo",
          kind: "user_banned",
          actor_id: caller.id,
          recipient_email: targetEmail,
          subject,
          status: sendRes.ok ? "sent" : "failed",
          error_message: sendRes.ok ? null : `Brevo error (${sendRes.status})`,
        });
      } catch (e) {
        console.error("Ban email error:", e);
      }
    }

    return jsonResponse({ ok: true, userId: targetUserId, emailSent });
  }

  // 7. UNBAN USER
  if (action === "unban_user") {
    const targetUserId = typeof body.userId === "string" ? body.userId.trim() : "";
    if (!targetUserId) {
      return jsonResponse({ error: "userId is required." }, 400);
    }

    const { data: targetUserRes, error: targetErr } =
      await adminClient.auth.admin.getUserById(targetUserId);
    if (targetErr || !targetUserRes?.user) {
      return jsonResponse({ error: "User not found." }, 404);
    }

    const { data: targetRoleRow, error: targetRoleErr } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (targetRoleErr) {
      return jsonResponse({ error: "Failed to verify target user role" }, 500);
    }
    const targetRole = targetRoleRow?.role || "user";
    if (!canManageTargetRole(callerRole, targetRole)) {
      return jsonResponse({ error: "Only a Super Admin can unban an Admin or Super Admin." }, 403);
    }

    const prevMeta = (targetUserRes.user.user_metadata || {}) as Record<string, unknown>;
    const { error: unbanErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
      ban_duration: "none",
      user_metadata: {
        ...prevMeta,
        ban_reason: null,
        banned_at: null,
      },
    });
    if (unbanErr) {
      return jsonResponse({ error: unbanErr.message || "Failed to unban user." }, 400);
    }

    const targetEmail = (targetUserRes.user.email || "").trim().toLowerCase();
    await logAdminAction("admin_user_unbanned", "user", targetUserId, {
      target_email: targetEmail,
    });

    return jsonResponse({ ok: true, userId: targetUserId });
  }

  // 8. UPDATE PROJECT LIMIT (global default or per-user override)
  if (action === "update_project_limit") {
    const scope = typeof body.scope === "string" ? body.scope.trim() : "";
    if (scope === "global") {
      const limit = Number(body.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
        return jsonResponse({ error: "Project limit must be a whole number between 1 and 50." }, 400);
      }
      const { error: upsertErr } = await adminClient.from("app_settings").upsert(
        {
          key: "default_project_limit",
          value: limit,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" },
      );
      if (upsertErr) {
        return jsonResponse({ error: upsertErr.message }, 500);
      }
      await logAdminAction("admin_project_limit_updated", "setting", "default_project_limit", {
        scope: "global",
        limit,
      });
      return jsonResponse({ ok: true, defaultProjectLimit: limit });
    }

    if (scope === "user") {
      const targetUserId = typeof body.userId === "string" ? body.userId.trim() : "";
      const rawLimit = body.limit;
      const limit = rawLimit === null || rawLimit === "" || rawLimit === undefined ? null : Number(rawLimit);
      if (!targetUserId) {
        return jsonResponse({ error: "userId is required." }, 400);
      }
      if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 50)) {
        return jsonResponse({ error: "Project limit must be between 1 and 50 (or Default)." }, 400);
      }

      const { data: targetUserRes, error: targetErr } =
        await adminClient.auth.admin.getUserById(targetUserId);
      if (targetErr || !targetUserRes?.user) {
        return jsonResponse({ error: "User not found." }, 404);
      }
      const targetEmail = (targetUserRes.user.email || "").trim().toLowerCase();

      const { data: existingRoleRow } = await adminClient
        .from("user_roles")
        .select("role")
        .eq("user_id", targetUserId)
        .maybeSingle();

      const targetRole = existingRoleRow?.role || "user";
      if (!canManageTargetRole(callerRole, targetRole)) {
        return jsonResponse({ error: "Only a Super Admin can change an Admin or Super Admin's project limit." }, 403);
      }

      const { error: upsertErr } = await adminClient.from("user_roles").upsert(
        {
          user_id: targetUserId,
          email: targetEmail,
          role: existingRoleRow?.role || "user",
          project_limit: limit,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (upsertErr) {
        return jsonResponse({ error: upsertErr.message }, 500);
      }
      await logAdminAction("admin_project_limit_updated", "user", targetUserId, {
        scope: "user",
        target_email: targetEmail,
        limit,
      });
      return jsonResponse({ ok: true, userId: targetUserId, projectLimit: limit });
    }

    return jsonResponse({ error: "Invalid scope. Expected 'global' or 'user'." }, 400);
  }

  // 9. DELETE STORAGE FILES (orphan cleanup / admin file browser)
  if (action === "delete_storage_files") {
    const bucketId = typeof body.bucketId === "string" ? body.bucketId.trim() : "";
    const rawPaths = Array.isArray(body.paths) ? body.paths : [];
    const paths = rawPaths
      .map((p) => (typeof p === "string" ? p.trim() : ""))
      .filter((p) => p.length > 0 && !p.includes(".."));

    if (bucketId !== "task-attachments" && bucketId !== "avatars") {
      return jsonResponse({ error: "Invalid storage bucket." }, 400);
    }
    if (paths.length === 0 || paths.length > 200) {
      return jsonResponse({ error: "Provide between 1 and 200 file paths to delete." }, 400);
    }

    const { data: removed, error: removeErr } = await adminClient.storage
      .from(bucketId)
      .remove(paths);
    if (removeErr) {
      return jsonResponse({ error: removeErr.message || "Failed to delete storage files." }, 500);
    }

    await logAdminAction("admin_storage_cleaned", "storage", bucketId, {
      bucket_id: bucketId,
      deleted_count: Array.isArray(removed) ? removed.length : paths.length,
      sample_paths: paths.slice(0, 10),
    });

    return jsonResponse({ ok: true, deletedCount: Array.isArray(removed) ? removed.length : paths.length });
  }

  // 10. PRUNE OLD ACTIVITY LOGS
  if (action === "prune_activities") {
    const olderThanDays = Number(body.olderThanDays);
    if (!Number.isInteger(olderThanDays) || olderThanDays < 7 || olderThanDays > 3650) {
      return jsonResponse({ error: "Retention window must be between 7 and 3650 days." }, 400);
    }
    const cutoff = new Date(Date.now() - olderThanDays * 86_400_000).toISOString();
    const { data: deletedRows, error: delErr } = await adminClient
      .from("activity_logs")
      .delete()
      .lt("created_at", cutoff)
      .select("id");
    if (delErr) {
      return jsonResponse({ error: delErr.message || "Failed to prune activity logs." }, 500);
    }
    const deletedCount = deletedRows?.length || 0;
    await logAdminAction("admin_activities_pruned", "activity_logs", null, {
      deleted_count: deletedCount,
      older_than_days: olderThanDays,
    });
    return jsonResponse({ ok: true, deletedCount });
  }

  // 11. SEND DIAGNOSTIC TEST EMAIL (Brevo health check)
  if (action === "send_test_email") {
    const recipientEmail = (
      typeof body.recipientEmail === "string" && body.recipientEmail.trim()
        ? body.recipientEmail.trim()
        : callerEmail
    ).toLowerCase();

    if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      return jsonResponse({ error: "Please enter a valid recipient email." }, 400);
    }

    const brevoApiKey = Deno.env.get("BREVO_API_KEY")?.trim();
    const brevoSenderEmail = Deno.env.get("BREVO_SENDER_EMAIL")?.trim();
    const brevoSenderName = Deno.env.get("BREVO_SENDER_NAME")?.trim() || "Slate";
    if (!brevoApiKey || !brevoSenderEmail) {
      return jsonResponse({ error: "Brevo email credentials are not configured." }, 500);
    }

    const subject = "Slate Admin: Brevo Test Email";
    const sentAt = new Date().toISOString();
    const htmlContent = `
      <div style="margin:0;padding:24px;background:#0b0d11;font-family:Inter,system-ui,sans-serif;color:#f1f5f9;">
        <div style="max-width:520px;margin:0 auto;background:#101319;border:1px solid #242a36;border-radius:14px;padding:24px;">
          <div style="font-size:18px;font-weight:700;color:#60a5fa;margin-bottom:6px;">Brevo Delivery Check Passed</div>
          <p style="margin:0 0 10px;font-size:14px;color:#cbd5e1;line-height:1.5;">
            This diagnostic email was triggered from Slate Admin Console by <strong>${escapeHtml(callerEmail)}</strong> at <code>${escapeHtml(sentAt)}</code>.
          </p>
          <p style="margin:0;font-size:12px;color:#94a3b8;">If you received this message, Brevo SMTP delivery is working normally.</p>
        </div>
      </div>
    `;
    const textContent = `Slate Brevo delivery check passed.\nTriggered by: ${callerEmail}\nTimestamp: ${sentAt}`;

    const sendRes = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": brevoApiKey },
      body: JSON.stringify({
        sender: { name: brevoSenderName, email: brevoSenderEmail },
        to: [{ email: recipientEmail }],
        subject,
        htmlContent,
        textContent,
      }),
    });

    const errDetail = sendRes.ok ? null : `Brevo HTTP ${sendRes.status}`;
    await adminClient.from("email_logs").insert({
      provider: "brevo",
      kind: "test_email",
      actor_id: caller.id,
      recipient_email: recipientEmail,
      subject,
      status: sendRes.ok ? "sent" : "failed",
      error_message: errDetail,
    });
    await logAdminAction("admin_test_email_sent", "email", null, {
      target_email: recipientEmail,
      status: sendRes.ok ? "sent" : "failed",
    });

    if (!sendRes.ok) {
      return jsonResponse({ error: errDetail || "Test email failed to send." }, 502);
    }
    return jsonResponse({ ok: true, recipientEmail });
  }

  // 12. RETRY FAILED EMAIL
  if (action === "retry_email") {
    const emailLogId = typeof body.emailLogId === "string" ? body.emailLogId.trim() : "";
    if (!emailLogId) {
      return jsonResponse({ error: "emailLogId is required." }, 400);
    }

    const { data: orig, error: origErr } = await adminClient
      .from("email_logs")
      .select("id, kind, recipient_email, subject, status")
      .eq("id", emailLogId)
      .maybeSingle();
    if (origErr || !orig) {
      return jsonResponse({ error: "Email log entry not found." }, 404);
    }

    const brevoApiKey = Deno.env.get("BREVO_API_KEY")?.trim();
    const brevoSenderEmail = Deno.env.get("BREVO_SENDER_EMAIL")?.trim();
    const brevoSenderName = Deno.env.get("BREVO_SENDER_NAME")?.trim() || "Slate";
    if (!brevoApiKey || !brevoSenderEmail) {
      return jsonResponse({ error: "Brevo email credentials are not configured." }, 500);
    }

    const subject = orig.subject || "Slate Notification";
    const recipientEmail = (orig.recipient_email || "").trim().toLowerCase();
    const htmlContent = `
      <div style="margin:0;padding:24px;background:#0b0d11;font-family:Inter,system-ui,sans-serif;color:#f1f5f9;">
        <div style="max-width:520px;margin:0 auto;background:#101319;border:1px solid #242a36;border-radius:14px;padding:24px;">
          <div style="font-size:17px;font-weight:700;color:#f1f5f9;margin-bottom:8px;">${escapeHtml(subject)}</div>
          <p style="margin:0 0 12px;font-size:14px;color:#cbd5e1;line-height:1.5;">
            A previous Slate notification email could not be delivered and was retried by an administrator. Please open Slate to view the latest updates.
          </p>
          <a href="${escapeHtml(APP_URL)}" style="display:inline-block;padding:10px 16px;background:#3b82f6;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;font-size:13px;">Open Slate</a>
        </div>
      </div>
    `;
    const textContent = `${subject}\n\nA previous Slate notification email failed and was retried by an administrator. Open Slate: ${APP_URL}`;

    const sendRes = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-key": brevoApiKey },
      body: JSON.stringify({
        sender: { name: brevoSenderName, email: brevoSenderEmail },
        to: [{ email: recipientEmail }],
        subject,
        htmlContent,
        textContent,
      }),
    });

    const errDetail = sendRes.ok ? null : `Brevo HTTP ${sendRes.status}`;
    await adminClient.from("email_logs").insert({
      provider: "brevo",
      kind: orig.kind || "retry",
      actor_id: caller.id,
      recipient_email: recipientEmail,
      subject,
      status: sendRes.ok ? "sent" : "failed",
      error_message: errDetail,
    });
    await logAdminAction("admin_email_retried", "email", emailLogId, {
      target_email: recipientEmail,
      original_kind: orig.kind,
      status: sendRes.ok ? "sent" : "failed",
    });

    if (!sendRes.ok) {
      return jsonResponse({ error: errDetail || "Retry failed." }, 502);
    }
    return jsonResponse({ ok: true, recipientEmail });
  }

  return jsonResponse({ error: `Unknown action: ${action}` }, 400);
});
