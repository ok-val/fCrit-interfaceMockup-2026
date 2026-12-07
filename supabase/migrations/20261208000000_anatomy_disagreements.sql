-- Anatomy disagreements (ticket 13): what the designer says a piece of the Anatomy is, whether two
-- pieces are one, and their own names for pieces. fCrit's original stays untouched in
-- artefacts.anatomy; these are laid over it on each turn (lib/disagreements.mjs), newest last.
-- Like the Anatomy, they never reach the page.

create table public.anatomy_claims (
  n bigint generated always as identity primary key, -- in the order they were made
  owner uuid not null default auth.uid(),
  turn_id uuid not null, -- the designer's turn that said it
  kind text not null check (kind in ('reading', 'join', 'name')),
  pieces jsonb not null, -- ids in the Anatomy: one, or two for a join
  words text, -- the reading or the name
  one boolean, -- for a join: whether the pieces are one
  settled boolean not null, -- false: a dispute about plain pieces, yet to be shown
  check (jsonb_array_length(pieces) = case kind when 'join' then 2 else 1 end),
  check ((kind = 'join') = (one is not null) and (kind = 'join') = (words is null)),
  foreign key (turn_id, owner) references public.turns (id, owner) on delete cascade
);

create index on public.anatomy_claims (turn_id);

alter table public.anatomy_claims enable row level security;
revoke all on public.anatomy_claims from anon, authenticated;
grant select, insert on public.anatomy_claims to authenticated;
create policy "own rows" on public.anatomy_claims to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- fCrit's turn (see save_turn) and what the designer's turn p_user_turn said about the Anatomy,
-- saved together or not at all.
create function public.save_fcrit_turn(p_thread_id uuid, p_text text, p_marks jsonb, p_user_turn int, p_claims jsonb)
returns json language plpgsql set search_path = '' as $$
declare
  v_saved json := public.save_turn(p_thread_id, 'fcrit', p_text, p_marks);
  v_turn uuid;
begin
  select id into strict v_turn from public.turns where thread_id = p_thread_id and n = p_user_turn and author = 'user';
  insert into public.anatomy_claims (turn_id, kind, pieces, words, one, settled)
  select v_turn, c->>'kind', c->'pieces', c->>'words', (c->>'one')::boolean, (c->>'settled')::boolean
  from jsonb_array_elements(p_claims) with ordinality as e (c, i) order by i;
  return v_saved;
end $$;

-- Everything a Thread's page and fCrit's next turn need, or null if the Thread isn't visible.
-- New here: what the designer has said about the Anatomy, in any Thread, oldest first.
create or replace function public.open_thread(p_thread_id uuid)
returns json language sql stable set search_path = '' as $$
  select json_build_object(
    'artefact_id', a.id,
    'thread_id', t.id,
    'thread_n', t.n,
    'anatomy', a.anatomy,
    'claims', coalesce((select json_agg(json_build_object('kind', c.kind, 'pieces', c.pieces, 'words', c.words,
                                                          'one', c.one, 'settled', c.settled)
                                        order by c.n)
                        from public.anatomy_claims c
                        join public.turns u on u.id = c.turn_id
                        join public.threads th on th.id = u.thread_id
                        where th.artefact_id = a.id), '[]'),
    'image', (select json_build_object('id', i.id, 'path', i.path, 'width', i.width, 'height', i.height)
              from public.images i where i.artefact_id = a.id order by i.created_at, i.id limit 1),
    'turns', public.thread_turns(t.id),
    'marks', coalesce((select json_agg(json_build_object('id', m.id, 'cx', m.cx, 'cy', m.cy, 'r', m.r,
                                                         'author', u.author, 'turn_n', u.n, 'thread_n', th.n)
                                       order by m.created_at, th.n, u.n)
                       from public.marks m
                       join public.turns u on u.id = m.turn_id
                       join public.threads th on th.id = u.thread_id
                       where th.artefact_id = a.id), '[]'),
    'insights', coalesce((select json_agg(json_build_object(
                                   'id', k.id, 'thread_n', th.n, 'turn_n', u.n, 'author', u.author,
                                   'start', k.span_start, 'end', k.span_end,
                                   'phrase', public.span_words(u.text, k.span_start, k.span_end),
                                   'kept_at', k.kept_at,
                                   'marks', coalesce((select json_agg(x.id) from (
                                                        select m.id from public.marks m where m.turn_id = u.id
                                                        union
                                                        select f.mark_id from public.mark_references f where f.turn_id = u.id) x), '[]'))
                                 order by k.kept_at, k.id)
                          from public.insights k
                          join public.turns u on u.id = k.turn_id
                          join public.threads th on th.id = u.thread_id
                          where th.artefact_id = a.id), '[]'),
    'threads', (select json_agg(public.thread_view(th.id) order by th.n) from public.threads th where th.artefact_id = a.id)
  )
  from public.threads t join public.artefacts a on a.id = t.artefact_id
  where t.id = p_thread_id
$$;

revoke all on function public.save_fcrit_turn from public, anon;
grant execute on function public.save_fcrit_turn to authenticated;
