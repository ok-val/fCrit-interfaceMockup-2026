-- Thread bubbles (ticket 11): several Threads on one Artefact, each a bubble on the Insight Canvas
-- that stays where it was dragged.

-- Where a Thread's bubble was dragged to, in pixels of the photo from its top-left corner (it can
-- sit beside the photo); null until it is dragged.
alter table public.threads
  add column bubble_x real,
  add column bubble_y real,
  add check ((bubble_x is null) = (bubble_y is null));

grant update (bubble_x, bubble_y) on public.threads to authenticated;

-- A Thread's turns in order, each with its Mark References in the order it first mentions them.
create function public.thread_turns(p_thread_id uuid)
returns json language sql stable set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
                    'n', u.n, 'author', u.author, 'text', u.text,
                    'references', coalesce((select json_agg(f.mark_id order by position(f.mark_id::text in u.text))
                                            from public.mark_references f where f.turn_id = u.id), '[]'))
                  order by u.n), '[]')
  from public.turns u where u.thread_id = p_thread_id
$$;

-- What a Thread's bubble shows, apart from its Insights.
create function public.thread_view(p_thread_id uuid)
returns json language sql stable set search_path = '' as $$
  select json_build_object('id', t.id, 'n', t.n, 'started_at', t.created_at,
                           'bubble_x', t.bubble_x, 'bubble_y', t.bubble_y,
                           'turns', public.thread_turns(t.id))
  from public.threads t where t.id = p_thread_id
$$;

-- Start a Thread on an Artefact, or null if the Artefact isn't visible. A Thread on it with no
-- turns yet is given back, so empty Threads don't pile up.
create function public.start_thread(p_artefact_id uuid)
returns json language plpgsql set search_path = '' as $$
declare v_thread uuid;
begin
  if not exists (select 1 from public.artefacts where id = p_artefact_id) then
    return null;
  end if;
  -- The lock makes two starts at once take their turn.
  perform pg_advisory_xact_lock(hashtext(p_artefact_id::text));
  select t.id into v_thread from public.threads t
  where t.artefact_id = p_artefact_id and not exists (select 1 from public.turns u where u.thread_id = t.id)
  order by t.n desc limit 1;
  if v_thread is null then
    insert into public.threads (artefact_id, n)
    select p_artefact_id, coalesce(max(t.n), 0) + 1 from public.threads t where t.artefact_id = p_artefact_id
    returning id into v_thread;
  end if;
  return public.thread_view(v_thread);
end $$;

-- Keep where a Thread's bubble was dragged to; false if there is no such Thread among the
-- designer's own.
create function public.move_bubble(p_thread_id uuid, p_x real, p_y real)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.threads set bubble_x = p_x, bubble_y = p_y where id = p_thread_id;
  return found;
end $$;

-- Each of the designer's Artefacts, with when it was last used. New here: its thread_id, the one
-- that opens it, is the Thread last talked in or started, not the first. latest_thread() follows.
create or replace function public.list_artefacts()
returns json language sql stable set search_path = '' as $$
  select coalesce(json_agg(json_build_object('artefact_id', l.id, 'thread_id', l.thread_id, 'last_used', l.last_used)
                           order by l.last_used desc, l.id), '[]')
  from (
    select a.id,
           (select t.id from public.threads t where t.artefact_id = a.id
            order by greatest(t.created_at, (select max(u.created_at) from public.turns u where u.thread_id = t.id)) desc, t.n desc
            limit 1) as thread_id,
           greatest(a.created_at, (select max(u.created_at) from public.turns u
                                   join public.threads t on t.id = u.thread_id
                                   where t.artefact_id = a.id)) as last_used
    from public.artefacts a
  ) l
$$;

-- Everything a Thread's page and fCrit's next turn need, or null if the Thread isn't visible:
-- its Artefact's Anatomy and photo, its turns in order with their Mark References, and every mark
-- and Insight on the Artefact. New here: every Thread on the Artefact, with its turns and where
-- its bubble sits.
create or replace function public.open_thread(p_thread_id uuid)
returns json language sql stable set search_path = '' as $$
  select json_build_object(
    'artefact_id', a.id,
    'thread_id', t.id,
    'thread_n', t.n,
    'anatomy', a.anatomy,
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

revoke all on function public.thread_turns, public.thread_view, public.start_thread, public.move_bubble from public, anon;
grant execute on function public.thread_turns, public.thread_view, public.start_thread, public.move_bubble to authenticated;
