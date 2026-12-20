import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const APP_URL = (Deno.env.get("SLATE_APP_URL") || "https://slate-pi-five.vercel.app").replace(/\/+$/, "");
const COMPLETED_COOLDOWN_MS = 5 * 60_000;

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
      "id, user_id, project_id, title, collaborator_note, priority, status, assignee_name, assignee_email, completed_notified_at",
    )
    .eq("id", taskId)
    .single();

  if (taskError || !task) {
    return jsonResponse({ error: "Task not found" }, 404);
  }

  // Only fire when a collaborator (not the owner) completes an assigned task
  if (task.user_id === user.id) {
    return jsonResponse({ ok: true, skipped: true, reason: "Owner completed own task" });
  }

  const callerEmail = (user.email || "").trim().toLowerCase();
  const assigneeEmail = (task.assignee_email || "").trim().toLowerCase();
  if (!callerEmail || !assigneeEmail || callerEmail !== assigneeEmail) {
    return jsonResponse({ error: "Only the assigned collaborator can send completion notifications" }, 403);
  }

  if (task.status !== "done") {
    return jsonResponse({ ok: true, skipped: true, reason: "Task is not marked Done" });
  }

  if (task.completed_notified_at) {
    const lastSentMs = Date.parse(task.completed_notified_at);
    if (!Number.isNaN(lastSentMs) && Date.now() - lastSentMs < COMPLETED_COOLDOWN_MS) {
      return jsonResponse({
        ok: true,
        skipped: true,
        reason: "Completion notification recently sent (cooldown active)",
      });
    }
  }

  const { data: ownerData, error: ownerError } = await adminClient.auth.admin.getUserById(task.user_id);
  const ownerEmail = !ownerError && ownerData?.user?.email ? ownerData.user.email.trim().toLowerCase() : "";
  if (!ownerEmail) {
    return jsonResponse({ ok: true, skipped: true, reason: "Task owner email not found" });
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

  const collaboratorLabel = task.assignee_name?.trim() || callerEmail;
  const collaboratorNote = typeof task.collaborator_note === "string" ? task.collaborator_note.trim() : "";
  const taskUrl = `${APP_URL}/?task=${encodeURIComponent(task.id)}`;
  const subject = projectName
    ? `Slate [${projectName}]: ${collaboratorLabel} completed "${task.title}"`
    : `Slate: ${collaboratorLabel} completed "${task.title}"`;
  const projectBadgeHtml = projectName
    ? `<div style="margin-bottom:6px;"><span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#1e293b;color:#93c5fd;font-size:11px;font-weight:600;">${escapeHtml(projectName)}</span></div>`
    : "";

  const noteHtml = collaboratorNote
    ? `<div style="margin-top:12px;padding:10px 12px;background:#101319;border-radius:6px;font-size:13px;color:#cbd5e1;white-space:pre-wrap;"><strong style="color:#e2e8f0;display:block;margin-bottom:4px;">Collaborator Note:</strong>${escapeHtml(collaboratorNote)}</div>`
    : "";

  const htmlContent = `
    <div style="margin:0;padding:24px;background:#0b0d11;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#f1f5f9;">
      <div style="max-width:560px;margin:0 auto;background:#101319;border:1px solid #242a36;border-radius:14px;padding:24px;">
        <div style="font-size:18px;font-weight:700;color:#6ee7b7;margin-bottom:4px;">Task Completed on Slate</div>
        <p style="margin:0 0 18px;font-size:13px;color:#94a3b8;">
          <strong>${escapeHtml(collaboratorLabel)}</strong> (${escapeHtml(callerEmail)}) marked your assigned task as <strong>Done</strong>.
        </p>
        <div style="padding:14px 16px;background:#171b24;border:1px solid #242a36;border-left:3px solid #34d399;border-radius:10px;">
          ${projectBadgeHtml}
          <div style="font-size:16px;font-weight:600;color:#f1f5f9;">${escapeHtml(task.title)}</div>
          ${noteHtml}
        </div>
        <div style="margin-top:22px;">
          <a href="${taskUrl}" style="display:inline-block;padding:10px 18px;background:#10b981;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;border-radius:8px;">
            Review Task in Slate
          </a>
        </div>
      </div>
    </div>
  `;

  const textContent = [
    `${collaboratorLabel} (${callerEmail}) marked your task as Done on Slate:`,
    "",
    `Task: ${task.title}`,
    collaboratorNote ? `Collaborator Note: ${collaboratorNote}` : "",
    "",
    `Review Task: ${taskUrl}`,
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
        to: [ownerEmail],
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
        to: [{ email: ownerEmail }],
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
    console.error(`${providerName} completion email error (${sendRes.status}): ${errBody}`);
    await adminClient.from("email_logs").insert({
      provider: providerKey,
      kind: "task_completed",
      recipient_email: ownerEmail,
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
    kind: "task_completed",
    recipient_email: ownerEmail,
    subject,
    status: "sent",
  });

  const { error: stampError } = await adminClient
    .from("tasks")
    .update({ completed_notified_at: new Date().toISOString() })
    .eq("id", task.id);

  if (stampError) {
    console.error("Failed to stamp completed_notified_at:", stampError.message);
  }

  return jsonResponse({ ok: true, provider: providerKey, to: ownerEmail });
});
