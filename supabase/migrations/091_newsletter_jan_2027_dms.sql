-- January 2027 newsletter DM: one shorter message with the Founder's Message card.
-- (090's full-length DM was over the 2,000-character chat limit, so it reached no one.)
-- 090 already added the Home card and the email version. Safe to run twice.
do $$
declare
  org uuid; p record; r uuid; sent int := 0;
  img text := 'https://live.bcilfoundation.org/newsletter/founders-message-2027.jpg';
  msg text := '📰 BCIL Foundation Newsletter · January 2027
Theme of the year: There Is Always Room for Improvement

✉️ Founder''s Message 2027

What if our greatest achievement today is only the starting point of what we can achieve tomorrow?

In 2026, we turned our potential into outcomes. In 2027, we go beyond those outcomes, because the satisfaction of yesterday must never become the limitation of tomorrow.

Success is not the end of growth. Excellence is not a permanent destination. Progress is a continuous responsibility.

Where we have failed, we must learn.
Where we have succeeded, we must build.
Where we have fallen short, we must improve.
Where we have excelled, we must raise the standard.

At BCIL Foundation, every generation should do better than the one before it. Our experiences become their blueprint, our mistakes their lessons, and our achievements their starting point. That is what it means to groom generational leaders.

This year, ask yourself:
• What can I do better?
• What can I do differently?
• What more can I do?

Improvement rarely needs extraordinary actions. It needs greater consistency, better discipline, deeper commitment and the courage to raise our own standards. Let us celebrate progress without complacency, pursue excellence with humility, and turn our growth into impact in the lives of others.

Yesterday''s best must not become tomorrow''s limit. There is always room for improvement. Welcome to 2027!

Solomon Agbesi
Founder, BCIL Foundation

📅 Reminder: Finding Campus Balance 2027
Saturday 23 January, 8:00 AM · Auditorium 900, UCC, and online in the app
Register free: live.bcilfoundation.org/register/fcb27-registration';
begin
  select id into org from profiles where is_org limit 1;
  if org is null then raise exception 'BCIL Foundation account not found'; end if;

  for p in select id from profiles where id <> org loop
    r := null;
    select a.room_id into r from room_members a
      join room_members b on b.room_id = a.room_id
      join rooms x on x.id = a.room_id
      where x.kind = 'dm' and a.user_id = org and b.user_id = p.id limit 1;
    if r is null then
      insert into rooms (name, kind) values ('Direct message', 'dm') returning id into r;
      insert into room_members (room_id, user_id) values (r, org), (r, p.id);
    end if;
    if exists (select 1 from messages where room_id = r and user_id = org and body like '📰 BCIL Foundation Newsletter · January 2027%') then continue; end if;
    begin
      insert into messages (room_id, user_id, body, attachment_url, attachment_name, attachment_type)
        values (r, org, msg, img, 'Founder''s Message 2027.jpg', 'image');   -- also sends the phone notification
      sent := sent + 1;
    exception when others then raise notice 'skipped %: %', p.id, sqlerrm;   -- e.g. someone who blocked the account
    end;
  end loop;
  raise notice 'Newsletter sent: %', sent;
end $$;

select 'newsletter sent' as status,
  (select count(*) from messages where body like '📰 BCIL Foundation Newsletter · January 2027%') as people_with_it,
  (select count(*) from profiles where not is_org) as members;
