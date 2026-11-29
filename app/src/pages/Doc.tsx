// Review a document and comment on it, like comments in Google Docs.
// PDFs, pictures and Word files open inside the app; tap a spot (or select text in a Word file) to pin a comment there.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import Avatar from "../components/Avatar";
import { openPdf, renderPage, renderText, type OpenPdf } from "../lib/pdf";
import { downloadWithComments } from "../lib/docExport";
import { useLive, type Session } from "../lib/LiveContext";
import type { ICameraVideoTrack, ILocalVideoTrack, IRemoteVideoTrack } from "agora-rtc-sdk-ng";

type DocRow = { id: number; owner_id: string | null; path: string; name: string; context: string; ref_id: number | null; created_at: string; root_id?: number | null; version?: number; uploaded_by?: string | null };
type Ver = { id: number; version: number; name: string; created_at: string; uploaded_by: string | null; path?: string; uploader?: string };
type Comment = { id: number; document_id: number; user_id: string; parent_id: number | null; page: number | null; x: number | null; y: number | null; quote: string | null;
  body: string; resolved: boolean; created_at: string; profiles?: { full_name: string; avatar_url: string | null } | null };
type Person = { id: string; full_name: string; avatar_url: string | null };
type Draft = { page: number | null; x: number | null; y: number | null; quote: string | null };

const kindOf = (name: string) => {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return ext === "pdf" ? "pdf" : /^(jpe?g|png|webp|gif|heic)$/.test(ext) ? "image" : ext === "docx" ? "docx" : "other";
};
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const BACK: Record<string, [string, string]> = { meeting: ["/meet", "Meet Solomon"], mentorship: ["/mentorship", "Mentorship"], form: ["/admin?tab=Forms", "Forms"] };

export default function Doc() {
  const { id } = useParams();
  const { session, isStaff, profile } = useAuth();
  const L = useLive();
  const me = session!.user.id;
  const nav = useNavigate();
  const [doc, setDoc] = useState<DocRow | null>(null);
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const [comments, setComments] = useState<Comment[]>([]);
  const [pinMode, setPinMode] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [text, setText] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [busy, setBusy] = useState(false);
  // reviewing together on a call
  const [other, setOther] = useState<{ id: string; name: string } | null>(null);
  const [docCall, setDocCall] = useState<Session | null>(null);
  const [calling, setCalling] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [versions, setVersions] = useState<Ver[]>([]);
  const [uploading, setUploading] = useState(false);
  const canCall = isStaff || profile?.role === "mentor";
  // people who can be tagged with @ (everyone who can open this document)
  const [people, setPeople] = useState<Person[]>([]);
  useEffect(() => {
    if (!doc) return;
    supabase.rpc("doc_people", { p_doc: doc.id }).then(({ data, error }) => { if (!error) setPeople((data ?? []) as Person[]); });
  }, [doc]);
  // opened from a notification or email: go to that comment
  const [params] = useSearchParams();
  const goTo = Number(params.get("c")) || null;
  const went = useRef(false);
  useEffect(() => {
    if (!goTo || went.current || !comments.length) return;
    const c = comments.find((x) => x.id === goTo); if (!c) return;
    went.current = true;
    const tid = c.parent_id ?? c.id;
    setActive(tid); if (comments.find((x) => x.id === tid)?.resolved) setShowResolved(true);
    setTimeout(() => document.getElementById(`thread-${tid}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 400);
  }, [goTo, comments]);
  const topic = `/doc/${id}`;
  const inCall = L.joined && L.live?.topic === topic;

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("documents").select("*").eq("id", Number(id)).maybeSingle();
      if (error || !data) { setErr("This document isn't available, or you don't have access to it."); return; }
      setDoc(data as DocRow);
      const s = await supabase.storage.from("form-files").createSignedUrl((data as DocRow).path, 3600);
      if (s.error || !s.data) setErr("Could not open the file. Try again in a moment."); else setUrl(s.data.signedUrl);
    })();
    const load = () => supabase.from("doc_comments").select("*, profiles(full_name, avatar_url)").eq("document_id", Number(id)).order("created_at")
      .then(({ data }) => setComments((data ?? []) as unknown as Comment[]));
    load();
    const ch = supabase.channel(`doc:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "doc_comments", filter: `document_id=eq.${id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]);

  // all versions of this document (the original and any revised uploads)
  useEffect(() => {
    if (!doc) return;
    const root = doc.root_id ?? doc.id;
    supabase.from("documents").select("id, version, name, created_at, uploaded_by, path").or(`id.eq.${root},root_id.eq.${root}`).order("version")
      .then(async ({ data, error }) => {
        const vs = error ? [] : (data ?? []) as Ver[];
        const ids = [...new Set(vs.map((v) => v.uploaded_by).filter(Boolean))] as string[];
        if (ids.length) {
          const { data: ps } = await supabase.from("profiles").select("id, full_name").in("id", ids);
          const nm = new Map(((ps ?? []) as { id: string; full_name: string }[]).map((x) => [x.id, x.full_name]));
          vs.forEach((v) => { v.uploader = v.uploaded_by ? nm.get(v.uploaded_by) : undefined; });
        }
        setVersions(vs);
      });
  }, [doc?.id]);
  async function downloadVersion(v: Ver) {
    if (!v.path) return;
    const sgn = await supabase.storage.from("form-files").createSignedUrl(v.path, 600, { download: v.name });
    if (sgn.error || !sgn.data) { setErr("Could not download the file. Try again in a moment."); return; }
    window.location.href = sgn.data.signedUrl;
  }
  async function uploadRevision(file?: File) {
    if (!file || !doc) return;
    setErr("");
    if (file.size > 10 * 1024 * 1024) { setErr("That file is over 10 MB."); return; }
    setUploading(true);
    try {
      const path = `${me}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_").slice(-80)}`;
      const up = await supabase.storage.from("form-files").upload(path, file, { contentType: file.type || undefined });
      if (up.error) throw new Error(/mime|type/i.test(up.error.message) ? "Please upload a PDF, Word file (.docx) or a picture." : "Upload failed. Check your connection and try again.");
      const { data, error } = await supabase.rpc("add_doc_version", { p_doc: doc.id, p_path: path, p_name: file.name });
      if (error || !data) throw new Error(/function|does not exist/i.test(error?.message ?? "") ? "Revised versions aren't switched on yet." : error?.message ?? "Could not save the new version.");
      nav(`/doc/${data}`);
    } catch (e) { setErr((e as Error).message); } finally { setUploading(false); }
  }

  // who to call: the mentorship partner, or the person who sent the document
  useEffect(() => {
    if (!doc) return;
    (async () => {
      let oid: string | null = null;
      if (doc.context === "mentorship" && doc.ref_id) {
        const { data } = await supabase.from("mentorships").select("mentor_id, mentee_id").eq("id", doc.ref_id).maybeSingle();
        if (data) oid = data.mentor_id === me ? data.mentee_id : data.mentor_id;
      } else if (doc.owner_id && doc.owner_id !== me) oid = doc.owner_id;
      if (!oid) return;
      const { data: p } = await supabase.from("profiles").select("full_name").eq("id", oid).maybeSingle();
      setOther({ id: oid, name: p?.full_name ?? "them" });
    })();
  }, [doc?.id]);
  // is there a call about this document right now?
  useEffect(() => {
    const look = () => supabase.from("live_sessions").select("*").eq("status", "live").eq("topic", topic).order("starts_at", { ascending: false }).limit(1)
      .then(({ data }) => setDocCall(((data ?? [])[0] as Session) ?? null));
    look();
    const t = window.setInterval(look, 10000);
    return () => window.clearInterval(t);
  }, [topic]);
  async function startCall(kind: "audio" | "video") {
    if (!doc || !other || calling) return;
    setCalling(true);
    const { data: roomId, error } = await supabase.rpc("start_dm", { other: other.id });
    if (error || !roomId) { setErr("Could not start the call."); setCalling(false); return; }
    await L.goLiveNow({ title: `Reviewing ${doc.name}`.slice(0, 90), topic, kind: "video", record: false, cam: kind === "video", roomId: roomId as string, dm: true });
    setCalling(false);
  }
  async function joinCall() {
    if (!docCall) return;
    setCalling(true);
    L.setLive(docCall);
    await L.join(docCall, { cam: false });
    setCalling(false);
  }

  const threads = useMemo(() => comments.filter((c) => !c.parent_id), [comments]);
  const number = useMemo(() => Object.fromEntries(threads.filter((t) => t.x != null).map((t, i) => [t.id, i + 1])), [threads]);
  const shown = threads.filter((t) => showResolved || !t.resolved);
  const resolvedCount = threads.filter((t) => t.resolved).length;

  // when text on the document is selected, offer a button to comment on it
  const [selOn, setSelOn] = useState(false);
  useEffect(() => {
    const on = () => {
      const sel = window.getSelection();
      const n = sel && !sel.isCollapsed && sel.rangeCount ? sel.getRangeAt(0).commonAncestorContainer : null;
      const el = n ? (n instanceof Element ? n : n.parentElement) : null;
      setSelOn(!!el?.closest(".docpage") && !!sel?.toString().trim());
    };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);
  function startComment() {
    // a Word file: if text is selected, pin the comment to it
    const sel = window.getSelection();
    const quote = sel && !sel.isCollapsed ? sel.toString().trim().slice(0, 300) : "";
    if (quote && sel!.rangeCount) {
      const range = sel!.getRangeAt(0);
      const pageEl = (range.commonAncestorContainer instanceof Element ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement)?.closest<HTMLElement>(".docpage");
      if (pageEl) {
        const box = pageEl.getBoundingClientRect(), r = range.getBoundingClientRect();
        setDraft({ page: Number(pageEl.dataset.page) || null, x: clamp((r.left - box.left) / box.width), y: clamp((r.top - box.top) / box.height), quote });
        sel!.removeAllRanges(); return;
      }
    }
    setPinMode((v) => !v);
  }
  function placePin(e: React.MouseEvent<HTMLDivElement>, page: number | null) {
    if (!pinMode) return;
    const box = e.currentTarget.getBoundingClientRect();
    setDraft({ page, x: clamp((e.clientX - box.left) / box.width), y: clamp((e.clientY - box.top) / box.height), quote: null });
    setPinMode(false);
  }
  async function save(d: Draft | null, body: string, parent?: number) {
    if (!doc || !body.trim()) return false;
    setBusy(true);
    const mentions = mentionIds(body, people);
    const { data: saved, error } = await supabase.from("doc_comments").insert({ document_id: doc.id, user_id: me, body: body.trim(), parent_id: parent ?? null,
      ...(mentions.length ? { mentions } : {}), ...(d ? { page: d.page, x: d.x, y: d.y, quote: d.quote } : {}) }).select("*").single();
    setBusy(false);
    if (error) { setErr("Comment not saved. Check your connection and try again."); return false; }
    // show it straight away, and email the people tagged in it
    const row = saved as Comment;
    setComments((cur) => (cur.some((x) => x.id === row.id) ? cur : [...cur, { ...row, profiles: { full_name: profile?.full_name ?? "", avatar_url: profile?.avatar_url ?? null } }]));
    if (mentions.length) supabase.functions.invoke("send-doc-mention", { body: { comment: row.id } }).catch(() => {});
    return true;
  }
  async function resolve(c: Comment) {
    setComments((cur) => cur.map((x) => (x.id === c.id ? { ...x, resolved: !c.resolved } : x)));
    await supabase.from("doc_comments").update({ resolved: !c.resolved }).eq("id", c.id);
  }
  async function remove(c: Comment) {
    if (!window.confirm("Delete this comment?")) return;
    setComments((cur) => cur.filter((x) => x.id !== c.id && x.parent_id !== c.id));
    await supabase.from("doc_comments").delete().eq("id", c.id);
  }
  function focusThread(tid: number) {
    setActive(tid);
    document.getElementById(`thread-${tid}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function focusPin(tid: number) {
    setActive(tid);
    document.getElementById(`pin-${tid}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  if (err && !doc) return <section className="view"><h1>Document</h1><p className="err">{err}</p><button className="btn ghost" onClick={() => nav(-1)}>← Back</button></section>;
  if (!doc) return <section className="view"><p className="muted">Opening…</p></section>;
  const kind = kindOf(doc.name || doc.path);
  const back = BACK[doc.context] ?? ["/", "Home"];
  const pins = (page: number | null) => threads.filter((t) => t.x != null && t.y != null && (t.page ?? null) === page && (showResolved || !t.resolved));
  const pinLayer = (page: number | null) => <>
    {pins(page).map((t) => (
      <button key={t.id} id={`pin-${t.id}`} className={`docpin${active === t.id ? " on" : ""}${t.resolved ? " done" : ""}`} style={{ left: `${t.x! * 100}%`, top: `${t.y! * 100}%` }}
        onClick={(e) => { e.stopPropagation(); focusThread(t.id); }} aria-label={`Comment ${number[t.id]}`}>{number[t.id]}</button>
    ))}
    {draft && draft.x != null && (draft.page ?? null) === page && <span className="docpin draft" style={{ left: `${draft.x * 100}%`, top: `${draft.y! * 100}%` }}>＋</span>}
  </>;

  return (
    <section className="view docview">
      <div className="dochead">
        {isStaff && doc.context === "meeting" && doc.owner_id !== me
          ? <Link className="linkbtn" to="/admin?tab=Meetings">← Meetings</Link>
          : <Link className="linkbtn" to={back[0]}>← {back[1]}</Link>}
        <h1 className="docname">{doc.name}</h1>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {kind !== "other" && <button className={`btn sm ${pinMode ? "primary" : "ghost"}`} onPointerDown={(e) => e.preventDefault()} onClick={startComment}>{pinMode ? "Tap the document…" : "＋ Comment"}</button>}
          {url && <a className="btn ghost sm" href={url} target="_blank" rel="noopener" download={doc.name}>⬇ Download</a>}
          {url && <button className="btn primary sm" disabled={exporting} onClick={async () => {
            setExporting(true); setErr("");
            try {
              const list = comments.map((c) => ({ ...c, author: c.user_id === me ? (profile?.full_name ?? "You") : c.profiles?.full_name ?? "Member" }));
              // Word files come back as Word, with the comments in the margin, ready to edit and resolve
              if (kind === "docx") await (await import("../lib/docxComments")).wordWithComments({ name: doc.name, url, comments: list });
              else await downloadWithComments({ name: doc.name, url, kind, numbers: number, comments: list });
            } catch { setErr("Could not make the download. Try again, or use Original to get the file."); }
            setExporting(false);
          }}>{exporting ? "Preparing…" : kind === "docx" ? "⬇ Word with comments" : "⬇ Download with comments"}</button>}
          <label className="btn ghost sm" title={doc.owner_id && doc.owner_id !== me ? "Send back your edited copy as a new version. The owner gets a notification, and the comments on this version stay here." : "Upload an edited version of this document. The comments on this version stay here."}>{uploading ? "Uploading…" : doc.owner_id && doc.owner_id !== me ? "⤴ Send edited version" : "⤴ Upload revised version"}
            <input type="file" hidden disabled={uploading} accept="application/pdf,image/*,.docx" onChange={(e) => { uploadRevision(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {canCall && other && !inCall && !docCall && !L.joined && <>
            <button className="btn ghost sm" disabled={calling} onClick={() => startCall("audio")} title={`Voice call ${other.name} to review this together`}>📞 Call</button>
            <button className="btn ghost sm" disabled={calling} onClick={() => startCall("video")} title={`Video call ${other.name} to review this together`}>🎥 Video</button>
          </>}
        </div>
      </div>
      {/* edited copies: the newest one is what people want; older copies stay reachable but out of the way */}
      {versions.length > 1 && (() => {
        const latest = versions[versions.length - 1];
        const who = (v: Ver) => (v.uploaded_by === me ? "You" : v.uploader || "BCIL Foundation");
        const when = (v: Ver) => new Date(v.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
        if (latest.id !== doc.id) return (
          <div className="card editedcopy">
            <span aria-hidden="true">📄</span>
            <div className="grow"><b>{who(latest)} {latest.uploaded_by === me ? "uploaded" : "sent back"} an edited copy</b><small className="muted">{latest.name} · {when(latest)}</small></div>
            <button className="btn primary sm" onClick={() => downloadVersion(latest)}>⬇ Download</button>
            <Link className="btn ghost sm" to={`/doc/${latest.id}`}>Open</Link>
          </div>);
        return (
          <p className="muted small editednote">📄 Edited copy from {who(latest)} · {when(latest)}. <Link className="linkbtn" to={`/doc/${versions[0].id}`}>See the first copy</Link></p>);
      })()}
      {selOn && !draft && <button className="btn primary selcomment" onPointerDown={(e) => e.preventDefault()} onClick={startComment}>＋ Comment on selected text</button>}
      {pinMode && <p className="docnote">Tap the spot you want to comment on.{kind === "docx" || kind === "pdf" ? " You can also select some text first, then tap ＋ Comment." : ""} <button className="linkbtn" onClick={() => setPinMode(false)}>Cancel</button></p>}
      {err && <p className="err">{err}</p>}
      {docCall && !inCall && <div className="docnote callnote">📞 There's a call about this document right now.
        <button className="btn primary sm" disabled={calling || L.joined} onClick={joinCall}>{calling ? "Joining…" : "Join the call"}</button>
        {L.joined && <small> Leave your other session first.</small>}</div>}
      {inCall && <CallDock />}

      <div className="docwrap">
        <div className={`docpages${pinMode ? " pinning" : ""}`}>
          {!url ? <p className="muted">Loading the file…</p>
            : kind === "pdf" ? <PdfPages url={url} onPage={(n) => ({ onClick: (e: React.MouseEvent<HTMLDivElement>) => placePin(e, n), layer: pinLayer(n) })} />
            : kind === "image" ? <div className="docpage" data-page="" onClick={(e) => placePin(e, null)}><img src={url} alt={doc.name} />{pinLayer(null)}</div>
            : kind === "docx" ? <DocxPage url={url} onClick={(e) => placePin(e, null)} layer={pinLayer(null)} />
            : <div className="card"><p>This type of file can't be shown in the app. Download it to read it, and leave your feedback as comments here.</p></div>}
        </div>

        <aside className="docside">
          <h2>Comments <small className="muted">{threads.length - resolvedCount} open</small></h2>
          <GeneralBox people={people} busy={busy} onSend={(b) => save(null, b)} />
          {resolvedCount > 0 && <button className="linkbtn" onClick={() => setShowResolved((v) => !v)}>{showResolved ? "Hide" : "Show"} resolved ({resolvedCount})</button>}
          {shown.length === 0 && <p className="muted small">No comments yet. Tap ＋ Comment, then tap the spot on the document.</p>}
          {shown.map((t) => (
            <Thread key={t.id} people={people} t={t} n={number[t.id]} replies={comments.filter((c) => c.parent_id === t.id)} me={me} isStaff={isStaff} active={active === t.id}
              onFocus={() => (t.x != null ? focusPin(t.id) : setActive(t.id))} onReply={(b) => save(null, b, t.id)} onResolve={() => resolve(t)} onDelete={remove} busy={busy} />
          ))}
        </aside>
      </div>

      {draft && <>
        <div className="sheet-back" onClick={() => { setDraft(null); setText(""); }} />
        <div className="sheet" role="dialog" aria-label="New comment">
          <b>New comment{draft.page ? ` · page ${draft.page}` : ""}</b>
          {draft.quote && <blockquote className="docquote">“{draft.quote}”</blockquote>}
          <MentionInput multiline autoFocus value={text} onChange={setText} people={people} placeholder="Your feedback… type @ to tag someone" aria-label="Comment" />
          <div className="row" style={{ gap: 8 }}>
            <button className="btn primary" disabled={busy || !text.trim()} onClick={async () => { if (await save(draft, text)) { setDraft(null); setText(""); } }}>{busy ? "Saving…" : "Comment"}</button>
            <button className="btn ghost" onClick={() => { setDraft(null); setText(""); }}>Cancel</button>
          </div>
        </div>
      </>}
    </section>
  );
}

// the people named with @ in a comment
function mentionIds(text: string, people: Person[]) {
  return people.filter((p) => p.full_name && text.includes("@" + p.full_name)).map((p) => p.id);
}
// show @names in bold
function withTags(text: string, people: Person[]) {
  const names = people.map((p) => p.full_name).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!names.length || !text.includes("@")) return text;
  const re = new RegExp("(@(?:" + names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + "))", "g");
  return text.split(re).map((part, i) => (i % 2 ? <b key={i} className="doctag">{part}</b> : part));
}
// a text box where typing @ lists the people you can tag
function MentionInput({ value, onChange, people, multiline, ...rest }: { value: string; onChange: (v: string) => void; people: Person[]; multiline?: boolean;
  placeholder?: string; autoFocus?: boolean; "aria-label"?: string }) {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const [q, setQ] = useState<{ start: number; text: string } | null>(null);
  const update = (v: string, caret: number) => {
    onChange(v);
    const m = /(^|\s)@([^\s@]{0,30})$/.exec(v.slice(0, caret));
    setQ(m && people.length ? { start: caret - m[2].length - 1, text: m[2].toLowerCase() } : null);
  };
  const list = q ? people.filter((p) => p.full_name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q.text)) || p.full_name.toLowerCase().startsWith(q.text)).slice(0, 6) : [];
  const pick = (p: Person) => {
    if (!q) return;
    const end = q.start + 1 + q.text.length;
    const v = value.slice(0, q.start) + "@" + p.full_name + " " + value.slice(end);
    onChange(v); setQ(null);
    const pos = q.start + p.full_name.length + 2;
    requestAnimationFrame(() => { ref.current?.focus(); ref.current?.setSelectionRange(pos, pos); });
  };
  const props = { ref, value, ...rest, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(e.target.value, e.target.selectionStart ?? e.target.value.length),
    onKeyDown: (e: React.KeyboardEvent) => { if (list.length && (e.key === "Enter" || e.key === "Tab")) { e.preventDefault(); pick(list[0]); } else if (e.key === "Escape") setQ(null); },
    onBlur: () => setTimeout(() => setQ(null), 150) };
  return (
    <div className="mentionbox">
      {multiline ? <textarea rows={4} {...props} /> : <input {...props} />}
      {list.length > 0 && <div className="mentionlist" role="listbox">
        {list.map((p) => <button type="button" key={p.id} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(p)}>
          <Avatar name={p.full_name} url={p.avatar_url} size={24} /> {p.full_name}</button>)}
      </div>}
    </div>
  );
}

const clamp = (v: number) => Math.min(0.98, Math.max(0.02, v));

function GeneralBox({ onSend, busy, people }: { onSend: (b: string) => Promise<boolean>; busy: boolean; people: Person[] }) {
  const [t, setT] = useState("");
  return (
    <form className="docgeneral" onSubmit={async (e) => { e.preventDefault(); if (await onSend(t)) setT(""); }}>
      <MentionInput value={t} onChange={setT} people={people} placeholder="Comment on the whole document (@ to tag)" aria-label="General comment" />
      <button className="btn primary sm" disabled={busy || !t.trim()}>Send</button>
    </form>
  );
}

function Thread({ t, n, replies, me, isStaff, active, onFocus, onReply, onResolve, onDelete, busy, people }: {
  people: Person[]; t: Comment; n?: number; replies: Comment[]; me: string; isStaff: boolean; active: boolean; busy: boolean;
  onFocus: () => void; onReply: (b: string) => Promise<boolean>; onResolve: () => void; onDelete: (c: Comment) => void;
}) {
  const [reply, setReply] = useState("");
  const [open, setOpen] = useState(false);
  const line = (c: Comment) => (
    <div className="docc" key={c.id}>
      <Avatar name={c.profiles?.full_name} url={c.profiles?.avatar_url} size={28} />
      <div className="grow"><b>{c.user_id === me ? "You" : c.profiles?.full_name ?? "Member"}</b> <small className="muted">{when(c.created_at)}</small>
        <p className="prewrap">{withTags(c.body, people)}</p></div>
      {(c.user_id === me || isStaff) && <button className="linkbtn" onClick={() => onDelete(c)} aria-label="Delete comment">✕</button>}
    </div>
  );
  return (
    <div id={`thread-${t.id}`} className={`docthread${active ? " on" : ""}${t.resolved ? " done" : ""}`} onClick={onFocus}>
      <div className="row" style={{ gap: 6, alignItems: "center" }}>
        {n ? <span className="docpin static">{n}</span> : <span className="pill">General</span>}
        {t.page ? <small className="muted">Page {t.page}</small> : null}
        <span className="grow" />
        <button className="linkbtn" onClick={(e) => { e.stopPropagation(); onResolve(); }}>{t.resolved ? "↺ Reopen" : "✓ Resolve"}</button>
      </div>
      {t.quote && <blockquote className="docquote">“{t.quote}”</blockquote>}
      {line(t)}
      {replies.map(line)}
      {!t.resolved && (open
        ? <form className="docgeneral" onClick={(e) => e.stopPropagation()} onSubmit={async (e) => { e.preventDefault(); if (await onReply(reply)) { setReply(""); setOpen(false); } }}>
            <MentionInput autoFocus value={reply} onChange={setReply} people={people} placeholder="Reply (@ to tag)" aria-label="Reply" />
            <button className="btn primary sm" disabled={busy || !reply.trim()}>Reply</button></form>
        : <button className="linkbtn" onClick={(e) => { e.stopPropagation(); setOpen(true); }}>Reply</button>)}
    </div>
  );
}

// every page of a PDF, each with its own comment pins
function PdfPages({ url, onPage }: { url: string; onPage: (n: number) => { onClick: (e: React.MouseEvent<HTMLDivElement>) => void; layer: React.ReactNode } }) {
  const box = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<OpenPdf | null>(null);
  const [width, setWidth] = useState(0);
  const [err, setErr] = useState("");
  useEffect(() => {
    let p: OpenPdf | null = null, gone = false;
    openPdf(url).then((x) => { if (gone) x.close(); else { p = x; setPdf(x); } }).catch(() => setErr("Could not show this PDF. Use Download to open it."));
    return () => { gone = true; p?.close(); };
  }, [url]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => setWidth((w) => { const nw = Math.min(860, Math.floor(el.clientWidth)); return Math.abs(nw - w) > 40 ? nw : w; });
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="pdfpages">
      {err && <p className="err">{err}</p>}
      {!pdf && !err && <p className="muted">Loading the PDF…</p>}
      {pdf && width > 0 && Array.from({ length: pdf.doc.numPages }, (_, i) => i + 1).map((n) => {
        const pg = onPage(n);
        return <PdfPage key={`${n}-${width}`} pdf={pdf} n={n} width={width} onClick={pg.onClick} layer={pg.layer} />;
      })}
    </div>
  );
}
function PdfPage({ pdf, n, width, onClick, layer }: { pdf: OpenPdf; n: number; width: number; onClick: (e: React.MouseEvent<HTMLDivElement>) => void; layer: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // draw pages only when they come near the screen, so long documents open fast
    let done = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !done && canvas.current) {
        done = true; renderPage(pdf.doc, n, canvas.current, width).catch(() => {});
        if (text.current) renderText(pdf.doc, n, text.current, width).catch(() => {});
        io.disconnect();
      }
    }, { rootMargin: "800px" });
    if (holder.current) io.observe(holder.current);
    return () => io.disconnect();
  }, [pdf, n, width]);
  return (
    <div ref={holder} className="docpage" data-page={n} onClick={onClick} style={{ width, minHeight: Math.round(width * 1.3) }}>
      <canvas ref={canvas} />
      <div ref={text} className="textLayer" />
      <span className="docpageno">{n}</span>
      {layer}
    </div>
  );
}

// a Word file turned into a page of text (pictures included)
function DocxPage({ url, onClick, layer }: { url: string; onClick: (e: React.MouseEvent<HTMLDivElement>) => void; layer: React.ReactNode }) {
  const [html, setHtml] = useState<string | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const buf = await (await fetch(url)).arrayBuffer();
        const mammoth = (await import("mammoth")).default;
        const out = await mammoth.convertToHtml({ arrayBuffer: buf });
        setHtml(clean(out.value));
      } catch { setErr("Could not show this Word file. Use Download to open it."); }
    })();
  }, [url]);
  if (err) return <p className="err">{err}</p>;
  if (html === null) return <p className="muted">Loading the document…</p>;
  return (
    <div className="docpage docx" data-page="" onClick={onClick}>
      <div className="docxbody" dangerouslySetInnerHTML={{ __html: html || "<p><i>This document is empty.</i></p>" }} />
      {layer}
    </div>
  );
}
// keep only safe content from a Word file
function clean(html: string) {
  const d = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  d.querySelectorAll("script,style,iframe,object,embed,form,input,link,meta").forEach((e) => e.remove());
  d.querySelectorAll("*").forEach((e) => {
    for (const a of Array.from(e.attributes)) {
      const v = a.value.trim().toLowerCase();
      if (a.name.startsWith("on")) e.removeAttribute(a.name);
      else if ((a.name === "href" || a.name === "src") && !(/^(https?:|mailto:|#)/.test(v) || (a.name === "src" && v.startsWith("data:image/")))) e.removeAttribute(a.name);
    }
    if (e.tagName === "A") { e.setAttribute("target", "_blank"); e.setAttribute("rel", "noopener noreferrer"); }
  });
  return d.body.firstElementChild?.innerHTML ?? "";
}

// a small call window that stays on screen while you review the document together
function CallDock() {
  const L = useLive();
  const video = L.live?.kind === "video";
  const remote = Object.values(L.remoteVideo).filter(Boolean);
  const mine = L.sharing ? L.screen.current : L.camOn ? L.cam.current : null;
  const amHost = L.live?.host_id === L.me;
  const others = L.people.filter((p) => p.id !== L.me);
  return (
    <div className="calldock" role="region" aria-label="Call">
      {video && <div className="calldock-v">
        {remote.length ? remote.map((t, i) => <Tile key={i} track={t} />) : <div className="calltile empty">{others.length ? "Camera off" : "Waiting for them to join…"}</div>}
        {mine && <Tile track={mine} mirror={!L.sharing} small />}
      </div>}
      <small className="calldock-who">{others.length ? `On the call with ${others.map((p) => p.name).join(", ")}` : "Calling… they've been notified"}{L.sharing ? " · sharing your screen" : ""}</small>
      <div className="calldock-btns">
        <button className={`iconbtn${L.muted ? " on" : ""}`} onClick={L.toggleMute} aria-label={L.muted ? "Unmute" : "Mute"} title={L.muted ? "Unmute" : "Mute"}>{L.muted ? "🔇" : "🎙"}</button>
        {video && !L.sharing && <button className={`iconbtn${L.camOn ? "" : " on"}`} onClick={L.toggleCam} aria-label={L.camOn ? "Camera off" : "Camera on"} title="Camera">{L.camOn ? "📷" : "🚫"}</button>}
        {video && L.canShare && <button className={`iconbtn${L.sharing ? " on" : ""}`} onClick={L.toggleShare} aria-label={L.sharing ? "Stop sharing" : "Share screen"} title="Share screen">🖥</button>}
        <button className="iconbtn hang" onClick={() => (amHost ? L.endSession() : L.leaveRoom())} aria-label={amHost ? "End call" : "Leave call"} title={amHost ? "End call" : "Leave call"}>📵</button>
      </div>
    </div>
  );
}
function Tile({ track, mirror, small }: { track: ICameraVideoTrack | ILocalVideoTrack | IRemoteVideoTrack; mirror?: boolean; small?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    track.play(ref.current, { fit: "contain", ...(mirror ? { mirror: true } : {}) });
    return () => { track.stop(); };
  }, [track, mirror]);
  return <div ref={ref} className={`calltile${small ? " small" : ""}`} />;
}
