import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const DEFAULT_TIMEZONE = "Asia/Dhaka";
const APP_URL = Deno.env.get("SLATE_APP_URL") || "https://slate-pi-five.vercel.app";

interface TaskRow {
  id: string;
  user_id: string;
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

function renderTaskListHtml(tasks: TaskRow[], accentColor: string, dateKind: "start" | "end"): string {
  return tasks
    .map((task) => {
      const priorityLabel = task.priority.toUpperCase();
      const dateStr = dateKind === "start" ? task.start_date : task.end_date;
      const dateText = dateStr
        ? dateKind === "start"
          ? `Starts ${dateStr}`
          : `Due ${dateStr}`
        : "";
      return `
        <li style="margin:0 0 10px 0;padding:12px 14px;background:#171b24;border:1px solid #242a36;border-left:3px solid ${accentColor};border-radius:8px;list-style:none;">
          <div style="font-size:15px;font-weight:600;color:#f1f5f9;margin-bottom:4px;">${escapeHtml(task.title)}</div>
          <div style="font-size:12px;color:#94a3b8;">
            <span style="display:inline-block;padding:2px 7px;border-radius:999px;background:#1d222d;color:#cbd5e1;font-weight:600;margin-right:8px;">${priorityLabel}</span>
            ${escapeHtml(dateText)}
          </div>
        </li>
      `;
    })
    .join("");
}

function buildDigestEmail(buckets: DigestBuckets, todayISO: string) {
  const totalCount =
    buckets.startingToday.length +
    buckets.overdueNotStarted.length +
    buckets.overdueInProgress.length;

  const subjectParts: string[] = [];
  const overdueTotal = buckets.overdueNotStarted.length + buckets.overdueInProgress.length;
  if (overdueTotal > 0) subjectParts.push(`${overdueTotal} overdue`);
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
      <ul style="margin:0;padding:0;">${renderTaskListHtml(buckets.overdueNotStarted, "#f87171", "end")}</ul>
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
      <ul style="margin:0;padding:0;">${renderTaskListHtml(buckets.overdueInProgress, "#fbbf24", "end")}</ul>
    `);
    textSections.push(
      `OVERDUE — STILL IN PROGRESS (${buckets.overdueInProgress.length}):\n` +
        buckets.overdueInProgress
          .map((t) => `- ${t.title} [${t.priority.toUpperCase()}] (Due ${t.end_date})`)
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
      <ul style="margin:0;padding:0;">${renderTaskListHtml(buckets.startingToday, "#60a5fa", "start")}</ul>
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
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const cronSecret = Deno.env.get("CRON_SECRET")?.trim();
  const providedSecret = req.headers.get("x-cron-secret")?.trim() ?? "";

  if (!cronSecret) {
    return new Response(JSON.stringify({ error: "CRON_SECRET is not configured" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!providedSecret || !timingSafeEqual(providedSecret, cronSecret)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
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
    return new Response(
      JSON.stringify({
        error:
          "No email provider configured. Set RESEND_API_KEY or (BREVO_API_KEY + BREVO_SENDER_EMAIL) in Edge Function Secrets.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Missing Supabase service credentials" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [{ data: tasks, error: tasksError }, { data: prefs, error: prefsError }] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, user_id, assignee_id, assignee_name, assignee_email, title, notes, start_date, end_date, priority, status, created_at, start_notified_at, overdue_notified_at, overdue_notified_status",
      )
      .neq("status", "done"),
    supabase.from("user_notification_prefs").select("user_id, email_enabled, timezone"),
  ]);

  if (tasksError) {
    return new Response(JSON.stringify({ error: tasksError.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (prefsError) {
    return new Response(JSON.stringify({ error: prefsError.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const prefsMap = new Map<string, UserPrefRow>();
  for (const pref of (prefs || []) as UserPrefRow[]) {
    prefsMap.set(pref.user_id, pref);
  }

  const now = new Date();
  const nowISO = now.toISOString();
  const ownerEmailCache = new Map<string, string | null>();
  const recipientBuckets = new Map<
    string,
    { recipientEmail: string; todayISO: string; buckets: DigestBuckets }
  >();

  async function resolveOwnerEmail(ownerId: string): Promise<string | null> {
    if (ownerEmailCache.has(ownerId)) {
      return ownerEmailCache.get(ownerId) ?? null;
    }
    const { data, error } = await supabase.auth.admin.getUserById(ownerId);
    const email = !error && data?.user?.email ? data.user.email.trim().toLowerCase() : null;
    ownerEmailCache.set(ownerId, email);
    return email;
  }

  for (const task of (tasks || []) as TaskRow[]) {
    const ownerPref = prefsMap.get(task.assignee_id || task.user_id);
    // Respect owner's pause toggle for their own unassigned tasks
    if (!task.assignee_email && ownerPref && ownerPref.email_enabled === false) continue;

    const collaboratorEmail = task.assignee_email?.trim().toLowerCase() || null;
    const recipientEmail = collaboratorEmail || (await resolveOwnerEmail(task.user_id));
    if (!recipientEmail) continue;

    const tz = ownerPref?.timezone || DEFAULT_TIMEZONE;
    const todayISO = formatDateInTimezone(now, tz);
    const createdISO = formatDateInTimezone(new Date(task.created_at), tz);

    let entry = recipientBuckets.get(recipientEmail);
    if (!entry) {
      entry = {
        recipientEmail,
        todayISO,
        buckets: {
          startingToday: [],
          overdueNotStarted: [],
          overdueInProgress: [],
        },
      };
      recipientBuckets.set(recipientEmail, entry);
    }

    const isOverdue = Boolean(task.end_date && task.end_date < todayISO);

    if (isOverdue && task.status === "todo" && task.overdue_notified_status !== "todo") {
      entry.buckets.overdueNotStarted.push(task);
    } else if (
      isOverdue &&
      task.status === "in_progress" &&
      task.overdue_notified_status !== "in_progress"
    ) {
      entry.buckets.overdueInProgress.push(task);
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

  let usersNotified = 0;
  let tasksFlagged = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const { recipientEmail, todayISO, buckets } of recipientBuckets.values()) {
    const totalForUser =
      buckets.startingToday.length +
      buckets.overdueNotStarted.length +
      buckets.overdueInProgress.length;

    if (totalForUser === 0) {
      skipped += 1;
      continue;
    }

    const { subject, htmlContent, textContent } = buildDigestEmail(buckets, todayISO);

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

    if (!sendRes.ok) {
      const errBody = await sendRes.text();
      const providerName = useResend ? "Resend" : "Brevo";
      const message = `${providerName} error for ${recipientEmail} (${sendRes.status}): ${errBody}`;
      console.error(message);
      errors.push(message);
      continue;
    }

    usersNotified += 1;
    tasksFlagged += totalForUser;

    if (buckets.startingToday.length > 0) {
      const ids = buckets.startingToday.map((t) => t.id);
      await supabase.from("tasks").update({ start_notified_at: nowISO }).in("id", ids);
    }
    if (buckets.overdueNotStarted.length > 0) {
      const ids = buckets.overdueNotStarted.map((t) => t.id);
      await supabase
        .from("tasks")
        .update({ overdue_notified_at: nowISO, overdue_notified_status: "todo" })
        .in("id", ids);
    }
    if (buckets.overdueInProgress.length > 0) {
      const ids = buckets.overdueInProgress.map((t) => t.id);
      await supabase
        .from("tasks")
        .update({ overdue_notified_at: nowISO, overdue_notified_status: "in_progress" })
        .in("id", ids);
    }
  }

  return new Response(
    JSON.stringify({
      ok: errors.length === 0,
      provider: useResend ? "resend" : "brevo",
      usersNotified,
      tasksFlagged,
      skipped,
      errors,
    }),
    {
      status: errors.length === 0 ? 200 : 502,
      headers: { "Content-Type": "application/json" },
    },
  );
});
