-- The Timeline (ticket 12): the page needs to know when each turn was said.

-- A Thread's turns in order, each with its Mark References in the order it first mentions them.
-- New here: when each was said. open_thread() and thread_view() follow.
create or replace function public.thread_turns(p_thread_id uuid)
returns json language sql stable set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
                    'n', u.n, 'author', u.author, 'text', u.text, 'said_at', u.created_at,
                    'references', coalesce((select json_agg(f.mark_id order by position(f.mark_id::text in u.text))
                                            from public.mark_references f where f.turn_id = u.id), '[]'))
                  order by u.n), '[]')
  from public.turns u where u.thread_id = p_thread_id
$$;
