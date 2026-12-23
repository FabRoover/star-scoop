-- Run in a dedicated Supabase project. Leave star_scoop_private unexposed.
begin;
create schema if not exists star_scoop_private;
revoke all on schema star_scoop_private from public, anon, authenticated;
grant usage on schema star_scoop_private to anon, authenticated;

create table if not exists star_scoop_private.write_key (
  singleton boolean primary key default true check (singleton),
  token_hash bytea not null check (pg_catalog.octet_length(token_hash) = 32)
);
create table if not exists star_scoop_private.record (
  singleton boolean primary key default true check (singleton),
  best_ms integer not null check (best_ms between 5000 and 300000)
);
alter table star_scoop_private.write_key enable row level security;
alter table star_scoop_private.record enable row level security;
revoke all on table star_scoop_private.write_key, star_scoop_private.record
  from public, anon, authenticated;

-- The game server uses the publishable key without an end-user session.
-- Gate the only write operation here, including calls made outside PostgREST.
create or replace function star_scoop_private.best(candidate_ms integer, write_token text)
returns integer language plpgsql security definer set search_path = '' as $$
begin
  if candidate_ms is not null then
    if auth.uid() is not null or write_token is null
      or pg_catalog.octet_length(write_token) <> 64 or write_token !~ '^[0-9a-f]{64}$'
      or not exists (
        select from star_scoop_private.write_key
        where token_hash = pg_catalog.sha256(pg_catalog.convert_to(write_token, 'UTF8'))
      ) then
      raise insufficient_privilege using message = 'Race write denied';
    end if;
    insert into star_scoop_private.record (best_ms) values (candidate_ms)
    on conflict (singleton) do update set best_ms = excluded.best_ms
      where excluded.best_ms < star_scoop_private.record.best_ms;
  end if;
  return (select best_ms from star_scoop_private.record where singleton);
end;
$$;
revoke all on function star_scoop_private.best(integer, text) from public;
grant execute on function star_scoop_private.best(integer, text) to anon, authenticated;

create or replace function public.star_scoop_best(candidate_ms integer, write_token text)
returns integer language sql security invoker set search_path = '' as $$
  select star_scoop_private.best(candidate_ms, write_token);
$$;
revoke all on function public.star_scoop_best(integer, text) from public;
grant execute on function public.star_scoop_best(integer, text) to anon, authenticated;
commit;
