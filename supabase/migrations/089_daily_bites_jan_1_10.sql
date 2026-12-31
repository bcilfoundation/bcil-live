-- 089: Daily Bites for 1–10 January 2027 (posted at 6:00 Ghana time by send_daily_quote).
-- From 3 January the same words are also the captions for the FCB 2027 countdown flyers. Safe to run twice.
insert into public.quotes (show_on, body, author, theme) values
 (date '2027-01-01', 'A new year is a blank page. Write your plan before the year writes it for you.', 'BCIL Foundation', 'New Year'),
 (date '2027-01-02', 'Write the vision, and make it plain upon tables, that he may run that readeth it.', 'Habakkuk 2:2', 'New Year'),
 (date '2027-01-03', 'Balance is not doing everything at once. It is giving the right things your time, one day at a time.', 'Finding Campus Balance', 'Finding Campus Balance'),
 (date '2027-01-04', 'Your grades matter. So do your friendships, your rest and your faith. Neglect none of them.', 'Finding Campus Balance', 'Finding Campus Balance'),
 (date '2027-01-05', 'Small daily choices build the student you will be at graduation.', 'BCIL Foundation', 'Finding Campus Balance'),
 (date '2027-01-06', 'Wisdom is the principal thing; therefore get wisdom: and with all thy getting get understanding.', 'Proverbs 4:7', 'Finding Campus Balance'),
 (date '2027-01-07', 'Before you post, pause. Your online life is part of your character.', 'Finding Campus Balance', 'Finding Campus Balance'),
 (date '2027-01-08', 'Ask for help early. Mentors can only walk with you if you let them in.', 'BCIL Foundation', 'Finding Campus Balance'),
 (date '2027-01-09', 'Money spent without a plan disappears. Money with a plan works for you.', 'Finding Campus Balance', 'Finding Campus Balance'),
 (date '2027-01-10', 'You are not too young to lead. Start by leading yourself well.', 'BCIL Foundation', 'Finding Campus Balance')
on conflict (show_on) do update set body = excluded.body, author = excluded.author, theme = excluded.theme;

select show_on, author, left(body, 50) as bite from public.quotes where show_on between date '2027-01-01' and date '2027-01-10' order by show_on;
