-- Coming back (ticket 08): the designer's Artefacts, most recently used first, and the Thread to
-- open on sign-in picked the same way. An Artefact was last used at its latest turn, or at its
-- upload if it has no turns yet. Row-level security keeps both to the designer's own work.

-- Each of the designer's Artefacts, with its first Thread and when it was last used.
create function public.list_artefacts()
returns json language sql stable set search_path = '' as $$
  select coalesce(json_agg(json_build_object('artefact_id', l.id, 'thread_id', l.thread_id, 'last_used', l.last_used)
                           order by l.last_used desc, l.id), '[]')
  from (
    select a.id,
           (select t.id from public.threads t where t.artefact_id = a.id order by t.n limit 1) as thread_id,
           greatest(a.created_at, (select max(u.created_at) from public.turns u
                                   join public.threads t on t.id = u.thread_id
                                   where t.artefact_id = a.id)) as last_used
    from public.artefacts a
  ) l
$$;

-- The first Thread of the designer's most recently used Artefact, or null if they have none yet.
create or replace function public.latest_thread()
returns uuid language sql stable set search_path = '' as $$
  select (public.list_artefacts() -> 0 ->> 'thread_id')::uuid
$$;

revoke all on function public.list_artefacts from public, anon;
grant execute on function public.list_artefacts to authenticated;

create index on public.turns (thread_id, created_at);
