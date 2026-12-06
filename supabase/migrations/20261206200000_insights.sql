-- Insights (ticket 10): a phrase in a turn that the designer highlighted to keep. An Insight is a
-- span of its turn's text; its words, their author and its marks all come from that turn. kept_at
-- is when it was kept, which can be long after the turn. Removing one deletes it: that is undoing
-- a highlight, never how a newer wording arrives.

create table public.insights (
  id uuid primary key,
  owner uuid not null default auth.uid(),
  turn_id uuid not null,
  span_start int not null check (span_start >= 0), -- in characters of the turn's text, from 0
  span_end int not null check (span_end > span_start), -- just past the last one
  kept_at timestamptz not null default now(),
  foreign key (turn_id, owner) references public.turns (id, owner) on delete cascade
);

create index on public.insights (turn_id);

alter table public.insights enable row level security;
revoke all on public.insights from anon, authenticated;
grant select, insert, delete on public.insights to authenticated;
create policy "own rows" on public.insights to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- The words of a span, without the marks inside it.
create function public.span_words(p_text text, p_start int, p_end int)
returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(substr(p_text, p_start + 1, p_end - p_start), '\{[^{}]+\}', ' ', 'g'), '\s+', ' ', 'g'))
$$;

-- Keep a span of a turn. Null if the turn isn't visible; 'refused' says why a span can't be kept.
create function public.keep_insight(p_id uuid, p_thread_id uuid, p_turn_n int, p_start int, p_end int)
returns json language plpgsql set search_path = '' as $$
declare
  v_turn public.turns;
  v_edge int;
begin
  -- The lock makes two highlights in one turn take their turn, so the overlap check holds.
  perform pg_advisory_xact_lock(hashtext(p_thread_id::text));
  select * into v_turn from public.turns where thread_id = p_thread_id and n = p_turn_n;
  if v_turn.id is null then
    return null;
  end if;
  if p_start < 0 or p_end <= p_start or p_end > length(v_turn.text) then
    return json_build_object('refused', 'That phrase is not in the turn.');
  end if;
  foreach v_edge in array array[p_start, p_end] loop
    if substr(v_turn.text, 1, v_edge) ~ '\{[^{}]*$' and substr(v_turn.text, v_edge + 1) ~ '^[^{}]*\}' then
      return json_build_object('refused', 'That phrase starts or ends inside a mark.');
    end if;
  end loop;
  if public.span_words(v_turn.text, p_start, p_end) = '' then
    return json_build_object('refused', 'Highlight some words to keep them.');
  end if;
  if exists (select 1 from public.insights i where i.turn_id = v_turn.id and i.span_start < p_end and i.span_end > p_start) then
    return json_build_object('refused', 'Some of those words are already kept.');
  end if;
  insert into public.insights (id, turn_id, span_start, span_end) values (p_id, v_turn.id, p_start, p_end);
  return json_build_object('id', p_id);
end $$;

-- Remove an Insight; false if there is no such Insight among the designer's own.
create function public.remove_insight(p_id uuid)
returns boolean language plpgsql set search_path = '' as $$
begin
  delete from public.insights where id = p_id;
  return found;
end $$;

-- Everything a Thread's page and fCrit's next turn need, or null if the Thread isn't visible:
-- its Artefact's Anatomy and photo, its turns in order with their Mark References, and every mark
-- on the Artefact with the Thread and turn that made it. New here: every Insight on the Artefact,
-- oldest kept first, each with all the marks of its turn, made or referenced.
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
                          where th.artefact_id = a.id), '[]')
  )
  from public.threads t join public.artefacts a on a.id = t.artefact_id
  where t.id = p_thread_id
$$;

revoke all on function public.span_words, public.keep_insight, public.remove_insight from public, anon;
grant execute on function public.span_words, public.keep_insight, public.remove_insight to authenticated;
