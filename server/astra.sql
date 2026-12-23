-- Run after record.sql. Keep star_scoop_private outside the Data API schemas.
begin;
create table if not exists star_scoop_private.astra_spend (
  id uuid primary key,
  utc_day date not null,
  -- Null reserves the worst case for both attempts, even after a crash.
  charged_micros integer check (charged_micros between 1 and 600000)
);
alter table star_scoop_private.astra_spend enable row level security;
revoke all on table star_scoop_private.astra_spend from public, anon, authenticated;

create or replace function star_scoop_private.astra_budget(
  write_token text, request_id uuid, daily_limit integer, cost_micros integer
) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  today date;
  reserved constant integer := 600000;
begin
  if auth.uid() is not null or write_token is null
    or pg_catalog.octet_length(write_token) <> 64 or write_token !~ '^[0-9a-f]{64}$' then
    raise insufficient_privilege using message = 'Astra write denied';
  end if;

  -- Serialize both operations on the existing singleton. The VOLATILE function
  -- needs a fresh snapshot after taking the lock to see earlier reservations.
  perform 1 from star_scoop_private.write_key
    where singleton and token_hash = pg_catalog.sha256(pg_catalog.convert_to(write_token, 'UTF8'))
    for update;
  if not found then
    raise insufficient_privilege using message = 'Astra write denied';
  end if;
  if request_id is null or pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    return false;
  end if;

  if cost_micros is null and daily_limit between 1000000 and 10000000 then
    today := (pg_catalog.clock_timestamp() at time zone 'UTC')::date;
    delete from star_scoop_private.astra_spend where utc_day < today - 1;
    if (select coalesce(pg_catalog.sum(coalesce(charged_micros, reserved)), 0)
          from star_scoop_private.astra_spend where utc_day = today) + reserved > daily_limit then
      return false;
    end if;
    insert into star_scoop_private.astra_spend (id, utc_day)
      values (request_id, today) on conflict (id) do nothing;
    return found;
  elsif daily_limit is null and cost_micros between 1 and reserved then
    update star_scoop_private.astra_spend set charged_micros = cost_micros
      where id = request_id and charged_micros is null;
    return found;
  end if;
  return false;
end;
$$;

create or replace function public.star_scoop_reserve(
  write_token text, request_id uuid, daily_limit integer
) returns boolean language sql volatile security invoker set search_path = '' as $$
  select star_scoop_private.astra_budget(write_token, request_id, daily_limit, null);
$$;
create or replace function public.star_scoop_settle(
  write_token text, request_id uuid, cost_micros integer
) returns boolean language sql volatile security invoker set search_path = '' as $$
  select star_scoop_private.astra_budget(write_token, request_id, null, cost_micros);
$$;
revoke all on function star_scoop_private.astra_budget(text, uuid, integer, integer),
  public.star_scoop_reserve(text, uuid, integer), public.star_scoop_settle(text, uuid, integer)
  from public, anon, authenticated;
grant execute on function star_scoop_private.astra_budget(text, uuid, integer, integer),
  public.star_scoop_reserve(text, uuid, integer), public.star_scoop_settle(text, uuid, integer)
  to anon;
commit;
