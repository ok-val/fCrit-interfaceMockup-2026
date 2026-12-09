-- Artefact names (ticket 20): each Artefact can be given a name, shown on its tile in the
-- Artefact list. Until it is, it has none here, and the server calls it "Untitled" followed by
-- the kind its Anatomy says it is.

alter table public.artefacts
  add column name text check (name is null or (name = btrim(name) and length(name) between 1 and 200));

grant update (name) on public.artefacts to authenticated;

-- Each of the designer's Artefacts, as before. New here: its name, null until it is given one, and
-- the kind of thing its Anatomy says it is, from which the server makes the name until then.
create or replace function public.list_artefacts()
returns json language sql stable set search_path = '' as $$
  select coalesce(json_agg(json_build_object('artefact_id', l.id, 'thread_id', l.thread_id, 'last_used', l.last_used,
                                             'name', l.name, 'kind', l.kind)
                           order by l.last_used desc, l.id), '[]')
  from (
    select a.id, a.name, a.anatomy -> 'artefact' ->> 'kind' as kind,
           (select t.id from public.threads t where t.artefact_id = a.id
            order by greatest(t.created_at, (select max(u.created_at) from public.turns u where u.thread_id = t.id)) desc, t.n desc
            limit 1) as thread_id,
           greatest(a.created_at, (select max(u.created_at) from public.turns u
                                   join public.threads t on t.id = u.thread_id
                                   where t.artefact_id = a.id)) as last_used
    from public.artefacts a
  ) l
$$;

-- Name an Artefact; false if there is no such Artefact among the designer's own.
create function public.rename_artefact(p_artefact_id uuid, p_name text)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.artefacts set name = p_name where id = p_artefact_id;
  return found;
end $$;

revoke all on function public.rename_artefact from public, anon;
grant execute on function public.rename_artefact to authenticated;
