-- BCIL Foundation Newsletter, December 2026 (Celebrating Outcomes):
-- sent to every member's DMs from the BCIL Foundation account, plus a card on Home until 7 Dec.
-- Safe to run twice: anyone who already has it is skipped.
do $$
declare
  org uuid; p record; r uuid; sent int := 0;
  msg text := '📰 BCIL Foundation Newsletter · December 2026
Theme of the month: Celebrating Outcomes 🎉

December is a month for looking back at what we set out to do and celebrating what came of it. This month we celebrate two outcomes that will shape how BCIL Foundation serves students for years to come:

1️⃣ The BCIL Foundation app is live. Daily Bites, live sessions, the talks library, mentorship, Campus Sync groups, event registration and tickets, all in one home. Invite a friend: live.bcilfoundation.org

2️⃣ BCIL Foundation is now a registered NPO in Ghana. Our work is official, accountable and here to stay.

✉️ A message from Solomon

Dear friends,

When we started BCIL Foundation, the goal was simple: help students find balance and grow into leaders who carry their generation forward. Every programme, every mentorship pairing and every Finding Campus Balance has been a step toward that.

This year we took two big steps. We launched an app that puts our community in one place, and we registered BCIL Foundation as a non-profit organisation. Neither happened by accident. They came from volunteers who gave their time, mentors who showed up, students who trusted us, and supporters who gave so others could benefit.

So this month, I want us to pause and celebrate, not just these milestones but every outcome in your own life this year. Every exam passed, every habit built, every hard semester you made it through. Write it down. Thank someone who helped you. Then let''s carry that energy into 2027.

Responsibility, Excellence and Impact.

Solomon Hope Agbesi
Founder, BCIL Foundation

📅 Coming up: Registration for Finding Campus Balance 2027 is open.
live.bcilfoundation.org/register/fcb27-registration';
begin
  select id into org from profiles where is_org limit 1;
  if org is null then raise exception 'BCIL Foundation account not found'; end if;

  for p in select id from profiles where id <> org loop
    r := null;
    select m1.room_id into r from room_members m1
      join room_members m2 on m2.room_id = m1.room_id
      join rooms x on x.id = m1.room_id
      where x.kind = 'dm' and m1.user_id = org and m2.user_id = p.id limit 1;
    if r is null then
      insert into rooms (name, kind) values ('Direct message', 'dm') returning id into r;
      insert into room_members (room_id, user_id) values (r, org), (r, p.id);
    end if;
    if exists (select 1 from messages where room_id = r and user_id = org and body like '📰 BCIL Foundation Newsletter · December 2026%') then continue; end if;
    begin
      insert into messages (room_id, user_id, body) values (r, org, msg);   -- also sends the phone notification
      sent := sent + 1;
    exception when others then null;   -- e.g. someone who blocked the account
    end;
  end loop;
  raise notice 'Newsletter sent: %', sent;
end $$;

insert into public.home_posts (title, body, link_url, link_label, ends_on, published, sort)
select 'December Newsletter: Celebrating Outcomes',
       'Our app is live and BCIL Foundation is now a registered NPO in Ghana. Read Solomon''s message in your Chats from BCIL Foundation.',
       '/chat', 'Read it in Chats', date '2026-12-07', true, 1
where not exists (select 1 from public.home_posts where title = 'December Newsletter: Celebrating Outcomes');

select 'newsletter sent' as status,
  (select count(*) from messages where body like '📰 BCIL Foundation Newsletter · December 2026%') as people_with_it;
