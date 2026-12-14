-- A ceiling on AI imports across everyone, so many throwaway accounts can't
-- use up the shared AI allowance. Normal use is far below it. (Applied live 2026-12-07.)
create or replace function private.enforce_global_import_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.import_requests where created_at > now() - interval '1 hour') >= 400
     or (select count(*) from public.import_requests where created_at > now() - interval '1 day') >= 2500 then
    raise exception 'global_import_cap' using errcode = 'P0001', hint = 'Too many imports across the app right now.';
  end if;
  return new;
end $$;
revoke all on function private.enforce_global_import_cap() from public, anon, authenticated;
drop trigger if exists import_requests_global_cap on public.import_requests;
create trigger import_requests_global_cap before insert on public.import_requests
  for each row execute function private.enforce_global_import_cap();

create or replace function private.enforce_global_bulk_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.import_jobs where created_at > now() - interval '1 day') >= 3000 then
    raise exception 'global_bulk_cap' using errcode = 'P0001', hint = 'Too many photos waiting across the app today.';
  end if;
  return new;
end $$;
revoke all on function private.enforce_global_bulk_cap() from public, anon, authenticated;
drop trigger if exists import_jobs_global_cap on public.import_jobs;
create trigger import_jobs_global_cap before insert on public.import_jobs
  for each statement execute function private.enforce_global_bulk_cap();

-- Old rate-limit rows are only needed for a day; keep the table small.
select cron.schedule('prune-import-requests', '17 3 * * *', $c$delete from public.import_requests where created_at < now() - interval '2 days'$c$);
