-- BCIL Foundation Newsletter, January 2027: Founder's Message, "There Is Always Room for Improvement",
-- with a reminder about Finding Campus Balance 2027.
-- 1) A card on Home (until 23 Jan).
-- 2) The newsletter in every member's DMs from the BCIL Foundation account, with the Founder's Message card.
-- 3) The email version, stored as issue '2027-01' for the send-newsletter function.
-- Safe to run twice: anyone who already has it is skipped.
do $$
declare
  org uuid; p record; r uuid; sent int := 0;
  img text := 'https://live.bcilfoundation.org/newsletter/founders-message-2027.jpg';
  msg text := '📰 BCIL Foundation Newsletter · January 2027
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
    select m1.room_id into r from room_members m1
      join room_members m2 on m2.room_id = m1.room_id
      join rooms x on x.id = m1.room_id
      where x.kind = 'dm' and m1.user_id = org and m2.user_id = p.id limit 1;
    if r is null then
      insert into rooms (name, kind) values ('Direct message', 'dm') returning id into r;
      insert into room_members (room_id, user_id) values (r, org), (r, p.id);
    end if;
    if exists (select 1 from messages where room_id = r and user_id = org and body like '📰 BCIL Foundation Newsletter · January 2027%') then continue; end if;
    begin
      insert into messages (room_id, user_id, body, attachment_url, attachment_name, attachment_type)
        values (r, org, msg, img, 'Founder''s Message 2027.jpg', 'image');   -- also sends the phone notification
      sent := sent + 1;
    exception when others then null;   -- e.g. someone who blocked the account
    end;
  end loop;
  raise notice 'Newsletter sent: %', sent;
end $$;

insert into public.home_posts (title, body, image_url, link_url, link_label, ends_on, published, sort)
select 'Founder''s Message 2027: There Is Always Room for Improvement',
       'Our theme for 2027. Read Solomon''s full message in your Chats from BCIL Foundation, and register for Finding Campus Balance 2027 on 23 January.',
       'https://live.bcilfoundation.org/newsletter/founders-message-2027.jpg',
       '/chat', 'Read the full message', date '2027-01-23', true, 0
where not exists (select 1 from public.home_posts where image_url = 'https://live.bcilfoundation.org/newsletter/founders-message-2027.jpg');

insert into public.newsletters (issue, subject, html) values ('2027-01',
'BCIL Foundation Newsletter · January 2027: There Is Always Room for Improvement',
$html$<div style="background:#eef1f6;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:auto;background:#ffffff;border-radius:14px;overflow:hidden">
  <div style="background:#13294b;padding:28px 28px 22px;border-bottom:4px solid #c9a227">
    <div style="color:#c9a227;font-size:13px;font-weight:bold;letter-spacing:2px">BCIL FOUNDATION NEWSLETTER · JANUARY 2027</div>
    <div style="color:#ffffff;font-size:26px;font-weight:bold;margin-top:8px;line-height:1.2">There Is Always Room for Improvement</div>
    <div style="color:#c9d3ea;font-size:14px;margin-top:6px">Our theme for 2027 · A message from our founder</div>
  </div>
  <img src="https://live.bcilfoundation.org/newsletter/founders-message-2027.jpg" alt="Founder's Message 2027: There Is Always Room for Improvement" width="560" style="display:block;width:100%;height:auto;border:0">
  <div style="padding:24px 28px;color:#13294b;font-size:15px;line-height:1.6">
    <p style="font-family:Georgia,serif;font-style:italic;font-size:18px;line-height:1.5;border-left:4px solid #c9a227;padding-left:14px;margin:0 0 18px">What if our greatest achievement today is only the starting point of what we can achieve tomorrow?</p>
    <p>In 2026, we challenged ourselves to turn our potential into outcomes. In 2027, we challenge ourselves to go beyond those outcomes. We must not allow the satisfaction of yesterday's achievements to become the limitation of tomorrow's possibilities.</p>
    <p>Our theme, <b>"There Is Always Room for Improvement,"</b> reminds us that success is not the end of growth, excellence is not a permanent destination, and progress is a continuous responsibility.</p>
    <div style="background:#f7f4ea;border-radius:8px;padding:14px 18px;margin:18px 0;font-weight:bold;color:#7a5c05;line-height:1.8">
      Where we have failed, we must learn.<br>Where we have succeeded, we must build.<br>Where we have fallen short, we must improve.<br>Where we have excelled, we must raise the standard.
    </div>
    <p>At BCIL Foundation, we believe that every generation should do better than the one before it. Our responsibility is not simply to become better ourselves, but to create opportunities for others to become better than us. Our experiences should become their blueprint, our mistakes their lessons, and our achievements their starting point.</p>
    <p><b>That is what it means to groom generational leaders.</b></p>
    <p style="margin-bottom:6px">As we journey through 2027, let us challenge ourselves with three simple questions:</p>
    <ul style="margin:0 0 14px;padding-left:22px;font-weight:bold">
      <li>What can I do better?</li><li>What can I do differently?</li><li>What more can I do?</li>
    </ul>
    <p>Improvement does not always require extraordinary actions. Sometimes, it requires greater consistency, better discipline, deeper commitment and the courage to challenge our own standards.</p>
    <p>Let us celebrate progress without embracing complacency. Let us pursue excellence without losing humility. Above all, let our improvement translate into meaningful impact in the lives of others.</p>
    <p style="font-weight:bold">Yesterday's best must not become tomorrow's limit.<br>There is always more to learn.<br>There is always more to achieve.<br>There is always more impact to make.<br><span style="color:#b48a16">There is always room for improvement.</span></p>
    <p style="font-size:17px;font-weight:bold;color:#b48a16">Welcome to 2027!</p>
    <p style="margin-bottom:0"><b>Solomon Agbesi</b><br>Founder, BCIL Foundation<br><i>Grooming Generational Leaders</i></p>
  </div>
  <div style="margin:0 28px 26px;border:2px solid #c9a227;border-radius:12px;padding:18px 20px;color:#13294b">
    <div style="color:#b48a16;font-size:12px;font-weight:bold;letter-spacing:2px">REMINDER</div>
    <div style="font-size:19px;font-weight:bold;margin-top:4px">Finding Campus Balance 2027</div>
    <div style="font-size:15px;line-height:1.6;margin-top:6px">Saturday 23 January 2027, 8:00 AM<br>Auditorium 900, University of Cape Coast, and online in the app</div>
    <div style="font-size:15px;line-height:1.6;margin-top:8px">Start the year by improving your balance. Registration is free.</div>
    <div style="text-align:center;margin-top:16px"><a href="https://live.bcilfoundation.org/register/fcb27-registration" style="display:inline-block;background:#c9a227;color:#13294b;padding:13px 24px;border-radius:999px;text-decoration:none;font-weight:bold">Register for FCB 2027</a></div>
  </div>
  <div style="background:#13294b;color:#ffffff;text-align:center;padding:18px;font-size:13px">
    <div style="color:#c9a227;font-weight:bold">Grooming Generational Leaders</div>
    <div style="margin-top:4px"><a href="https://live.bcilfoundation.org" style="color:#ffffff">live.bcilfoundation.org</a></div>
    <div style="margin-top:8px;color:#aab6cc;font-size:11px">You're receiving this because you have a BCIL Foundation account.</div>
  </div>
</div></div>$html$)
on conflict (issue) do update set subject = excluded.subject, html = excluded.html;

select 'newsletter sent' as status,
  (select count(*) from messages where body like '📰 BCIL Foundation Newsletter · January 2027%') as people_with_it;
