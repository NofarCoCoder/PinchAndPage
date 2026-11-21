-- Data-isolation check for Phase 0 (T0.2 "Done when").
-- Needs at least two users in auth.users. Runs inside a transaction and ROLLS BACK,
-- so nothing is changed. Run it in the Supabase SQL editor (or via the MCP
-- execute_sql tool); every row of the final result should say passed = true.
begin;
create temp table rls_results(test text, passed boolean, detail text);
grant all on rls_results to authenticated, anon;

do $$
declare
  a uuid; b uuid; a_book uuid; n int; ok boolean;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users order by created_at offset 1 limit 1;
  if a is null or b is null then
    raise exception 'Need two users in auth.users to run this test';
  end if;
  select id into a_book from public.books where owner_id = a limit 1;

  -- Signed in as user B
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', b::text, true);
  execute 'set local role authenticated';

  select count(*) into n from public.books where owner_id = a;
  insert into rls_results values ('B cannot read A''s books', n = 0, n || ' visible');

  select count(*) into n from public.recipes r join public.books bk on bk.id = r.book_id where bk.owner_id = a;
  insert into rls_results values ('B cannot read A''s recipes', n = 0, n || ' visible');

  select count(*) into n from public.profiles where id = a;
  insert into rls_results values ('B cannot read A''s profile', n = 0, n || ' visible');

  ok := false;
  begin
    insert into public.books (title, owner_id) values ('rls-test', a);
  exception when insufficient_privilege or check_violation then ok := true;
  end;
  insert into rls_results values ('B cannot create a book owned by A', ok, '');

  if a_book is not null then
    ok := false;
    begin
      insert into public.recipes (book_id, title, instructions) values (a_book, 'rls-test', 'x');
    exception when insufficient_privilege or check_violation then ok := true;
    end;
    insert into rls_results values ('B cannot add a recipe to A''s book', ok, '');

    update public.books set title = 'hacked' where id = a_book;
    get diagnostics n = row_count;
    insert into rls_results values ('B cannot rename A''s book', n = 0, n || ' rows');

    delete from public.books where id = a_book;
    get diagnostics n = row_count;
    insert into rls_results values ('B cannot delete A''s book', n = 0, n || ' rows');
  end if;

  ok := false;
  begin
    insert into storage.objects (bucket_id, name, owner) values ('covers', a::text || '/rls-test.png', b);
  exception when insufficient_privilege or check_violation then ok := true;
  end;
  insert into rls_results values ('B cannot upload into A''s storage folder', ok, '');

  ok := true;
  begin
    insert into storage.objects (bucket_id, name, owner) values ('covers', b::text || '/rls-test.png', b);
  exception when others then ok := false;
  end;
  insert into rls_results values ('B can upload into own storage folder', ok, '');

  -- Signed in as user A
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.books where owner_id = a;
  insert into rls_results values ('A can read own books', n > 0 or a_book is null, n || ' visible');

  -- Signed out
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin
    select count(*) into n from public.books;
  exception when insufficient_privilege then n := 0;
  end;
  insert into rls_results values ('Signed-out visitor sees no books', n = 0, n || ' visible');
  execute 'reset role';
end $$;

select test, passed, detail from rls_results;
rollback;
