-- Saving (ticket 06, ADR 0002): Artefacts with their photo and stored Anatomy, Threads, turns
-- and Artefact Marks, each row owned by one designer, with row-level security so each sees only
-- their own. Photos sit in the private "photos" bucket under <owner id>/.
--
-- Every child row carries its owner, and its foreign key to the parent includes the owner, so a
-- row can only hang off a parent with the same owner. Rows are never updated: a mark's author
-- and making turn never change. Marks record the image they sit on and the turn that made them
-- (whose author is the mark's author), and no lineage.
--
-- The page never writes here: the Vercel functions call the functions below with the designer's
-- own session, so row-level security applies to them too. The rules in save_turn (numbering, tags
-- that resolve, marks that appear in their turn) bind the endpoints. Row-level security binds
-- everyone, including a designer calling Supabase's API with their own session: they could add
-- odd rows, or read their own Artefacts' Anatomy, but only ever within their own work.

create table public.artefacts (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  anatomy jsonb not null,
  created_at timestamptz not null default now(),
  unique (id, owner)
);

-- The normalised photo an Artefact is seen in. One per Artefact for now; marks record theirs,
-- so further views can be added without reshaping anything.
create table public.images (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid(),
  artefact_id uuid not null,
  path text not null, -- in the photos bucket
  width int not null check (width > 0),
  height int not null check (height > 0),
  created_at timestamptz not null default now(),
  unique (id, owner),
  foreign key (artefact_id, owner) references public.artefacts (id, owner) on delete cascade
);

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid(),
  artefact_id uuid not null,
  n int not null check (n > 0), -- Thread 1, 2… on its Artefact
  created_at timestamptz not null default now(),
  unique (id, owner),
  unique (artefact_id, n),
  foreign key (artefact_id, owner) references public.artefacts (id, owner) on delete cascade
);

create table public.turns (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid(),
  thread_id uuid not null,
  n int not null check (n > 0), -- turn 1, 2… in its Thread
  author text not null check (author in ('user', 'fcrit')),
  text text not null, -- marks inline as {<mark id>}
  created_at timestamptz not null default now(),
  unique (id, owner),
  unique (thread_id, n),
  foreign key (thread_id, owner) references public.threads (id, owner) on delete cascade
);

create table public.marks (
  id uuid primary key,
  owner uuid not null default auth.uid(),
  image_id uuid not null,
  turn_id uuid not null,
  cx real not null,
  cy real not null,
  r real not null check (r > 0),
  created_at timestamptz not null default now(),
  foreign key (image_id, owner) references public.images (id, owner) on delete cascade,
  foreign key (turn_id, owner) references public.turns (id, owner) on delete cascade
);

create index on public.images (artefact_id);
create index on public.threads (artefact_id);
create index on public.marks (image_id);
create index on public.marks (turn_id);

do $$
declare t text;
begin
  foreach t in array array['artefacts', 'images', 'threads', 'turns', 'marks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert on public.%I to authenticated', t);
    execute format('create policy "own rows" on public.%I to authenticated using (owner = auth.uid()) with check (owner = auth.uid())', t);
  end loop;
end $$;

-- Photos: private, each designer reads and writes only under their own id.
insert into storage.buckets (id, name, public) values ('photos', 'photos', false);
create policy "own photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- A new Artefact, its photo (already uploaded to p_photo_path) and its first Thread.
create function public.create_artefact(p_id uuid, p_photo_path text, p_width int, p_height int, p_anatomy jsonb)
returns json language plpgsql set search_path = '' as $$
declare v_thread uuid;
begin
  insert into public.artefacts (id, anatomy) values (p_id, p_anatomy);
  insert into public.images (artefact_id, path, width, height) values (p_id, p_photo_path, p_width, p_height);
  insert into public.threads (artefact_id, n) values (p_id, 1) returning id into v_thread;
  return json_build_object('artefact_id', p_id, 'thread_id', v_thread);
end $$;

-- One turn and the marks it makes, saved together or not at all. Every {<mark id>} in the text
-- must be a mark on the Thread's Artefact, and every mark the turn makes must be in its text.
create function public.save_turn(p_thread_id uuid, p_author text, p_text text, p_marks jsonb default '[]')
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

  for v_tag in select (regexp_matches(p_text, '\{([^{}]+)\}', 'g'))[1] loop
    if not exists (
      select 1 from public.marks m join public.images i on i.id = m.image_id
      where m.id::text = v_tag and i.artefact_id = v_artefact
    ) then
      raise exception 'The turn points at mark %, which is not on this Artefact.', v_tag;
    end if;
  end loop;

  return json_build_object('turn_id', v_turn, 'n', v_n);
end $$;

-- Everything a Thread's page and fCrit's next turn need, or null if the Thread isn't visible:
-- its Artefact's Anatomy and photo, its turns in order, and every mark on the Artefact with the
-- Thread and turn that made it.
create function public.open_thread(p_thread_id uuid)
returns json language sql stable set search_path = '' as $$
  select json_build_object(
    'artefact_id', a.id,
    'thread_id', t.id,
    'thread_n', t.n,
    'anatomy', a.anatomy,
    'image', (select json_build_object('id', i.id, 'path', i.path, 'width', i.width, 'height', i.height)
              from public.images i where i.artefact_id = a.id order by i.created_at, i.id limit 1),
    'turns', coalesce((select json_agg(json_build_object('n', u.n, 'author', u.author, 'text', u.text) order by u.n)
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

-- The first Thread of the designer's newest Artefact, or null if they have none yet.
create function public.latest_thread()
returns uuid language sql stable set search_path = '' as $$
  select t.id from public.threads t join public.artefacts a on a.id = t.artefact_id
  order by a.created_at desc, t.n limit 1
$$;

revoke all on function public.create_artefact, public.save_turn, public.open_thread, public.latest_thread from public, anon;
grant execute on function public.create_artefact, public.save_turn, public.open_thread, public.latest_thread to authenticated;
