-- Apply after record.sql. No direct access to the run table or submission UUIDs.
begin;

create table if not exists star_scoop_private.runs (
  run_id uuid primary key,
  nickname text not null check (
    nickname = pg_catalog.btrim(nickname) and nickname ~ '^[[:alnum:] _.-]{1,16}$'
  ),
  stars integer not null,
  time_ms integer not null check (time_ms between 3000 and 86400000),
  created_at timestamptz not null default pg_catalog.clock_timestamp(),
  check (stars between 0 and time_ms / 250 + 2)
);
alter table star_scoop_private.runs enable row level security;
revoke all on table star_scoop_private.runs from public, anon, authenticated;
create index if not exists runs_stars_time on star_scoop_private.runs
  (stars desc, created_at, run_id);

-- A STABLE reader sees one snapshot for both the total and the page.
create or replace function star_scoop_private.scores(page_number integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  total integer;
  pages integer;
  current_page integer;
  entries jsonb;
begin
  if auth.uid() is not null then
    raise insufficient_privilege using message = 'Use the public leaderboard';
  end if;
  select count(*) into total from star_scoop_private.runs;
  pages := greatest(1, (total + 24) / 25);
  current_page := least(pages, greatest(1, page_number));
  select coalesce(jsonb_agg(r order by r.rank), '[]'::jsonb) into entries
  from (
    select row_number() over (order by stars desc, created_at, run_id) as rank,
           nickname as name, stars, time_ms as "timeMs", created_at as "createdAt"
    from star_scoop_private.runs
    order by stars desc, created_at, run_id
    offset (current_page - 1) * 25 limit 25
  ) r;
  return jsonb_build_object('rows', entries, 'page', current_page, 'total', total, 'pages', pages);
end;
$$;

create or replace function star_scoop_private.save_score(
  write_token text, id uuid, pilot text, score integer, duration_ms integer
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  saved_at timestamptz;
  place integer;
begin
  if auth.uid() is not null or write_token is null
    or pg_catalog.octet_length(write_token) <> 64 or write_token !~ '^[0-9a-f]{64}$'
    or not exists (
      select from star_scoop_private.write_key
      where singleton and token_hash = pg_catalog.sha256(pg_catalog.convert_to(write_token, 'UTF8'))
    ) then
    raise insufficient_privilege using message = 'Score write denied';
  end if;
  -- The same completed run may be retried after a lost response. Never overwrite it.
  insert into star_scoop_private.runs (run_id, nickname, stars, time_ms)
    values (id, pilot, score, duration_ms) on conflict (run_id) do nothing;
  select created_at into saved_at from star_scoop_private.runs
    where run_id = id and nickname = pilot and stars = score and time_ms = duration_ms;
  if not found then return jsonb_build_object('conflict', true); end if;
  select 1 + count(*) into place from star_scoop_private.runs
    where stars > score or (stars = score and (created_at, run_id) < (saved_at, id));
  return jsonb_build_object('rank', place, 'page', 1 + (place - 1) / 25);
end;
$$;

create or replace function public.star_scoop_scores(page_number integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select star_scoop_private.scores(page_number);
$$;
create or replace function public.star_scoop_save_score(
  write_token text, id uuid, pilot text, score integer, duration_ms integer
) returns jsonb language sql volatile security invoker set search_path = '' as $$
  select star_scoop_private.save_score(write_token, id, pilot, score, duration_ms);
$$;
revoke all on function star_scoop_private.scores(integer),
  star_scoop_private.save_score(text, uuid, text, integer, integer),
  public.star_scoop_scores(integer), public.star_scoop_save_score(text, uuid, text, integer, integer)
  from public, anon, authenticated;
grant execute on function star_scoop_private.scores(integer),
  star_scoop_private.save_score(text, uuid, text, integer, integer),
  public.star_scoop_scores(integer), public.star_scoop_save_score(text, uuid, text, integer, integer)
  to anon;
commit;
