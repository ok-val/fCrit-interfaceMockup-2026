-- The daily turn limit (ticket 07, ADR 0003): how many fCrit turns the signed-in designer has had
-- since a given instant. The turn endpoint passes the start of today, at midnight in the zone
-- set in lib/daily-limit.mjs. Row-level security keeps the count to the designer's own turns;
-- the owner filter says so too, in case it is ever run with wider rights.
create function public.fcrit_turns_since(p_since timestamptz)
returns int language sql stable set search_path = '' as $$
  select count(*)::int from public.turns where owner = auth.uid() and author = 'fcrit' and created_at >= p_since
$$;

revoke all on function public.fcrit_turns_since from public, anon;
grant execute on function public.fcrit_turns_since to authenticated;

create index on public.turns (owner, created_at) where author = 'fcrit';
