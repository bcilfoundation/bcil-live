-- 087: BCIL Foundation app is live on Google Play (10 Dec 2026): a message to every member and every group chat
-- from the BCIL Foundation account, and a Home card until the end of December. Safe to run twice.
do $$
declare
  org uuid; p record; g record; r uuid; dms int := 0; groups int := 0;
  img text := 'https://live.bcilfoundation.org/flyers/google-play.jpg';
  msg text := '🎉 BCIL Foundation is now on Google Play!

Live sessions, mentorship, Daily Bites, programmes like Finding Campus Balance 2027 and your Campus Sync group, all in one free app. Please rate it and tell a friend.

📲 Get it here: https://play.google.com/store/apps/details?id=org.bcilfoundation.live

Already installed the app from our website download? If Google Play will not update it or says "App not installed", uninstall the old app first, then install it from Google Play and sign in again. Your account stays the same.

🍎 iPhone: the App Store version is on its way. For now, open live.bcilfoundation.org in Safari and add it to your Home Screen.';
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
        values (r, org, msg, img, 'BCIL Foundation on Google Play.jpg', 'image');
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
        values (g.id, org, msg, img, 'BCIL Foundation on Google Play.jpg', 'image');
      groups := groups + 1;
    exception when others then null;
    end;
  end loop;
  raise notice 'Google Play news sent to % DMs and % groups', dms, groups;
end $$;

insert into public.home_posts (title, body, image_url, link_url, link_label, ends_on, published, sort)
select 'BCIL Foundation is now on Google Play',
       'Get the free app for Android: live sessions, mentorship, Daily Bites and programmes in one place. iPhone version coming soon.',
       'https://live.bcilfoundation.org/flyers/google-play.jpg',
       'https://play.google.com/store/apps/details?id=org.bcilfoundation.live', 'Get it on Google Play', date '2026-12-31', true, 1
where not exists (select 1 from public.home_posts where image_url = 'https://live.bcilfoundation.org/flyers/google-play.jpg');

select 'Google Play announcement = posted' as status;
