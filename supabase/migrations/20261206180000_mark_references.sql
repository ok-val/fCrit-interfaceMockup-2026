-- Mark References (ticket 09): a turn pointing at an Artefact Mark that an earlier turn made, in
-- the same Thread or another one. save_turn records them from the {<mark id>} tags in a turn's
-- text. The mark itself is untouched: it keeps its author and making turn.

alter table public.marks add unique (id, owner);

create table public.mark_references (
  owner uuid not null default auth.uid(),
  turn_id uuid not null,
  mark_id uuid not null,
  primary key (turn_id, mark_id),
  foreign key (turn_id, owner) references public.turns (id, owner) on delete cascade,
  foreign key (mark_id, owner) references public.marks (id, owner) on delete cascade
);

create index on public.mark_references (mark_id);

alter table public.mark_references enable row level security;
revoke all on public.mark_references from anon, authenticated;
grant select, insert on public.mark_references to authenticated;
create policy "own rows" on public.mark_references to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- Turns saved before this migration.
insert into public.mark_references (owner, turn_id, mark_id)
select distinct u.owner, u.id, m.id
from public.turns u
cross join lateral regexp_matches(u.text, '\{([^{}]+)\}', 'g') as tag
join public.marks m on m.id::text = tag[1] and m.owner = u.owner
where m.turn_id <> u.id;

-- One turn, the marks it makes and its Mark References, saved together or not at all. Every
-- {<mark id>} in the text must be a mark on the Thread's Artefact, and every mark the turn makes
-- must be in its text. New here: the Mark References.
create or replace function public.save_turn(p_thread_id uuid, p_author text, p_text text, p_marks jsonb default '[]')
returns json language plpgsql set search_path = '' as $$
declare
  v_artefact uuid;
  v_image uuid;
  v_turn uuid;
  v_n int;
  v_tag text;
  v_mark jsonb;
begin
  select artefact_id into v_artefact from public.threads where id = p_thread_id;
  if v_artefact is null then
    raise exception 'No such Thread.';
  end if;
  select id into v_image from public.images where artefact_id = v_artefact order by created_at, id limit 1;
  select coalesce(max(n), 0) + 1 into v_n from public.turns where thread_id = p_thread_id;
  insert into public.turns (thread_id, n, author, text) values (p_thread_id, v_n, p_author, p_text) returning id into v_turn;

  for v_mark in select * from jsonb_array_elements(p_marks) loop
    if position('{' || (v_mark->>'id') || '}' in p_text) = 0 then
      raise exception 'Mark % is made in this turn but not in its text.', v_mark->>'id';
    end if;
    insert into public.marks (id, image_id, turn_id, cx, cy, r)
    values ((v_mark->>'id')::uuid, v_image, v_turn, (v_mark->>'cx')::real, (v_mark->>'cy')::real, (v_mark->>'r')::real);
  end loop;

  for v_tag in select distinct (regexp_matches(p_text, '\{([^{}]+)\}', 'g'))[1] loop
    if not exists (
      select 1 from public.marks m join public.images i on i.id = m.image_id
      where m.id::text = v_tag and i.artefact_id = v_artefact
    ) then
      raise exception 'The turn points at mark %, which is not on this Artefact.', v_tag;
    end if;
    insert into public.mark_references (turn_id, mark_id)
    select v_turn, m.id from public.marks m where m.id = v_tag::uuid and m.turn_id <> v_turn;
  end loop;

  return json_build_object('turn_id', v_turn, 'n', v_n);
end $$;

-- Everything a Thread's page and fCrit's next turn need, or null if the Thread isn't visible:
-- its Artefact's Anatomy and photo, its turns in order, and every mark on the Artefact with the
-- Thread and turn that made it. New here: each turn's references, the ids of the marks it points
-- at but did not make, in the order it first mentions them.
create or replace function public.open_thread(p_thread_id uuid)
returns json language sql stable set search_path = '' as $$
  select json_build_object(
    'artefact_id', a.id,
    'thread_id', t.id,
    'thread_n', t.n,
    'anatomy', a.anatomy,
    'image', (select json_build_object('id', i.id, 'path', i.path, 'width', i.width, 'height', i.height)
              from public.images i where i.artefact_id = a.id order by i.created_at, i.id limit 1),
    'turns', coalesce((select json_agg(json_build_object(
                                'n', u.n, 'author', u.author, 'text', u.text,
                                'references', coalesce((select json_agg(f.mark_id order by position(f.mark_id::text in u.text))
                                                        from public.mark_references f where f.turn_id = u.id), '[]'))
                              order by u.n)
                       from public.turns u where u.thread_id = t.id), '[]'),
    'marks', coalesce((select json_agg(json_build_object('id', m.id, 'cx', m.cx, 'cy', m.cy, 'r', m.r,
                                                         'author', u.author, 'turn_n', u.n, 'thread_n', th.n)
                                       order by m.created_at, th.n, u.n)
                       from public.marks m
                       join public.turns u on u.id = m.turn_id
                       join public.threads th on th.id = u.thread_id
                       where th.artefact_id = a.id), '[]')
  )
  from public.threads t join public.artefacts a on a.id = t.artefact_id
  where t.id = p_thread_id
$$;
