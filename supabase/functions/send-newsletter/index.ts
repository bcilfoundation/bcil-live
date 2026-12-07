// send-newsletter: emails a newsletter issue (from public.newsletters) to every member with an email address,
// through Resend. Records each email in public.newsletter_sends, so running it again only reaches people who
// haven't had that issue yet. Only admins can call it. Body: { issue: "2026-12", test?: true }
// (test sends only to the admin who calls it and records nothing). Uses RESEND_API_KEY and TICKET_FROM.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
function secretKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) { try { const v = Object.values(JSON.parse(raw))[0]; if (typeof v === "string") return v; } catch { /* fall through */ } }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const key = Deno.env.get("RESEND_API_KEY"), from = Deno.env.get("TICKET_FROM");
  if (!key || !from) return json({ sent: 0, reason: "email not set up" });
  const { issue, test } = await req.json().catch(() => ({}));
  if (!/^\d{4}-\d{2}(-[a-z0-9-]+)?$/.test(issue ?? "")) return json({ error: "bad issue" }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), { auth: { persistSession: false } });
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(jwt);
  if (!who.user) return json({ error: "sign in first" }, 401);
  const { data: me } = await admin.from("profiles").select("role").eq("id", who.user.id).maybeSingle();
  if (me?.role !== "admin") return json({ error: "not allowed" }, 403);

  const { data: n } = await admin.from("newsletters").select("subject, html").eq("issue", issue).maybeSingle();
  if (!n) return json({ error: "issue not found" }, 404);
  const fromName = from.includes("<") ? `BCIL Foundation <${from.split("<")[1]}` : `BCIL Foundation <${from}>`;

  // Everyone to email
  let emails: string[] = [];
  if (test) emails = [who.user.email!];
  else {
    for (let page = 1; page < 50; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return json({ error: error.message }, 500);
      emails.push(...data.users.filter((u) => u.email && !u.banned_until).map((u) => u.email!.toLowerCase()));
      if (data.users.length < 1000) break;
    }
    emails = [...new Set(emails)];
    const { data: done } = await admin.from("newsletter_sends").select("email").eq("issue", issue);
    const had = new Set((done ?? []).map((d) => d.email));
    emails = emails.filter((e) => !had.has(e));
  }
  if (!emails.length) return json({ sent: 0, left: 0 });

  let sent = 0; const failed: string[] = [];
  for (let i = 0; i < emails.length; i += 100) {
    const chunk = emails.slice(i, i + 100);
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(chunk.map((to) => ({ from: fromName, to: [to], subject: test ? `[Test] ${n.subject}` : n.subject, html: n.html }))),
    });
    if (res.ok) {
      sent += chunk.length;
      if (!test) await admin.from("newsletter_sends").upsert(chunk.map((email) => ({ issue, email })), { onConflict: "issue,email" });
    } else failed.push(`${chunk.length} emails: ${(await res.text()).slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, 600));
  }
  return json({ sent, failed });
});
