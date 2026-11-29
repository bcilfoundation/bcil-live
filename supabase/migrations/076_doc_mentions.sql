-- Tag people in document comments with @. Tagged people get an in-app alert and an email.
alter table public.doc_comments add column if not exists mentions uuid[] not null default '{}';
alter table public.doc_comments add column if not exists mention_emailed_at timestamptz;

-- everyone who can open a document: its owner, the mentor and mentee for mentorship files, and staff
create or replace function public.doc_member_ids(p_doc bigint) returns setof uuid
language sql stable security definer set search_path = public as $$
  select d.owner_id from documents d where d.id = p_doc and d.owner_id is not null
  union select m.mentor_id from documents d join mentorships m on d.context = 'mentorship' and m.id = d.ref_id where d.id = p_doc
  union select m.mentee_id from documents d join mentorships m on d.context = 'mentorship' and m.id = d.ref_id where d.id = p_doc
  union select p.id from profiles p where p.role in ('admin', 'moderator')
$$;
revoke all on function public.doc_member_ids(bigint) from public, anon, authenticated;

-- the people you can tag on a document (only for people who can open it themselves)
create or replace function public.doc_people(p_doc bigint) returns table (id uuid, full_name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.avatar_url from profiles p
  where can_see_doc(p_doc) and p.id in (select doc_member_ids(p_doc)) and p.id <> auth.uid()
  order by p.full_name
$$;
grant execute on function public.doc_people(bigint) to authenticated;

-- keep only tags of people who can open the document
create or replace function public.doc_comment_clean_mentions() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.mentions := coalesce(array(select distinct u from unnest(new.mentions) u
    where u <> new.user_id and u in (select doc_member_ids(new.document_id))), '{}');
  return new;
end $$;
drop trigger if exists doc_comments_clean_mentions on public.doc_comments;
create trigger doc_comments_clean_mentions before insert on public.doc_comments for each row execute function public.doc_comment_clean_mentions();

-- alerts: tagged people get "tagged you"; everyone else involved gets the usual "commented"
create or replace function public.notify_doc_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare d documents; nm text;
begin
  select * into d from documents where id = new.document_id;
  select full_name into nm from profiles where id = new.user_id;
  insert into notifications (user_id, kind, actor_id, link, body)
    select u, 'doc', new.user_id, '/doc/' || d.id || '?c=' || new.id,
      '🏷️ ' || coalesce(nm, 'Someone') || ' tagged you in a comment on ' || left(d.name, 50) || ': ' || left(new.body, 60)
    from unnest(new.mentions) u where u <> new.user_id;
  insert into notifications (user_id, kind, actor_id, link, body)
    select distinct u, 'doc', new.user_id, '/doc/' || d.id || '?c=' || new.id,
      '💬 ' || coalesce(nm, 'Someone') || ' commented on ' || left(d.name, 50) || ': ' || left(new.body, 60)
    from (
      select d.owner_id as u
      union select m.mentor_id from mentorships m where d.context = 'mentorship' and m.id = d.ref_id
      union select m.mentee_id from mentorships m where d.context = 'mentorship' and m.id = d.ref_id
      union select m.assigned_to from meeting_requests m where d.context = 'meeting' and m.id = d.ref_id
      union select c.user_id from doc_comments c where c.document_id = d.id
      union select p.id from profiles p where d.context in ('meeting', 'form') and p.role = 'admin' and new.user_id = d.owner_id
    ) t where u is not null and u <> new.user_id and not (u = any(new.mentions));
  return new;
end $$;

select 'doc mentions ready' as status;
