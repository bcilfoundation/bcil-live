-- Admins can delete a form response (e.g. test entries). Any gift linked to it keeps its record (link set to null).
drop policy if exists "admins delete responses" on public.form_responses;
create policy "admins delete responses" on public.form_responses for delete to authenticated using (is_admin());
select 'delete responses ready' as status;
