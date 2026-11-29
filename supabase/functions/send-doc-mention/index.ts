// send-doc-mention: emails the people tagged (@) in a document comment, with the comment and a link straight to it.
// Uses the same secrets as send-ticket: RESEND_API_KEY and TICKET_FROM.
// Called by the app with { comment } right after the comment's author saves it. Each comment is emailed once.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
function secretKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) { try { const v = Object.values(JSON.parse(raw))[0]; if (typeof v === "string") return v; } catch { /* fall through */ } }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const key = Deno.env.get("RESEND_API_KEY"), from = Deno.env.get("TICKET_FROM");
  if (!key || !from) return json({ sent: 0, reason: "email not set up" });
  const { comment } = await req.json().catch(() => ({}));
  if (!Number.isInteger(comment)) return json({ error: "bad comment" }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), { auth: { persistSession: false } });
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(jwt);
  if (!who.user) return json({ error: "sign in first" }, 401);

  const { data: c } = await admin.from("doc_comments").select("id, document_id, user_id, body, quote, page, mentions, mention_emailed_at").eq("id", comment).maybeSingle();
  if (!c) return json({ error: "not found" }, 404);
  if (c.user_id !== who.user.id) return json({ error: "not allowed" }, 403);
  if (c.mention_emailed_at || !c.mentions?.length) return json({ sent: 0 });
  // claim the comment first, so a double tap never sends two emails
  const { data: claimed } = await admin.from("doc_comments").update({ mention_emailed_at: new Date().toISOString() })
    .eq("id", c.id).is("mention_emailed_at", null).select("id");
  if (!claimed?.length) return json({ sent: 0 });

  const { data: d } = await admin.from("documents").select("id, name").eq("id", c.document_id).maybeSingle();
  const { data: author } = await admin.from("profiles").select("full_name").eq("id", c.user_id).maybeSingle();
  const name = author?.full_name || "Someone at BCIL Foundation";
  const link = `https://live.bcilfoundation.org/doc/${c.document_id}?c=${c.id}`;
  const docName = d?.name ?? "a document";

  let sent = 0; const failed: string[] = [];
  for (const uid of c.mentions as string[]) {
    const { data: u } = await admin.auth.admin.getUserById(uid);
    const email = u?.user?.email; if (!email) continue;
    const { data: p } = await admin.from("profiles").select("full_name").eq("id", uid).maybeSingle();
    const first = (p?.full_name ?? "").split(" ")[0] || "there";
    const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#13294b">
      <p>Hi ${esc(first)},</p>
      <p><b>${esc(name)}</b> tagged you in a comment on <b>${esc(docName)}</b>${c.page ? ` (page ${c.page})` : ""}.</p>
      ${c.quote ? `<blockquote style="margin:0 0 10px;padding:6px 12px;border-left:3px solid #f5b301;color:#5b6b85">“${esc(c.quote)}”</blockquote>` : ""}
      <div style="background:#f3f6fb;border-radius:10px;padding:12px 14px;white-space:pre-wrap">${esc(c.body)}</div>
      <p style="margin-top:18px"><a href="${link}" style="display:inline-block;background:#1e3f78;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Open the document</a></p>
      <p style="color:#5b6b85;font-size:13px">Sign in to the BCIL Foundation app to read the document and reply to the comment.</p>
      <p>BCIL Foundation · Grooming Generational Leaders</p></div>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [email], subject: `${name} tagged you on ${docName}`, html }),
    });
    if (res.ok) sent++; else failed.push(uid);
  }
  return json({ sent, failed: failed.length });
});
