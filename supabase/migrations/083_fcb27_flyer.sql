-- Finding Campus Balance 2027 main flyer, 7 Dec 2026:
-- a DM to every member and a post in every group chat from the BCIL Foundation account,
-- and a big featured banner at the top of Home (sort -1), replacing the teaser card, until the event on 23 January.
-- Safe to run twice: anyone or any group that already has it is skipped.
do $$
declare
  org uuid; p record; g record; r uuid; dms int := 0; groups int := 0;
  img text := 'https://live.bcilfoundation.org/flyers/fcb27-flyer.jpg';
  msg text := '🚨 IT''S HERE! Finding Campus Balance 2027 🎓✨

🎙️ Host: Solomon Agbesi
🌟 Prof. Eunice Amissah, Director, CEGRAD
🌟 Prof. Georgina Yaa Oduro, Head, Dept. of Sociology and Anthropology

📅 Saturday 23 January 2027 · 8:00 AM
📍 Auditorium 900, University of Cape Coast

🎟️ Free entry. Register now 👉 https://live.bcilfoundation.org/fcb';
begin
  select id into org from profiles where is_org limit 1;
  if org is null then raise exception 'BCIL Foundation account not found'; end if;

  -- every member's DMs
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
    if exists (select 1 from messages where room_id = r and user_id = org and attachment_url = img) then continue; end if;
    begin
      insert into messages (room_id, user_id, body, attachment_url, attachment_name, attachment_type)
        values (r, org, msg, img, 'Finding Campus Balance 2027.jpg', 'image');
      dms := dms + 1;
    exception when others then null;   -- e.g. someone who blocked the account
    end;
  end loop;

  -- every group chat (community groups, announcements and Campus Sync clubs)
  for g in select id from rooms where kind in ('group', 'announcements') loop
    if exists (select 1 from messages where room_id = g.id and user_id = org and attachment_url = img) then continue; end if;
    if not exists (select 1 from room_members where room_id = g.id and user_id = org) then
      insert into room_members (room_id, user_id) values (g.id, org);
    end if;
    begin
      insert into messages (room_id, user_id, body, attachment_url, attachment_name, attachment_type)
        values (g.id, org, msg, img, 'Finding Campus Balance 2027.jpg', 'image');
      groups := groups + 1;
    exception when others then null;
    end;
  end loop;
  raise notice 'Flyer sent to % DMs and % groups', dms, groups;
end $$;

-- Home card: take down the teaser, show the flyer until the event
update public.home_posts set published = false where image_url = 'https://live.bcilfoundation.org/flyers/fcb27-teaser.png';
insert into public.home_posts (title, body, image_url, link_url, link_label, ends_on, published, sort)
select 'Finding Campus Balance 2027',
       'Saturday 23 January 2027, 8:00 AM, Auditorium 900, University of Cape Coast. With Prof. Eunice Amissah and Prof. Georgina Yaa Oduro, hosted by Solomon Agbesi. Free entry.',
       'https://live.bcilfoundation.org/flyers/fcb27-flyer.jpg',
       '/register/fcb27-registration', 'Register free', date '2027-01-23', true, -1
where not exists (select 1 from public.home_posts where image_url = 'https://live.bcilfoundation.org/flyers/fcb27-flyer.jpg');

select 'FCB 2027 flyer = posted' as status;
