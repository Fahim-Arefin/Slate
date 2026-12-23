import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const DEFAULT_TIMEZONE = "Asia/Dhaka";
const APP_URL = (Deno.env.get("SLATE_APP_URL") || "https://slate-pi-five.vercel.app").replace(/\/+$/, "");
const ALLOWED_ORIGINS = new Set([
  APP_URL,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const TASK_PAGE_SIZE = 1000;
const GLOBAL_DAILY_CAP = 280;

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get("origin") || "").replace(/\/+$/, "");
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : APP_URL;
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "x-cron-secret, authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

interface TaskRow {
  id: string;
  user_id: string;
  project_id: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  assignee_email: string | null;
  title: string;
  notes: string;
  start_date: string | null;
  end_date: string | null;
  priority: "high" | "medium" | "low";
  status: "todo" | "in_progress" | "done";
  created_at: string;
  start_notified_at: string | null;
  overdue_notified_at: string | null;
  overdue_notified_status: "todo" | "in_progress" | null;
}

interface UserPrefRow {
  user_id: string;
  email_enabled: boolean;
  timezone: string;
}

interface DigestBuckets {
  startingToday: TaskRow[];
  overdueNotStarted: TaskRow[];
  overdueInProgress: TaskRow[];
  teamOverdue: TaskRow[];
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

function formatDateInTimezone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: DEFAULT_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderTaskListHtml(
  tasks: TaskRow[],
  accentColor: string,
  dateKind: "start" | "end",
  projectNameById: Map<string, string>,
  showAssignee = false,
): string {
  return tasks
    .map((task) => {
      const priorityLabel = task.priority.toUpperCase();
      const dateStr = dateKind === "start" ? task.start_date : task.end_date;
      const dateText = dateStr
        ? dateKind === "start"
          ? `Starts ${dateStr}`
          : `Due ${dateStr}`
        : "";
      const projectName = task.project_id ? projectNameById.get(task.project_id) || "" : "";
      const projectBadge = projectName
        ? `<span style="display:inline-block;padding:2px 7px;border-radius:999px;background:#1e293b;color:#93c5fd;font-weight:600;margin-right:8px;">${escapeHtml(projectName)}</span>`
        : "";
      const assigneeBadge =
        showAssignee && (task.assignee_name || task.assignee_email)
          ? `<span style="display:inline-block;padding:2px 7px;border-radius:999px;background:#2e1065;color:#ddd6fe;font-weight:600;margin-right:8px;">${escapeHtml(task.assignee_name || task.assignee_email || "")}</span>`
          : "";
      const taskUrl = `${APP_URL}/?task=${encodeURIComponent(task.id)}`;
      return `
        <li style="margin:0 0 10px 0;padding:12px 14px;background:#171b24;border:1px solid #242a36;border-left:3px solid ${accentColor};border-radius:8px;list-style:none;">
          <div style="font-size:15px;font-weight:600;margin-bottom:4px;">
            <a href="${taskUrl}" style="color:#f1f5f9;text-decoration:none;">${escapeHtml(task.title)}</a>
          </div>
          <div style="font-size:12px;color:#94a3b8;">
            ${projectBadge}
            <span style="display:inline-block;padding:2px 7px;border-radius:999px;background:#1d222d;color:#cbd5e1;font-weight:600;margin-right:8px;">${priorityLabel}</span>
            ${assigneeBadge}
            ${escapeHtml(dateText)}
          </div>
        </li>
      `;
    })
    .join("");
}

function buildDigestEmail(
  buckets: DigestBuckets,
  todayISO: string,
  projectNameById: Map<string, string>,
) {
  const totalCount =
    buckets.startingToday.length +
    buckets.overdueNotStarted.length +
    buckets.overdueInProgress.length +
    buckets.teamOverdue.length;

  const subjectParts: string[] = [];
  const overdueTotal = buckets.overdueNotStarted.length + buckets.overdueInProgress.length;
  if (overdueTotal > 0) subjectParts.push(`${overdueTotal} overdue`);
  if (buckets.teamOverdue.length > 0) {
    subjectParts.push(`${buckets.teamOverdue.length} team overdue`);
  }
  if (buckets.startingToday.length > 0) {
    subjectParts.push(`${buckets.startingToday.length} starting today`);
  }
  const subject = `Slate Daily Digest (${todayISO}): ${subjectParts.join(", ")}`;

  const sections: string[] = [];
  const textSections: string[] = [];

  if (buckets.overdueNotStarted.length > 0) {
    sections.push(`
      <h2 style="margin:20px 0 10px;font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#fca5a5;">
        Overdue — Not Started (${buckets.overdueNotStarted.length})
      </h2>
      <p style="margin:0 0 10px;font-size:13px;color:#cbd5e1;">
        These tasks passed their deadline and are still sitting in To Do.
      </p>
      <ul style="margin:0;padding:0;">${renderTaskListHtml(buckets.overdueNotStarted, "#f87171", "end", projectNameById)}</ul>
    `);
    textSections.push(
      `OVERDUE — NOT STARTED (${buckets.overdueNotStarted.length}):\n` +
        buckets.overdueNotStarted
          .map((t) => `- ${t.title} [${t.priority.toUpperCase()}] (Due ${t.end_date})`)
          .join("\n"),
    );
  }

  if (buckets.overdueInProgress.length > 0) {
    sections.push(`
      <h2 style="margin:20px 0 10px;font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#fcd34d;">
        Overdue — Still In Progress (${buckets.overdueInProgress.length})
      </h2>
      <p style="margin:0 0 10px;font-size:13px;color:#cbd5e1;">
        The time limit has passed on these ongoing tasks—wrap them up or update their due date.
      </p>
      <ul style="margin:0;padding:0;">${renderTaskListHtml(buckets.overdueInProgress, "#fbbf24", "end", projectNameById)}</ul>
    `);
    textSections.push(
      `OVERDUE — STILL IN PROGRESS (${buckets.overdueInProgress.length}):\n` +
        buckets.overdueInProgress
          .map((t) => `- ${t.title} [${t.priority.toUpperCase()}] (Due ${t.end_date})`)
          .join("\n"),
    );
  }

  if (buckets.teamOverdue.length > 0) {
    sections.push(`
      <h2 style="margin:20px 0 10px;font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#c4b5fd;">
        Overdue on Your Team (${buckets.teamOverdue.length})
      </h2>
      <p style="margin:0 0 10px;font-size:13px;color:#cbd5e1;">
        Tasks you assigned to teammates that have passed their due date.
      </p>
      <ul style="margin:0;padding:0;">${renderTaskListHtml(buckets.teamOverdue, "#a78bfa", "end", projectNameById, true)}</ul>
    `);
    textSections.push(
      `OVERDUE ON YOUR TEAM (${buckets.teamOverdue.length}):\n` +
        buckets.teamOverdue
          .map(
            (t) =>
              `- ${t.title} (${t.assignee_name || t.assignee_email}) [${t.priority.toUpperCase()}] (Due ${t.end_date})`,
          )
          .join("\n"),
    );
  }

  if (buckets.startingToday.length > 0) {
    sections.push(`
      <h2 style="margin:20px 0 10px;font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#60a5fa;">
        Starting Today (${buckets.startingToday.length})
      </h2>
      <p style="margin:0 0 10px;font-size:13px;color:#cbd5e1;">
        You scheduled these tasks to begin today—time to kick them off.
      </p>
      <ul style="margin:0;padding:0;">${renderTaskListHtml(buckets.startingToday, "#60a5fa", "start", projectNameById)}</ul>
    `);
    textSections.push(
      `STARTING TODAY (${buckets.startingToday.length}):\n` +
        buckets.startingToday
          .map((t) => `- ${t.title} [${t.priority.toUpperCase()}] (Starts ${t.start_date})`)
          .join("\n"),
    );
  }

  const htmlContent = `
    <div style="margin:0;padding:24px;background:#0b0d11;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#f1f5f9;">
      <div style="max-width:560px;margin:0 auto;background:#101319;border:1px solid #242a36;border-radius:14px;padding:24px;">
        <div style="font-size:18px;font-weight:700;color:#f1f5f9;margin-bottom:4px;">Slate — Daily Task Digest</div>
        <div style="font-size:13px;color:#94a3b8;margin-bottom:16px;">${totalCount} task${totalCount === 1 ? "" : "s"} need your attention on ${todayISO}</div>
        ${sections.join("")}
        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #242a36;">
          <a href="${APP_URL}" style="display:inline-block;padding:10px 18px;background:#3b82f6;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;border-radius:8px;">
            Open Slate Board
          </a>
        </div>
        <p style="margin:16px 0 0;font-size:12px;color:#64748b;">
          You can pause daily email reminders anytime using the bell icon in the Slate header.
        </p>
      </div>
    </div>
  `;

  const textContent = [
    `Slate — Daily Task Digest (${todayISO})`,
    `${totalCount} task${totalCount === 1 ? "" : "s"} need your attention:`,
    "",
    ...textSections,
    "",
    `Open Slate: ${APP_URL}`,
  ].join("\n\n");

  return { subject, htmlContent, textContent };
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

  const cronSecret = Deno.env.get("CRON_SECRET")?.trim();
  const providedSecret = req.headers.get("x-cron-secret")?.trim() ?? "";

  if (!cronSecret) {
    return jsonResponse({ error: "CRON_SECRET is not configured" }, 500);
  }

  if (!providedSecret || !timingSafeEqual(providedSecret, cronSecret)) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const resendApiKey = Deno.env.get("RESEND_API_KEY")?.trim();
  const resendFromEmail =
    Deno.env.get("RESEND_FROM_EMAIL")?.trim() || "Slate Reminders <onboarding@resend.dev>";
  const brevoApiKey = Deno.env.get("BREVO_API_KEY")?.trim();
  const brevoSenderEmail = Deno.env.get("BREVO_SENDER_EMAIL")?.trim();
  const brevoSenderName = Deno.env.get("BREVO_SENDER_NAME")?.trim() || "Slate Reminders";

  const useResend = Boolean(resendApiKey);
  const useBrevo = !useResend && Boolean(brevoApiKey && brevoSenderEmail);

  if (!useResend && !useBrevo) {
    return jsonResponse(
      {
        error:
          "No email provider configured. Set RESEND_API_KEY or (BREVO_API_KEY + BREVO_SENDER_EMAIL) in Edge Function Secrets.",
      },
      500,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Missing Supabase service credentials" }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Fetch all non-done tasks with pagination (avoids 1,000-row PostgREST cap)
  const tasks: TaskRow[] = [];
  for (let offset = 0; ; offset += TASK_PAGE_SIZE) {
    const { data, error } = await supabase
      .from("tasks")
      .select(
        "id, user_id, project_id, assignee_id, assignee_name, assignee_email, title, notes, start_date, end_date, priority, status, created_at, start_notified_at, overdue_notified_at, overdue_notified_status",
      )
      .neq("status", "done")
      .range(offset, offset + TASK_PAGE_SIZE - 1);

    if (error) {
      return jsonResponse({ error: error.message }, 500);
    }
    if (!data || data.length === 0) break;
    tasks.push(...(data as TaskRow[]));
    if (data.length < TASK_PAGE_SIZE) break;
  }

  // 2. Fetch projects + notification prefs + user directory
  const [{ data: projectRows }, { data: prefs, error: prefsError }] = await Promise.all([
    supabase.from("projects").select("id, name"),
    supabase.from("user_notification_prefs").select("user_id, email_enabled, timezone"),
  ]);

  const projectNameById = new Map<string, string>();
  for (const proj of (projectRows || []) as Array<{ id: string; name: string }>) {
    projectNameById.set(proj.id, proj.name);
  }

  if (prefsError) {
    return jsonResponse({ error: prefsError.message }, 500);
  }

  const prefsByUserId = new Map<string, UserPrefRow>();
  for (const pref of (prefs || []) as UserPrefRow[]) {
    prefsByUserId.set(pref.user_id, pref);
  }

  const emailByUserId = new Map<string, string>();
  const userIdByEmail = new Map<string, string>();
  for (let page = 1; ; page += 1) {
    const { data: usersPage, error: usersErr } = await supabase.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (usersErr) {
      console.error("listUsers error:", usersErr.message);
      break;
    }
    const list = usersPage?.users || [];
    for (const u of list) {
      if (u.email) {
        const clean = u.email.trim().toLowerCase();
        emailByUserId.set(u.id, clean);
        userIdByEmail.set(clean, u.id);
      }
    }
    if (list.length < 1000) break;
  }

  const now = new Date();
  const nowISO = now.toISOString();

  const recipientBuckets = new Map<
    string,
    { recipientEmail: string; todayISO: string; buckets: DigestBuckets }
  >();

  function getOrCreateRecipient(email: string, tz: string) {
    let entry = recipientBuckets.get(email);
    if (!entry) {
      entry = {
        recipientEmail: email,
        todayISO: formatDateInTimezone(now, tz),
        buckets: {
          startingToday: [],
          overdueNotStarted: [],
          overdueInProgress: [],
          teamOverdue: [],
        },
      };
      recipientBuckets.set(email, entry);
    }
    return entry;
  }

  const overdueIntendedCount = new Map<string, number>();
  const overdueTargetStatus = new Map<string, "todo" | "in_progress">();

  for (const task of tasks) {
    const ownerEmail = emailByUserId.get(task.user_id) || null;
    const ownerPref = prefsByUserId.get(task.user_id);
    const collaboratorEmail = task.assignee_email?.trim().toLowerCase() || null;
    const isAssignedToOther = Boolean(collaboratorEmail && collaboratorEmail !== ownerEmail);

    // Primary recipient: collaborator if assigned, otherwise task owner
    const primaryEmail = collaboratorEmail || ownerEmail;
    if (primaryEmail) {
      // Only check prefsByUserId when the recipient actually has an auth.users account;
      // never fall back to task.user_id for an unregistered collaborator.
      const primaryUserId = isAssignedToOther
        ? userIdByEmail.get(primaryEmail) || null
        : task.user_id;
      const primaryPref = primaryUserId ? prefsByUserId.get(primaryUserId) : undefined;
      const primaryEnabled = primaryPref ? primaryPref.email_enabled !== false : true;

      if (primaryEnabled) {
        const primaryTz = primaryPref?.timezone || ownerPref?.timezone || DEFAULT_TIMEZONE;
        const entry = getOrCreateRecipient(primaryEmail, primaryTz);
        const todayISO = entry.todayISO;
        const createdISO = formatDateInTimezone(new Date(task.created_at), primaryTz);
        const isOverdue = Boolean(task.end_date && task.end_date < todayISO);

        if (isOverdue && task.status === "todo" && task.overdue_notified_status !== "todo") {
          entry.buckets.overdueNotStarted.push(task);
          overdueIntendedCount.set(task.id, (overdueIntendedCount.get(task.id) || 0) + 1);
          overdueTargetStatus.set(task.id, "todo");
        } else if (
          isOverdue &&
          task.status === "in_progress" &&
          task.overdue_notified_status !== "in_progress"
        ) {
          entry.buckets.overdueInProgress.push(task);
          overdueIntendedCount.set(task.id, (overdueIntendedCount.get(task.id) || 0) + 1);
          overdueTargetStatus.set(task.id, "in_progress");
        }

        if (
          task.status === "todo" &&
          task.start_date === todayISO &&
          !task.start_notified_at &&
          createdISO < todayISO &&
          !isOverdue
        ) {
          entry.buckets.startingToday.push(task);
        }
      }
    }

    // Boss visibility: if task is assigned to a teammate and overdue, also surface it in the Boss's digest
    if (isAssignedToOther && ownerEmail) {
      const ownerEnabled = ownerPref ? ownerPref.email_enabled !== false : true;
      if (ownerEnabled) {
        const ownerTz = ownerPref?.timezone || DEFAULT_TIMEZONE;
        const bossEntry = getOrCreateRecipient(ownerEmail, ownerTz);
        const isBossOverdue = Boolean(task.end_date && task.end_date < bossEntry.todayISO);
        const needsBossNotice =
          isBossOverdue &&
          ((task.status === "todo" && task.overdue_notified_status !== "todo") ||
            (task.status === "in_progress" && task.overdue_notified_status !== "in_progress"));

        if (needsBossNotice) {
          bossEntry.buckets.teamOverdue.push(task);
          overdueIntendedCount.set(task.id, (overdueIntendedCount.get(task.id) || 0) + 1);
          if (task.status === "todo" || task.status === "in_progress") {
            overdueTargetStatus.set(task.id, task.status);
          }
        }
      }
    }
  }

  // Global daily cap guard (stop at 280 sent today, reserving 20/day for Auth emails)
  const todayStartUTC = `${nowISO.slice(0, 10)}T00:00:00.000Z`;
  const { count: sentTodayCount, error: sentCountErr } = await supabase
    .from("email_logs")
    .select("id", { count: "exact", head: true })
    .eq("status", "sent")
    .gte("created_at", todayStartUTC);

  if (sentCountErr) {
    console.error("Failed to check daily email_logs count:", sentCountErr.message);
  }
  let totalSentToday = sentTodayCount ?? 0;
  let quotaCapReached = false;

  let usersNotified = 0;
  let tasksFlagged = 0;
  let skipped = 0;
  const errors: string[] = [];

  const notifiedStartIds = new Set<string>();
  const overdueSucceededCount = new Map<string, number>();

  for (const { recipientEmail, todayISO, buckets } of recipientBuckets.values()) {
    const totalForUser =
      buckets.startingToday.length +
      buckets.overdueNotStarted.length +
      buckets.overdueInProgress.length +
      buckets.teamOverdue.length;

    if (totalForUser === 0) {
      skipped += 1;
      continue;
    }

    if (totalSentToday >= GLOBAL_DAILY_CAP) {
      quotaCapReached = true;
      skipped += 1;
      continue;
    }

    const { subject, htmlContent, textContent } = buildDigestEmail(
      buckets,
      todayISO,
      projectNameById,
    );

    let sendRes: Response;
    if (useResend) {
      sendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: resendFromEmail,
          to: [recipientEmail],
          subject,
          html: htmlContent,
          text: textContent,
        }),
      });
    } else {
      sendRes = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": brevoApiKey!,
        },
        body: JSON.stringify({
          sender: { name: brevoSenderName, email: brevoSenderEmail! },
          to: [{ email: recipientEmail }],
          subject,
          htmlContent,
          textContent,
        }),
      });
    }

    const providerKey = useResend ? "resend" : "brevo";
    if (!sendRes.ok) {
      const errBody = await sendRes.text();
      const providerName = useResend ? "Resend" : "Brevo";
      const message = `${providerName} error for ${recipientEmail} (${sendRes.status}): ${errBody}`;
      console.error(message);
      errors.push(message);
      await supabase.from("email_logs").insert({
        provider: providerKey,
        kind: "daily_digest",
        recipient_email: recipientEmail,
        subject,
        status: "failed",
        error_message: `${providerName} error (${sendRes.status})`,
      });
      continue;
    }

    await supabase.from("email_logs").insert({
      provider: providerKey,
      kind: "daily_digest",
      recipient_email: recipientEmail,
      subject,
      status: "sent",
    });

    totalSentToday += 1;
    usersNotified += 1;
    tasksFlagged += totalForUser;

    for (const t of buckets.startingToday) notifiedStartIds.add(t.id);
    for (const t of buckets.overdueNotStarted) {
      overdueSucceededCount.set(t.id, (overdueSucceededCount.get(t.id) || 0) + 1);
    }
    for (const t of buckets.overdueInProgress) {
      overdueSucceededCount.set(t.id, (overdueSucceededCount.get(t.id) || 0) + 1);
    }
    for (const t of buckets.teamOverdue) {
      overdueSucceededCount.set(t.id, (overdueSucceededCount.get(t.id) || 0) + 1);
    }
  }

  // Only stamp overdue_notified_status when ALL intended recipients succeeded
  const notifiedOverdueTodoIds = new Set<string>();
  const notifiedOverdueProgressIds = new Set<string>();
  for (const [taskId, intended] of overdueIntendedCount.entries()) {
    if ((overdueSucceededCount.get(taskId) || 0) >= intended) {
      const targetStatus = overdueTargetStatus.get(taskId);
      if (targetStatus === "todo") notifiedOverdueTodoIds.add(taskId);
      else if (targetStatus === "in_progress") notifiedOverdueProgressIds.add(taskId);
    }
  }

  if (notifiedStartIds.size > 0) {
    const { error } = await supabase
      .from("tasks")
      .update({ start_notified_at: nowISO })
      .in("id", Array.from(notifiedStartIds));
    if (error) errors.push(`Failed to update start_notified_at: ${error.message}`);
  }
  if (notifiedOverdueTodoIds.size > 0) {
    const { error } = await supabase
      .from("tasks")
      .update({ overdue_notified_at: nowISO, overdue_notified_status: "todo" })
      .in("id", Array.from(notifiedOverdueTodoIds));
    if (error) errors.push(`Failed to update overdue_notified_at (todo): ${error.message}`);
  }
  if (notifiedOverdueProgressIds.size > 0) {
    const { error } = await supabase
      .from("tasks")
      .update({ overdue_notified_at: nowISO, overdue_notified_status: "in_progress" })
      .in("id", Array.from(notifiedOverdueProgressIds));
    if (error) errors.push(`Failed to update overdue_notified_at (in_progress): ${error.message}`);
  }

  // Prune read notifications older than 30 days (wrapped in try/catch so it never fails the cron)
  try {
    const thirtyDaysAgoIso = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { error: pruneErr } = await supabase
      .from("notifications")
      .delete()
      .not("read_at", "is", null)
      .lt("created_at", thirtyDaysAgoIso);
    if (pruneErr) {
      console.error("Failed to prune old read notifications:", pruneErr.message);
    }
  } catch (pruneEx) {
    console.error("Exception pruning old read notifications:", pruneEx);
  }

  // Sweep orphaned files in `task-attachments` and `avatars` older than 1 hour (best-effort)
  let orphanFilesCleaned = 0;
  try {
    const cutoffMs = now.getTime() - 60 * 60 * 1000;

    // 1. Collect all referenced task image paths
    const referencedTaskPaths = new Set<string>();
    for (let from = 0; ; from += 1000) {
      const { data: taskRows, error: tErr } = await supabase
        .from("tasks")
        .select("images")
        .range(from, from + 999);
      if (tErr) break;
      const rows = taskRows || [];
      for (const row of rows) {
        if (Array.isArray(row.images)) {
          for (const img of row.images) {
            const p =
              typeof img === "string"
                ? img
                : img && typeof img === "object" && typeof (img as Record<string, unknown>).path === "string"
                  ? String((img as Record<string, unknown>).path)
                  : "";
            if (p.trim()) referencedTaskPaths.add(p.trim());
          }
        }
      }
      if (rows.length < 1000) break;
    }

    const orphanAttachments: string[] = [];
    const { data: taskFolders } = await supabase.storage
      .from("task-attachments")
      .list("", { limit: 1000 });
    for (const folder of taskFolders || []) {
      if (!folder?.name) continue;
      if (folder.id !== null) {
        const createdMs = Date.parse(folder.created_at || "");
        if (!referencedTaskPaths.has(folder.name) && Number.isFinite(createdMs) && createdMs < cutoffMs) {
          orphanAttachments.push(folder.name);
        }
        continue;
      }
      const { data: files } = await supabase.storage
        .from("task-attachments")
        .list(folder.name, { limit: 1000 });
      for (const file of files || []) {
        if (!file?.name || file.id === null) continue;
        const fullPath = `${folder.name}/${file.name}`;
        const createdMs = Date.parse(file.created_at || "");
        if (!referencedTaskPaths.has(fullPath) && Number.isFinite(createdMs) && createdMs < cutoffMs) {
          orphanAttachments.push(fullPath);
        }
      }
    }
    for (let i = 0; i < orphanAttachments.length; i += 100) {
      const batch = orphanAttachments.slice(i, i + 100);
      const { error: rmErr } = await supabase.storage.from("task-attachments").remove(batch);
      if (!rmErr) orphanFilesCleaned += batch.length;
    }

    // 2. Clean orphaned avatars whose user_profile has no avatar_url or no longer exists
    const activeAvatarUsers = new Set<string>();
    const { data: profileRows } = await supabase
      .from("user_profiles")
      .select("user_id, avatar_url");
    for (const p of profileRows || []) {
      if (p.user_id && p.avatar_url) activeAvatarUsers.add(p.user_id);
    }

    const orphanAvatars: string[] = [];
    const { data: avatarFolders } = await supabase.storage
      .from("avatars")
      .list("", { limit: 1000 });
    for (const folder of avatarFolders || []) {
      if (!folder?.name || folder.id !== null) continue;
      if (activeAvatarUsers.has(folder.name)) continue;
      const { data: files } = await supabase.storage
        .from("avatars")
        .list(folder.name, { limit: 100 });
      for (const file of files || []) {
        if (!file?.name || file.id === null) continue;
        const createdMs = Date.parse(file.created_at || "");
        if (Number.isFinite(createdMs) && createdMs < cutoffMs) {
          orphanAvatars.push(`${folder.name}/${file.name}`);
        }
      }
    }
    for (let i = 0; i < orphanAvatars.length; i += 100) {
      const batch = orphanAvatars.slice(i, i + 100);
      const { error: rmErr } = await supabase.storage.from("avatars").remove(batch);
      if (!rmErr) orphanFilesCleaned += batch.length;
    }
  } catch (sweepEx) {
    console.error("Exception sweeping orphaned storage files:", sweepEx);
  }

  return jsonResponse(
    {
      ok: errors.length === 0,
      provider: useResend ? "resend" : "brevo",
      usersNotified,
      tasksFlagged,
      skipped,
      quotaCapReached,
      orphanFilesCleaned,
      errors,
    },
    errors.length === 0 ? 200 : 502,
  );
});
