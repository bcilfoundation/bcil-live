-- Newsletter emails: each issue is stored once, and every email sent is recorded,
-- so the send-newsletter function never emails the same person twice for an issue.
create table if not exists public.newsletters (
  issue text primary key,           -- e.g. '2026-12'
  subject text not null,
  html text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.newsletter_sends (
  issue text not null references public.newsletters(issue) on delete cascade,
  email text not null,
  sent_at timestamptz not null default now(),
  primary key (issue, email)
);
alter table public.newsletters enable row level security;
alter table public.newsletter_sends enable row level security;
drop policy if exists "admins read newsletters" on public.newsletters;
create policy "admins read newsletters" on public.newsletters for select using (is_admin());
drop policy if exists "admins read newsletter sends" on public.newsletter_sends;
create policy "admins read newsletter sends" on public.newsletter_sends for select using (is_admin());

insert into public.newsletters (issue, subject, html) values ('2026-12',
'BCIL Foundation Newsletter · December 2026: Celebrating Outcomes',
$html$<div style="background:#eef1f6;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:auto;background:#ffffff;border-radius:14px;overflow:hidden">
  <div style="background:#13294b;padding:28px 28px 22px;border-bottom:4px solid #c9a227">
    <div style="color:#c9a227;font-size:13px;font-weight:bold;letter-spacing:2px">BCIL FOUNDATION NEWSLETTER · DECEMBER 2026</div>
    <div style="color:#ffffff;font-size:26px;font-weight:bold;margin-top:8px">Celebrating Outcomes 🎉</div>
  </div>
  <div style="padding:24px 28px;color:#13294b;font-size:15px;line-height:1.6">
    <p>December is a month for looking back at what we set out to do and celebrating what came of it. This month we celebrate two outcomes that will shape how BCIL Foundation serves students for years to come:</p>
    <p><b>1. The BCIL Foundation app is live.</b> Daily Bites, live sessions, the talks library, mentorship, Campus Sync groups, event registration and tickets, all in one home. Invite a friend: <a href="https://live.bcilfoundation.org" style="color:#1e3f78">live.bcilfoundation.org</a></p>
    <p><b>2. BCIL Foundation is now a registered NPO in Ghana.</b> Our work is official, accountable and here to stay.</p>
    <div style="border-left:4px solid #c9a227;background:#f7f4ea;padding:16px 18px;margin:22px 0;border-radius:6px">
      <div style="font-weight:bold;margin-bottom:8px">A message from Solomon</div>
      <p style="margin:0 0 10px">Dear friends,</p>
      <p style="margin:0 0 10px">When we started BCIL Foundation, the goal was simple: help students find balance and grow into leaders who carry their generation forward. Every programme, every mentorship pairing and every Finding Campus Balance has been a step toward that.</p>
      <p style="margin:0 0 10px">This year we took two big steps. We launched an app that puts our community in one place, and we registered BCIL Foundation as a non-profit organisation. Neither happened by accident. They came from volunteers who gave their time, mentors who showed up, students who trusted us, and supporters who gave so others could benefit.</p>
      <p style="margin:0 0 10px">So this month, I want us to pause and celebrate, not just these milestones but every outcome in your own life this year. Every exam passed, every habit built, every hard semester you made it through. Write it down. Thank someone who helped you. Then let's carry that energy into 2027.</p>
      <p style="margin:0 0 10px"><i>Responsibility, Excellence and Impact.</i></p>
      <p style="margin:0"><b>Solomon Hope Agbesi</b><br>Founder, BCIL Foundation</p>
    </div>
    <p><b>📅 Coming up:</b> Registration for Finding Campus Balance 2027 is open.</p>
    <p style="text-align:center;margin:22px 0"><a href="https://live.bcilfoundation.org/register/fcb27-registration" style="display:inline-block;background:#c9a227;color:#13294b;padding:13px 24px;border-radius:999px;text-decoration:none;font-weight:bold">Register for FCB 2027</a></p>
  </div>
  <div style="background:#13294b;color:#ffffff;text-align:center;padding:18px;font-size:13px">
    <div style="color:#c9a227;font-weight:bold">Grooming Generational Leaders</div>
    <div style="margin-top:4px"><a href="https://live.bcilfoundation.org" style="color:#ffffff">live.bcilfoundation.org</a></div>
    <div style="margin-top:8px;color:#aab6cc;font-size:11px">You're receiving this because you have a BCIL Foundation account.</div>
  </div>
</div></div>$html$)
on conflict (issue) do update set subject = excluded.subject, html = excluded.html;
