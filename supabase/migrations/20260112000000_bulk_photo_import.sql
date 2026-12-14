-- Bulk photo import: many photos, one recipe each, read in the background.
-- (Applied live as "bulk_photo_import"; pg_net was then moved to the extensions schema.)
create extension if not exists pg_cron;
create extension if not exists pg_net schema extensions;

-- Recipes read in bulk wait for the person to check them.
alter table public.recipes add column if not exists needs_review boolean not null default false;

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  total int not null check (total between 1 and 100),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  seen_at timestamptz
);
create index import_batches_owner_idx on public.import_batches (owner_id, created_at desc);
create index import_batches_book_idx on public.import_batches (book_id);

create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.import_batches(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  position int not null,
  path text not null,
  status text not null default 'waiting' check (status in ('waiting', 'working', 'done', 'not_recipe', 'failed')),
  attempts int not null default 0,
  next_try_at timestamptz not null default now(),
  recipe_id uuid references public.recipes(id) on delete set null,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (batch_id, position)
);
create index import_jobs_queue_idx on public.import_jobs (status, next_try_at);
create index import_jobs_batch_idx on public.import_jobs (batch_id);
create index import_jobs_owner_idx on public.import_jobs (owner_id);
create index import_jobs_recipe_idx on public.import_jobs (recipe_id);

alter table public.import_batches enable row level security;
alter table public.import_jobs enable row level security;

create policy "Users can view own import batches" on public.import_batches
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Users can mark own import batches seen" on public.import_batches
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Users can view own import jobs" on public.import_jobs
  for select to authenticated using ((select auth.uid()) = owner_id);

-- People may only change seen_at; everything else is written by the server.
revoke update on public.import_batches from authenticated, anon;
grant update (seen_at) on public.import_batches to authenticated;
revoke insert, delete on public.import_batches from authenticated, anon;
revoke insert, update, delete on public.import_jobs from authenticated, anon;

-- Progress of the person's batches that they haven't dismissed yet.
create or replace function public.my_import_progress()
returns table (
  batch_id uuid, book_id uuid, total int, done int, not_recipe int, failed int,
  created_at timestamptz, finished_at timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select b.id, b.book_id, b.total,
    count(*) filter (where j.status = 'done')::int,
    count(*) filter (where j.status = 'not_recipe')::int,
    count(*) filter (where j.status = 'failed')::int,
    b.created_at, b.finished_at
  from public.import_batches b
  join public.import_jobs j on j.batch_id = b.id
  where b.owner_id = (select auth.uid()) and b.seen_at is null
  group by b.id
  order by b.created_at;
$$;
revoke all on function public.my_import_progress() from public, anon;
grant execute on function public.my_import_progress() to authenticated;

-- Worker plumbing: only the server (service role) may call these.
create table public.import_worker_lease (
  id int primary key check (id = 1),
  until timestamptz not null default '-infinity'
);
insert into public.import_worker_lease (id) values (1);
alter table public.import_worker_lease enable row level security;

create or replace function public.take_import_worker_lease(seconds int)
returns boolean language sql security definer set search_path = '' as $$
  update public.import_worker_lease set until = now() + make_interval(secs => seconds)
  where id = 1 and until < now()
  returning true;
$$;

create or replace function public.release_import_worker_lease()
returns void language sql security definer set search_path = '' as $$
  update public.import_worker_lease set until = '-infinity' where id = 1;
$$;

create or replace function public.claim_import_job()
returns setof public.import_jobs language plpgsql security definer set search_path = '' as $$
begin
  -- A worker that died mid-job leaves it "working"; put it back after 10 minutes.
  update public.import_jobs set status = 'waiting', updated_at = now()
  where status = 'working' and updated_at < now() - interval '10 minutes';

  return query
  update public.import_jobs j set status = 'working', attempts = j.attempts + 1, updated_at = now()
  where j.id = (
    select id from public.import_jobs
    where status = 'waiting' and next_try_at <= now()
    order by next_try_at, created_at, position
    limit 1
    for update skip locked
  )
  returning j.*;
end;
$$;

create or replace function public.import_worker_key_ok(candidate text)
returns boolean language sql security definer set search_path = '' as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'import_worker_key' and decrypted_secret = candidate
  );
$$;

revoke all on function public.take_import_worker_lease(int) from public, anon, authenticated;
revoke all on function public.release_import_worker_lease() from public, anon, authenticated;
revoke all on function public.claim_import_job() from public, anon, authenticated;
revoke all on function public.import_worker_key_ok(text) from public, anon, authenticated;
grant execute on function public.take_import_worker_lease(int) to service_role;
grant execute on function public.release_import_worker_lease() to service_role;
grant execute on function public.claim_import_job() to service_role;
grant execute on function public.import_worker_key_ok(text) to service_role;

-- A random key that only the database and the worker know; nobody needs to copy it.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'import_worker_key', 'Lets the scheduled job wake the import-worker function');

-- Wakes the import-worker function once a minute, but only while photos are waiting.
create or replace function public.wake_import_worker()
returns void language plpgsql security definer set search_path = '' as $$
declare
  worker_key text;
begin
  if not exists (
    select 1 from public.import_jobs
    where status = 'waiting' and next_try_at <= now()
  ) then
    return;
  end if;
  select decrypted_secret into worker_key from vault.decrypted_secrets where name = 'import_worker_key';
  perform net.http_post(
    url := 'https://ducjoeexdqdqjgnkhvqs.supabase.co/functions/v1/import-worker',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-worker-key', worker_key),
    body := '{}'::jsonb,
    timeout_milliseconds := 1000
  );
end;
$$;
revoke all on function public.wake_import_worker() from public, anon, authenticated;

select cron.schedule('wake-import-worker', '* * * * *', $$ select public.wake_import_worker(); $$);
