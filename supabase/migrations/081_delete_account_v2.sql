-- Delete my account, rebuilt so it keeps working as the app grows.
-- Finds every table linked to the member automatically instead of a fixed list.
--   • Gifts and payments: kept for the BCIL Foundation accounts, but no longer linked to the person.
--   • Event registrations and form answers: kept for attendance numbers, with the name, email and
--     phone (and any name/email/phone answers) removed.
--   • Everything else (profile, messages, posts, friends, saved items, plans, requests): deleted.
-- The BCIL Foundation organisation account can't be deleted this way.

-- Deletes rows from a table, first clearing any rows elsewhere that point at them
-- (for links that don't delete or clear themselves). Internal helper; not callable by members.
create or replace function public.purge_rows(t regclass, cond text, depth int default 0) returns void
language plpgsql security definer set search_path = public as $$
declare fk record;
begin
  if depth > 5 then raise exception 'Too many linked records to delete safely'; end if;
  for fk in
    select c.conrelid::regclass as child, ca.attname as child_col, pa.attname as parent_col, ca.attnotnull as notnull
    from pg_constraint c
    join pg_attribute ca on ca.attrelid = c.conrelid and ca.attnum = c.conkey[1]
    join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = c.confkey[1]
    where c.contype = 'f' and c.confrelid = t and c.confdeltype not in ('c', 'n', 'd')
      and c.conrelid <> t and array_length(c.conkey, 1) = 1
  loop
    if fk.child in ('public.gifts'::regclass, 'public.form_responses'::regclass) and not fk.notnull then
      execute format('update %s set %I = null where %I in (select %I from %s where %s)', fk.child, fk.child_col, fk.child_col, fk.parent_col, t, cond);
    else
      perform public.purge_rows(fk.child, format('%I in (select %I from %s where %s)', fk.child_col, fk.parent_col, t, cond), depth + 1);
    end if;
  end loop;
  execute format('delete from %s where %s', t, cond);
end $$;
revoke all on function public.purge_rows(regclass, text, int) from public, anon, authenticated;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  me uuid := auth.uid();
  fk record;
  -- columns that say who a row belongs to: those rows are deleted. Other nullable links
  -- (created_by, host_id, assigned_to, handled_by…) are just cleared so shared content stays.
  owner_cols text[] := array['user_id','id','requester','reporter','reporter_id','mentee_id','mentor_id',
    'viewer_id','blocker','blocked','addressee','actor_id','owner_id'];
begin
  if me is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from public.profiles where id = me and is_org) then
    raise exception 'The BCIL Foundation organisation account can''t be deleted from the app';
  end if;

  -- Gifts and payments: keep for the accounts, unlinked from the person
  update public.gifts set user_id = null, anonymous = true where user_id = me;

  -- Registrations and form answers: keep, but remove name, email and phone answers
  update public.form_responses r set
    answers = coalesce((
      select jsonb_object_agg(k, v) from jsonb_each(r.answers) as a(k, v)
      where not exists (
        select 1 from public.forms f, jsonb_array_elements(f.fields) fld
        where f.id = r.form_id and fld->>'key' = a.k
          and (fld->>'type' in ('email', 'tel') or fld->>'label' ~* '(name|e-?mail|phone|whats ?app|contact|address)')
      ) and a.k !~* '(name|e-?mail|phone|whats ?app|contact)'
    ), '{}'::jsonb),
    guest_name = null, guest_email = null, guest_phone = null, user_id = null
  where r.user_id = me;

  -- Everything else that points at the member
  for fk in
    select c.conrelid::regclass as tbl, a.attname as col, a.attnotnull as notnull, c.confdeltype as on_delete
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass)
      and c.connamespace = 'public'::regnamespace and c.conrelid <> 'public.profiles'::regclass
      and array_length(c.conkey, 1) = 1
  loop
    if fk.tbl in ('public.gifts'::regclass, 'public.form_responses'::regclass) then
      continue;                                   -- handled above
    elsif not fk.notnull and not (fk.col = any(owner_cols)) then
      execute format('update %s set %I = null where %I = %L', fk.tbl, fk.col, fk.col, me);
    else
      perform public.purge_rows(fk.tbl, format('%I = %L', fk.col, me));
    end if;
  end loop;

  perform public.purge_rows('public.profiles'::regclass, format('id = %L', me));
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

select 'delete account = ready' as status;
