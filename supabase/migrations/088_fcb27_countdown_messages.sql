-- 088: FCB 2027 countdown messages, 24 Dec 2026 – 2 Jan 2027.
-- Every morning at 7:00 (Ghana time) that day's message is posted in Announcements by the
-- BCIL Foundation account; that post notifies every member. Each day goes out once. Safe to run twice.

create table if not exists private.fcb_countdown (
  day date primary key,
  body text not null
);

insert into private.fcb_countdown (day, body) values
 (date '2026-12-24', '⏳ 30 days to Finding Campus Balance 2027! Saturday 23 January, 8:00 AM, Auditorium 900, UCC, and online in the BCIL Foundation app. Free entry. Register: live.bcilfoundation.org/fcb'),
 (date '2026-12-25', '🎄 Merry Christmas from BCIL Foundation! 29 days to FCB 2027. Give yourself a gift this season: a seat at Finding Campus Balance. Register: live.bcilfoundation.org/fcb'),
 (date '2026-12-26', '⏳ What is Finding Campus Balance? A day for students to learn how to balance studies, relationships, money and wellbeing. 28 days to go. Register: live.bcilfoundation.org/fcb'),
 (date '2026-12-27', '⏳ Five editions. Hundreds of students every year. About 70 mentored. FCB 2027 is the sixth, and it''s 27 days away. Register: live.bcilfoundation.org/fcb'),
 (date '2026-12-28', '🙌 FCB 2027 is sponsored by Digibrand Deals, powered by Creative Spark. Thank you for backing students! 26 days to go. Register: live.bcilfoundation.org/fcb'),
 (date '2026-12-29', '📲 Can''t make it to UCC? FCB 2027 will also be online in the BCIL Foundation app. Register so you get the link. 25 days to go: live.bcilfoundation.org/fcb'),
 (date '2026-12-30', '👫 Bring a friend. Share live.bcilfoundation.org/fcb with someone who needs balance this semester. 24 days to FCB 2027.'),
 (date '2026-12-31', '⏳ Last day of 2026. Start the new year with a plan and a balanced campus life. 23 days to FCB 2027. Register: live.bcilfoundation.org/fcb'),
 (date '2027-01-01', '🎉 Happy New Year from BCIL Foundation! Write your 2027 plan in the app (Plan 2027) and bring it to FCB on 23 January. 22 days to go. Register: live.bcilfoundation.org/fcb'),
 (date '2027-01-02', '⏳ 3 weeks to go! From tomorrow, meet the speakers and panel of FCB 2027 here every day. Register: live.bcilfoundation.org/fcb')
on conflict (day) do update set body = excluded.body;

create or replace function public.send_fcb_countdown() returns int
language plpgsql security definer set search_path = public, private as $$
declare m record; org uuid; ann uuid;
begin
  select * into m from private.fcb_countdown where day = (now() at time zone 'Africa/Accra')::date;
  if m is null then return 0; end if;
  insert into private.sent_reminders (key) values ('fcb27-countdown:' || m.day) on conflict do nothing;
  if not found then return 0; end if;
  select id into org from profiles where is_org limit 1;
  select id into ann from rooms where kind = 'announcements' order by created_at limit 1;
  if org is null or ann is null then return 0; end if;
  insert into messages (room_id, user_id, body) values (ann, org, m.body);
  return 1;
end $$;
revoke all on function public.send_fcb_countdown() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'bcil-fcb27-countdown';
select cron.schedule('bcil-fcb27-countdown', '0 7 * * *', 'select public.send_fcb_countdown()');

select day, left(body, 60) as message from private.fcb_countdown order by day;
