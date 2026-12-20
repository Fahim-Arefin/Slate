import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const APP_URL = (Deno.env.get("SLATE_APP_URL") || "https://slate-pi-five.vercel.app").replace(/\/+$/, "");
const ASSIGN_COOLDOWN_MS = 60_000;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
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

  // Verify the caller's JWT
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  let body: { taskId?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const taskId = typeof body.taskId === "string" ? body.taskId.trim() : "";
  if (!taskId) {
    return jsonResponse({ error: "taskId is required" }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: task, error: taskError } = await adminClient
    .from("tasks")
    .select(
      "id, user_id, project_id, title, notes, start_date, end_date, priority, status, assignee_name, assignee_email, assigned_notified_at",
    )
    .eq("id", taskId)
    .single();

  if (taskError || !task) {
    return jsonResponse({ error: "Task not found" }, 404);
  }

  if (task.user_id !== user.id) {
    return jsonResponse({ error: "Only the task owner can send assignment notifications" }, 403);
  }

  const recipientEmail =
    typeof task.assignee_email === "string" ? task.assignee_email.trim().toLowerCase() : "";
  if (!recipientEmail) {
    return jsonResponse({ ok: true, skipped: true, reason: "Task has no assignee email" });
  }

  // Never send assignment emails to yourself
  if (user.email && recipientEmail === user.email.trim().toLowerCase()) {
    return jsonResponse({ ok: true, skipped: true, reason: "Self-assignment skipped" });
  }

  // Cooldown guard to prevent quota burn / duplicate sends
  if (task.assigned_notified_at) {
    const lastSentMs = Date.parse(task.assigned_notified_at);
    if (!Number.isNaN(lastSentMs) && Date.now() - lastSentMs < ASSIGN_COOLDOWN_MS) {
      return jsonResponse({
        ok: true,
        skipped: true,
        reason: "Assignment notification recently sent (cooldown active)",
      });
    }
  }

  const resendApiKey = Deno.env.get("RESEND_API_KEY")?.trim();
  const resendFromEmail =
    Deno.env.get("RESEND_FROM_EMAIL")?.trim() || "Slate Reminders <onboarding@resend.dev>";
  const brevoApiKey = Deno.env.get("BREVO_API_KEY")?.trim();
  const brevoSenderEmail = Deno.env.get("BREVO_SENDER_EMAIL")?.trim();
  const brevoSenderName = Deno.env.get("BREVO_SENDER_NAME")?.trim() || "Slate";

  const useResend = Boolean(resendApiKey);
  const useBrevo = !useResend && Boolean(brevoApiKey && brevoSenderEmail);

  if (!useResend && !useBrevo) {
    return jsonResponse({ error: "No email provider configured" }, 500);
  }

  let projectName = "";
  if (task.project_id) {
    const { data: proj } = await adminClient
      .from("projects")
      .select("name")
      .eq("id", task.project_id)
      .maybeSingle();
    projectName = proj?.name?.trim() || "";
  }

  const assigneeLabel = task.assignee_name?.trim() || recipientEmail;
  const assignerEmail = user.email || "a teammate";
  const priorityLabel = String(task.priority || "medium").toUpperCase();
  const dateBits: string[] = [];
  if (task.start_date) dateBits.push(`Start: ${task.start_date}`);
  if (task.end_date) dateBits.push(`Due: ${task.end_date}`);
  const scheduleText = dateBits.length > 0 ? dateBits.join(" · ") : "No dates set";
  const taskUrl = `${APP_URL}/?task=${encodeURIComponent(task.id)}`;

  const subject = projectName
    ? `Slate [${projectName}]: You were assigned "${task.title}"`
    : `Slate: You were assigned "${task.title}"`;
  const projectBadgeHtml = projectName
    ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#1e293b;color:#93c5fd;font-weight:600;margin-right:8px;">${escapeHtml(projectName)}</span>`
    : "";
  const notesHtml = task.notes?.trim()
    ? `<p style="margin:12px 0 0;padding:10px 12px;background:#101319;border-radius:6px;font-size:13px;color:#cbd5e1;white-space:pre-wrap;">${escapeHtml(task.notes.trim())}</p>`
    : "";

  const htmlContent = `
    <div style="margin:0;padding:24px;background:#0b0d11;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#f1f5f9;">
      <div style="max-width:560px;margin:0 auto;background:#101319;border:1px solid #242a36;border-radius:14px;padding:24px;">
        <div style="font-size:18px;font-weight:700;color:#f1f5f9;margin-bottom:4px;">New Task Assigned on Slate</div>
        <p style="margin:0 0 18px;font-size:13px;color:#94a3b8;">
          Hi ${escapeHtml(assigneeLabel)}, <strong>${escapeHtml(assignerEmail)}</strong> assigned a task to you.
        </p>
        <div style="padding:14px 16px;background:#171b24;border:1px solid #242a36;border-left:3px solid #60a5fa;border-radius:10px;">
          <div style="font-size:16px;font-weight:600;color:#f1f5f9;margin-bottom:6px;">${escapeHtml(task.title)}</div>
          <div style="font-size:12px;color:#94a3b8;">
            ${projectBadgeHtml}
            <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#1d222d;color:#cbd5e1;font-weight:600;margin-right:8px;">${priorityLabel}</span>
            ${escapeHtml(scheduleText)}
          </div>
          ${notesHtml}
        </div>
        <div style="margin-top:22px;">
          <a href="${taskUrl}" style="display:inline-block;padding:10px 18px;background:#3b82f6;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;border-radius:8px;">
            Open Task in Slate
          </a>
        </div>
        <p style="margin:16px 0 0;font-size:12px;color:#64748b;">
          Sign in on Slate with <strong>${escapeHtml(recipientEmail)}</strong> to view this task, update its status, or leave a collaborator note.
        </p>
      </div>
    </div>
  `;

  const textContent = [
    `Hi ${assigneeLabel},`,
    `${assignerEmail} assigned you a task on Slate:`,
    "",
    `Task: ${task.title}`,
    `Priority: ${priorityLabel}`,
    `Schedule: ${scheduleText}`,
    task.notes?.trim() ? `Notes: ${task.notes.trim()}` : "",
    "",
    `Open Task: ${taskUrl} (sign in with ${recipientEmail}).`,
  ]
    .filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""))
    .join("\n");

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
        to: [{ email: recipientEmail, name: assigneeLabel }],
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
    console.error(`${providerName} assignment email error (${sendRes.status}): ${errBody}`);
    await adminClient.from("email_logs").insert({
      provider: providerKey,
      kind: "task_assigned",
      recipient_email: recipientEmail,
      subject,
      status: "failed",
      error_message: `${providerName} error (${sendRes.status})`,
    });
    return jsonResponse(
      { ok: false, provider: providerKey, error: `${providerName} error (${sendRes.status})` },
      502,
    );
  }

  await adminClient.from("email_logs").insert({
    provider: providerKey,
    kind: "task_assigned",
    recipient_email: recipientEmail,
    subject,
    status: "sent",
  });

  const { error: stampError } = await adminClient
    .from("tasks")
    .update({ assigned_notified_at: new Date().toISOString() })
    .eq("id", task.id);

  if (stampError) {
    console.error("Failed to stamp assigned_notified_at:", stampError.message);
  }

  return jsonResponse({ ok: true, provider: providerKey, to: recipientEmail });
});
