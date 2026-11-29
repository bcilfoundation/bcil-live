-- Ticket scanners: volunteers who can only check people in at events (nothing else in the app),
-- and finding a ticket by the person's name or phone, not just its code.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('member', 'mentor', 'moderator', 'admin', 'scanner'));

create or replace function public.can_scan() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator', 'scanner'))
$$;

create or replace function public.check_in(p_ticket uuid) returns table (name text, form_title text, already boolean, paid boolean, fee boolean, status text)
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not can_scan() then raise exception 'Only BCIL Foundation staff and ticket scanners can check people in'; end if;
  select fr.id, fr.answers, fr.checked_in_at, fr.paid_at, fr.status, fr.guest_name, f.title, f.fee_pesewas, p.full_name
    into r from form_responses fr join forms f on f.id = fr.form_id left join profiles p on p.id = fr.user_id where fr.ticket = p_ticket;
  if not found then raise exception 'Ticket not found'; end if;
  if r.checked_in_at is null then update form_responses set checked_in_at = now() where id = r.id; end if;
  return query select coalesce(r.answers->>'full_name', r.answers->>'name', r.guest_name, r.full_name), r.title, r.checked_in_at is not null, r.paid_at is not null, r.fee_pesewas is not null, r.status;
end $$;

-- search tickets by name or phone (at least 2 letters); newest registrations first
create or replace function public.checkin_search(p_q text) returns table (ticket uuid, name text, phone text, form_title text, checked_in boolean)
language plpgsql stable security definer set search_path = public as $$
declare q text := trim(coalesce(p_q, ''));
begin
  if not can_scan() then raise exception 'Only BCIL Foundation staff and ticket scanners can check people in'; end if;
  if length(q) < 2 then return; end if;
  return query
    select fr.ticket, coalesce(fr.answers->>'full_name', fr.answers->>'name', fr.guest_name, p.full_name),
      coalesce(fr.guest_phone, fr.answers->>'phone', fr.answers->>'phone_number'), f.title, fr.checked_in_at is not null
    from form_responses fr join forms f on f.id = fr.form_id left join profiles p on p.id = fr.user_id
    where fr.ticket is not null and fr.created_at > now() - interval '1 year'
      and (coalesce(fr.answers->>'full_name', fr.answers->>'name', fr.guest_name, p.full_name, '') ilike '%' || q || '%'
        or regexp_replace(coalesce(fr.guest_phone, fr.answers->>'phone', fr.answers->>'phone_number', ''), '\D', '', 'g') like '%' || nullif(regexp_replace(q, '\D', '', 'g'), '') || '%')
    order by fr.created_at desc
    limit 15;
end $$;
grant execute on function public.checkin_search(text) to authenticated;

select 'ticket scanners ready' as status;
