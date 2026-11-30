import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Field } from "../pages/Forms";

type Row = { id: number; answers: Record<string, string>; created_at: string; paid_at: string | null; checked_in_at: string | null; profiles: { full_name: string } | null };
type View = "summary" | "question" | "individual";

const CHOICE = new Set(["select", "radio", "checkbox"]);
const nameOf = (r: Row) => r.answers.full_name || r.answers.name || r.profiles?.full_name || "Member";
const valuesOf = (f: Field, v: string | undefined) => !v?.trim() ? [] : f.type === "checkbox" ? v.split(", ").filter(Boolean) : [v.trim()];

/** Answers to one question, grouped with counts, most common first. */
function tally(f: Field, rows: Row[]) {
  const m = new Map<string, number>();
  for (const r of rows) for (const v of valuesOf(f, r.answers[f.key])) m.set(v, (m.get(v) ?? 0) + 1);
  // choice questions keep the form's own order, with any extra answers (e.g. "Other" text) after
  const order = CHOICE.has(f.type) ? f.options ?? [] : [];
  return [...m.entries()].sort((a, b) => {
    const ia = order.indexOf(a[0]), ib = order.indexOf(b[0]);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib);
    return b[1] - a[1] || a[0].localeCompare(b[0]);
  });
}

function Bars({ f, rows }: { f: Field; rows: Row[] }) {
  const t = tally(f, rows);
  const max = Math.max(1, ...t.map(([, n]) => n));
  const answered = rows.filter((r) => valuesOf(f, r.answers[f.key]).length).length;
  return (<div className="rbars">{t.map(([v, n]) => (
    <div key={v} className="rbar"><span className="rlab" title={v}>{v}</span><span className="rtrack"><i style={{ width: `${(n / max) * 100}%` }} /></span>
      <b>{n}</b><small className="muted">{answered ? Math.round((n / answered) * 100) : 0}%</small></div>))}
  </div>);
}

const COLORS = ["#3366cc", "#dc3912", "#ff9900", "#109618", "#990099", "#0099c6", "#dd4477", "#66aa00", "#b82e2e", "#316395"];
const colorAt = (i: number) => COLORS[i % COLORS.length];

/** Draws the chart (title, count, pie, legend) on a canvas, the same as it looks in the app. */
function chartCanvas(title: string, count: number, data: [string, number][]) {
  const W = 900, legendH = data.length * 34, H = Math.max(520, 170 + legendH);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#202124"; g.font = "600 28px system-ui, sans-serif"; g.fillText(title.length > 60 ? title.slice(0, 57) + "…" : title, 32, 52);
  g.fillStyle = "#5f6368"; g.font = "20px system-ui, sans-serif"; g.fillText(`${count} response${count === 1 ? "" : "s"}`, 32, 86);
  const total = data.reduce((a, [, n]) => a + n, 0) || 1;
  const cx = 250, cy = 120 + 170, r = 170;
  let a = -Math.PI / 2;
  data.forEach(([, n], i) => {
    const s = (n / total) * Math.PI * 2;
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a, a + s); g.closePath();
    g.fillStyle = colorAt(i); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
    if (n / total >= 0.05) {
      const m = a + s / 2; g.fillStyle = "#fff"; g.font = "600 20px system-ui, sans-serif"; g.textAlign = "center";
      g.fillText(`${((n / total) * 100).toFixed(1)}%`, cx + Math.cos(m) * r * 0.62, cy + Math.sin(m) * r * 0.62 + 7); g.textAlign = "left";
    }
    a += s;
  });
  data.forEach(([v], i) => {
    const y = 140 + i * 34;
    g.beginPath(); g.arc(486, y - 7, 9, 0, Math.PI * 2); g.fillStyle = colorAt(i); g.fill();
    g.fillStyle = "#202124"; g.font = "20px system-ui, sans-serif"; g.fillText(v.length > 34 ? v.slice(0, 32) + "…" : v, 506, y);
  });
  return c;
}

/** Copies the chart picture so it can be pasted into WhatsApp, a slide or a doc; saves it as a picture if copying isn't allowed. */
async function copyChart(title: string, count: number, data: [string, number][]): Promise<"copied" | "saved"> {
  const c = chartCanvas(title, count, data);
  const blob = new Promise<Blob>((res) => c.toBlob((b) => res(b!), "image/png"));
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    const a = document.createElement("a"); a.href = URL.createObjectURL(await blob);
    a.download = `${title.replace(/[^a-z0-9]+/gi, " ").trim().slice(0, 60) || "chart"}.png`; a.click();
    return "saved";
  }
}

function Pie({ f, rows }: { f: Field; rows: Row[] }) {
  const data = tally(f, rows);
  const total = data.reduce((a, [, n]) => a + n, 0) || 1;
  const [msg, setMsg] = useState("");
  let a = -Math.PI / 2;
  const R = 90, C = 100;
  return (<>
    <button className="linkbtn rcopy" onClick={async () => { const r = await copyChart(f.label, data.reduce((x, [, n]) => x + n, 0), data); setMsg(r === "copied" ? "Copied ✓ Paste it anywhere" : "Saved as a picture ✓"); setTimeout(() => setMsg(""), 2500); }}>
      📋 {msg || "Copy chart"}</button>
    <div className="rpie">
      <svg viewBox="0 0 200 200" role="img" aria-label={`${f.label} pie chart`}>
        {data.length === 1 ? <circle cx={C} cy={C} r={R} fill={colorAt(0)} /> : data.map(([v, n], i) => {
          const s = (n / total) * Math.PI * 2, x1 = C + R * Math.cos(a), y1 = C + R * Math.sin(a);
          const x2 = C + R * Math.cos(a + s), y2 = C + R * Math.sin(a + s), m = a + s / 2;
          const el = <g key={v}><path d={`M${C},${C} L${x1},${y1} A${R},${R} 0 ${s > Math.PI ? 1 : 0} 1 ${x2},${y2} Z`} fill={colorAt(i)} stroke="#fff" strokeWidth="1" />
            {n / total >= 0.05 && <text x={C + Math.cos(m) * R * 0.6} y={C + Math.sin(m) * R * 0.6 + 4} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="600">{((n / total) * 100).toFixed(1)}%</text>}</g>;
          a += s; return el;
        })}
        {data.length === 1 && <text x={C} y={C + 4} textAnchor="middle" fontSize="13" fill="#fff" fontWeight="600">100%</text>}
      </svg>
      <ul>{data.map(([v, n], i) => <li key={v}><i style={{ background: colorAt(i) }} />{v} <small className="muted">({n})</small></li>)}</ul>
    </div>
  </>);
}

function TextList({ f, rows }: { f: Field; rows: Row[] }) {
  const [all, setAll] = useState(false);
  const vals = rows.map((r) => r.answers[f.key]).filter((v) => v?.trim());
  const shown = all ? vals : vals.slice(0, 5);
  return (<>
    <div className="rtext">{shown.map((v, i) => <div key={i}>{v}</div>)}</div>
    {vals.length > 5 && <button className="linkbtn" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${vals.length}`}</button>}
  </>);
}

export default function ResponsesView<T extends Row>({ fields, rows, card }: { fields: Field[]; rows: T[]; card: (r: T) => ReactNode }) {
  const [view, setView] = useState<View>("summary");
  const qs = fields.filter((f) => f.type !== "section");
  const [qKey, setQKey] = useState(qs[0]?.key ?? "");
  const [idx, setIdx] = useState(0);
  const [find, setFind] = useState("");
  useEffect(() => { setIdx(0); setQKey(qs[0]?.key ?? ""); }, [fields]);
  // oldest first in Individual, like Google Forms (1 = the first person who filled it in)
  const people = useMemo(() => [...rows].reverse(), [rows]);
  const matches = useMemo(() => {
    const q = find.trim().toLowerCase();
    if (!q) return [];
    return people.map((r, i) => ({ r, i })).filter(({ r }) => (nameOf(r) + " " + Object.values(r.answers).join(" ")).toLowerCase().includes(q)).slice(0, 8);
  }, [find, people]);
  const i = Math.min(idx, Math.max(0, people.length - 1));
  const q = qs.find((f) => f.key === qKey) ?? qs[0];

  if (!rows.length) return <div className="empty"><b>No responses yet</b>When people fill in this form, their answers show here.</div>;
  return (<div className="responses">
    <div className="rtabs" role="tablist">{(["summary", "question", "individual"] as View[]).map((v) =>
      <button key={v} role="tab" aria-selected={view === v} className={view === v ? "on" : ""} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}</div>

    {view === "summary" && qs.map((f) => {
      const answered = rows.filter((r) => valuesOf(f, r.answers[f.key]).length).length;
      return (<div key={f.key} className="card rcard">
        <b>{f.label}</b><small className="muted">{answered.toLocaleString()} response{answered === 1 ? "" : "s"}</small>
        {f.type === "file" ? <small className="muted">{answered} file{answered === 1 ? "" : "s"} uploaded. Open them under Individual.</small>
          : f.type === "select" || f.type === "radio" ? <Pie f={f} rows={rows} />
          : f.type === "checkbox" || f.type === "date" ? <Bars f={f} rows={rows} />
          : <TextList f={f} rows={rows} />}
      </div>);
    })}

    {view === "question" && q && <>
      <select value={q.key} onChange={(e) => setQKey(e.target.value)} aria-label="Question">{qs.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select>
      {q.type === "file" ? <p className="muted">Files open under Individual.</p> : tally(q, rows).map(([v, n]) => {
        const who = rows.filter((r) => valuesOf(q, r.answers[q.key]).includes(v));
        return (<div key={v} className="card rcard">
          <span className="ranswer">{v}</span>
          <button className="linkbtn" onClick={() => { if (n === 1) setIdx(people.indexOf(who[0])); else setFind(v); setView("individual"); }}>
            {n.toLocaleString()} response{n === 1 ? "" : "s"}</button>
        </div>);
      })}
    </>}

    {view === "individual" && <>
      <div className="rnav">
        <button className="btn ghost sm" aria-label="Previous response" disabled={i === 0} onClick={() => setIdx(i - 1)}>‹</button>
        <span><input type="number" min={1} max={people.length} value={i + 1} aria-label="Response number" onChange={(e) => setIdx(Math.max(0, Math.min(people.length - 1, Number(e.target.value) - 1)))} /> of {people.length.toLocaleString()}</span>
        <button className="btn ghost sm" aria-label="Next response" disabled={i >= people.length - 1} onClick={() => setIdx(i + 1)}>›</button>
      </div>
      <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a name, phone or answer" aria-label="Find a response" />
      {find.trim() && <div className="rfound">{matches.length ? matches.map(({ r, i: j }) =>
        <button key={r.id} onClick={() => { setIdx(j); setFind(""); }}><b>{nameOf(r)}</b> <small className="muted">#{j + 1}</small></button>)
        : <small className="muted">No response matches “{find}”.</small>}</div>}
      <div className="list rone">{people[i] && card(people[i])}</div>
    </>}
  </div>);
}
