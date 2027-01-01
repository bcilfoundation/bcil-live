-- January 2027 newsletter DMs, in two messages (a chat message can hold at most 2,000 characters,
-- so 090's single message was rejected for everyone). 090 already added the Home card and the email.
-- Safe to run twice: anyone who already has it is skipped.
do $$
declare
  org uuid; p record; r uuid; sent int := 0;
  img text := 'https://live.bcilfoundation.org/newsletter/founders-message-2027.jpg';
  m1 text := '📰 BCIL Foundation Newsletter · January 2027
Theme of the year: There Is Always Room for Improvement

✉️ Founder''s Message 2027

What if our greatest achievement today is only the starting point of what we can achieve tomorrow?

In 2026, we challenged ourselves to turn our potential into outcomes. In 2027, we challenge ourselves to go beyond those outcomes. We must not allow the satisfaction of yesterday''s achievements to become the limitation of tomorrow''s possibilities.

Our theme, "There Is Always Room for Improvement," reminds us that success is not the end of growth, excellence is not a permanent destination, and progress is a continuous responsibility.

Where we have failed, we must learn.
Where we have succeeded, we must build.
Where we have fallen short, we must improve.
Where we have excelled, we must raise the standard.

At BCIL Foundation, we believe that every generation should do better than the one before it. Our responsibility is not simply to become better ourselves, but to create opportunities for others to become better than us. Our experiences should become their blueprint, our mistakes their lessons, and our achievements their starting point.

That is what it means to groom generational leaders.

(continued in the next message 👇)';
  m2 text := '📰 Newsletter · January 2027 (part 2)

As we journey through 2027, let us challenge ourselves with three simple questions:
• What can I do better?
• What can I do differently?
• What more can I do?

Improvement does not always require extraordinary actions. Sometimes, it requires greater consistency, better discipline, deeper commitment and the courage to challenge our own standards.

Let us celebrate progress without embracing complacency. Let us pursue excellence without losing humility. Above all, let our improvement translate into meaningful impact in the lives of others.

Yesterday''s best must not become tomorrow''s limit.
There is always more to learn.
There is always more to achieve.
There is always more impact to make.
There is always room for improvement.

Welcome to 2027!

Solomon Agbesi
Founder, BCIL Foundation
Grooming Generational Leaders

📅 Reminder: Finding Campus Balance 2027
Saturday 23 January 2027, 8:00 AM
Auditorium 900, University of Cape Coast, and online in the app
Start the year by improving your balance. Register free:
live.bcilfoundation.org/register/fcb27-registration';
begin
  select id into org from profiles where is_org limit 1;
  if org is null then raise exception 'BCIL Foundation account not found'; end if;

  for p in select id from profiles where id <> org loop
    r := null;
    select m1r.room_id into r from room_members m1r
      join room_members m2r on m2r.room_id = m1r.room_id
      join rooms x on x.id = m1r.room_id
      where x.kind = 'dm' and m1r.user_id = org and m2r.user_id = p.id limit 1;
    if r is null then
      insert into rooms (name, kind) values ('Direct message', 'dm') returning id into r;
      insert into room_members (room_id, user_id) values (r, org), (r, p.id);
    end if;
    if exists (select 1 from messages where room_id = r and user_id = org and body like '📰 BCIL Foundation Newsletter · January 2027%') then continue; end if;
    begin
      insert into messages (room_id, user_id, body, attachment_url, attachment_name, attachment_type)
        values (r, org, m1, img, 'Founder''s Message 2027.jpg', 'image');   -- also sends the phone notification
      insert into messages (room_id, user_id, body) values (r, org, m2);
      sent := sent + 1;
    exception when others then raise notice 'skipped %: %', p.id, sqlerrm;   -- e.g. someone who blocked the account
    end;
  end loop;
  raise notice 'Newsletter sent: %', sent;
end $$;

select 'newsletter sent' as status,
  (select count(*) from messages where body like '📰 BCIL Foundation Newsletter · January 2027%') as people_with_it,
  (select count(*) from profiles where not is_org) as members;
