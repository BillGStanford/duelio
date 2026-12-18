-- Duelio: rate anything. Run this whole file in the Supabase SQL editor. Safe to re-run.
-- Old tables are left alone; supabase/remove-old.sql deletes them when you are ready.
-- Every read and write goes through the functions below, called by the Duelio server with the
-- service role key. Row level security is on with no policies, so the public key can read nothing.

-- ------------------------------------------------------------------ tables
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 300),
  avatar text not null default '' check (char_length(avatar) <= 40000),
  banner text not null default '' check (char_length(banner) <= 250000),
  role text not null default 'member' check (role in ('member','staff','admin')),
  banned boolean not null default false,
  points integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(name) between 1 and 40),
  emoji text not null default '⭐' check (char_length(emoji) <= 8),
  position integer not null default 100
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '' check (char_length(description) <= 500),
  image text not null default '',
  source_url text not null default '',
  status text not null default 'live' check (status in ('live','hidden')),
  up_count integer not null default 0,
  down_count integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists items_name_key on public.items (lower(name));

create table if not exists public.item_categories (
  item_id uuid not null references public.items(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (item_id, category_id)
);

create table if not exists public.ratings (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  value smallint not null check (value in (1,-1)),
  take text not null default '' check (char_length(take) <= 500),
  take_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index if not exists ratings_item on public.ratings (item_id, updated_at desc);
create index if not exists ratings_user on public.ratings (user_id, updated_at desc);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.items(id) on delete cascade,
  target_user uuid references public.profiles(user_id) on delete cascade, -- null = the listing itself
  reporter uuid not null references public.profiles(user_id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 300),
  status text not null default 'open' check (status in ('open','dismissed','removed')),
  created_at timestamptz not null default now()
);

create table if not exists public.hour_duels (
  hour bigint primary key,
  a uuid not null references public.items(id) on delete cascade,
  b uuid not null references public.items(id) on delete cascade
);
create table if not exists public.duel_picks (
  hour bigint not null references public.hour_duels(hour) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  primary key (hour, user_id)
);

create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  n integer not null
);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.item_categories enable row level security;
alter table public.ratings enable row level security;
alter table public.content_reports enable row level security;
alter table public.hour_duels enable row level security;
alter table public.duel_picks enable row level security;
alter table public.rate_limits enable row level security;

-- ------------------------------------------------------------------ counts and points
-- One current rating = one point. Clearing a rating takes the point back, so it cannot be farmed.
create or replace function public.ratings_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') then
    update items set up_count = up_count - (old.value = 1)::int,
                     down_count = down_count - (old.value = -1)::int where id = old.item_id;
  end if;
  if tg_op in ('INSERT','UPDATE') then
    update items set up_count = up_count + (new.value = 1)::int,
                     down_count = down_count + (new.value = -1)::int where id = new.item_id;
  end if;
  if tg_op = 'INSERT' then update profiles set points = points + 1 where user_id = new.user_id; end if;
  if tg_op = 'DELETE' then update profiles set points = points - 1 where user_id = old.user_id; end if;
  return null;
end $$;
drop trigger if exists ratings_count on public.ratings;
create trigger ratings_count after insert or delete or update of value on public.ratings
for each row execute function public.ratings_count();

-- ------------------------------------------------------------------ new accounts
create or replace function public.make_profile(p_id uuid, p_email text, p_meta jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare base text; candidate text; n int := 0;
begin
  if exists (select 1 from profiles where user_id = p_id) then return; end if;
  base := lower(regexp_replace(coalesce(nullif(p_meta->>'username',''), nullif(p_meta->>'display_name',''), split_part(p_email,'@',1), 'rater'), '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then base := 'rater'; end if;
  base := left(base, 20);
  candidate := base;
  loop
    begin
      insert into profiles (user_id, username, display_name)
      values (p_id, candidate, left(coalesce(nullif(trim(p_meta->>'display_name'),''), candidate), 40));
      return;
    exception when unique_violation then
      if exists (select 1 from profiles where user_id = p_id) then return; end if;
      n := n + 1;
      candidate := base || floor(random()*9000+1000)::int;
      if n > 20 then candidate := 'r' || left(replace(p_id::text,'-',''), 20); end if;
    end;
  end loop;
end $$;

create or replace function public.on_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform make_profile(new.id, new.email, new.raw_user_meta_data); return new; end $$;
drop trigger if exists on_auth_user_created_wikirush on auth.users; -- the old game's trigger
drop trigger if exists duelio_new_user on auth.users;
create trigger duelio_new_user after insert on auth.users for each row execute function public.on_new_user();
-- Accounts that already exist keep working.
select public.make_profile(id, email, raw_user_meta_data) from auth.users;

-- ------------------------------------------------------------------ shared helpers
create or replace function public.item_json(i public.items, p_viewer uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', i.id, 'slug', i.slug, 'name', i.name, 'description', i.description, 'image', i.image,
    'sourceUrl', i.source_url, 'up', i.up_count, 'down', i.down_count, 'status', i.status,
    'categories', coalesce((select jsonb_agg(jsonb_build_object('slug', c.slug, 'name', c.name) order by c.position, c.name)
                            from item_categories ic join categories c on c.id = ic.category_id where ic.item_id = i.id), '[]'::jsonb),
    'mine', (select r.value from ratings r where r.item_id = i.id and r.user_id = p_viewer),
    'takes', (select count(*) from ratings r where r.item_id = i.id and r.take <> '' and not r.take_hidden))
$$;

create or replace function public.assert_active(p_user uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where user_id = p_user and not banned) then
    raise exception 'DUELIO:This account cannot do that.';
  end if;
end $$;

create or replace function public.assert_staff(p_actor uuid, p_admin boolean default false) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where user_id = p_actor and not banned
                 and (role = 'admin' or (not p_admin and role = 'staff'))) then
    raise exception 'DUELIO:Staff only.';
  end if;
end $$;

create or replace function public.api_hit(p_key text, p_limit int, p_seconds int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c int;
begin
  insert into rate_limits as r (key, window_start, n) values (p_key, now(), 1)
  on conflict (key) do update set
    n = case when r.window_start < now() - make_interval(secs => p_seconds) then 1 else r.n + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_seconds) then now() else r.window_start end
  returning n into c;
  return to_jsonb(c <= p_limit);
end $$;

-- ------------------------------------------------------------------ public reads
create or replace function public.api_categories() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.position, x.name), '[]'::jsonb) from (
    select c.slug, c.name, c.emoji, c.position,
      (select count(*) from item_categories ic join items i on i.id = ic.item_id and i.status = 'live' where ic.category_id = c.id) as count
    from categories c) x
$$;

-- "top" ranks by the lower bound of the approval rate, so 1 of 1 does not beat 90 of 100.
create or replace function public.wilson(up int, down int) returns double precision
language sql immutable as $$
  select case when up + down = 0 then 0 else
    ((up + 1.9208) / (up + down) - 1.96 * sqrt((up::float8 * down) / (up + down) + 0.9604) / (up + down))
    / (1 + 3.8416 / (up + down)) end
$$;

create or replace function public.api_items(p_q text, p_category text, p_sort text, p_limit int, p_offset int, p_viewer uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with f as (
    select i.* from items i
    where i.status = 'live'
      and (coalesce(p_q,'') = '' or position(lower(p_q) in lower(i.name || ' ' || i.description)) > 0)
      and (coalesce(p_category,'') = '' or exists (select 1 from item_categories ic join categories c on c.id = ic.category_id
                                                  where ic.item_id = i.id and c.slug = p_category))
  ), s as (
    select f.id, row_number() over (order by
      case when p_sort = 'top' then wilson(f.up_count, f.down_count) end desc nulls last,
      case when p_sort = 'popular' then f.up_count + f.down_count end desc nulls last,
      case when p_sort = 'divisive' then least(f.up_count, f.down_count) end desc nulls last,
      f.created_at desc, f.name) as pos
    from f
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'items', coalesce((select jsonb_agg(item_json(i, p_viewer) order by s.pos)
                       from s join items i on i.id = s.id
                       where s.pos > greatest(p_offset,0) and s.pos <= greatest(p_offset,0) + least(greatest(p_limit,1),100)), '[]'::jsonb))
$$;

create or replace function public.api_item(p_slug text, p_viewer uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare i items; cat categories; rnk int;
begin
  select * into i from items where slug = p_slug and status = 'live';
  if not found then return null; end if;
  select c.* into cat from item_categories ic join categories c on c.id = ic.category_id
    where ic.item_id = i.id order by c.position, c.name limit 1;
  if cat.id is not null and i.up_count + i.down_count > 0 then
    select 1 + count(*) into rnk from item_categories ic join items o on o.id = ic.item_id
      where ic.category_id = cat.id and o.status = 'live' and wilson(o.up_count,o.down_count) > wilson(i.up_count,i.down_count);
  end if;
  return item_json(i, p_viewer) || jsonb_build_object('rank', rnk,
    'rankIn', case when cat.id is null then null else jsonb_build_object('slug', cat.slug, 'name', cat.name) end,
    'myTake', coalesce((select take from ratings where item_id = i.id and user_id = p_viewer), ''));
end $$;

create or replace function public.api_takes(p_slug text, p_offset int) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
    select p.username, p.display_name as "displayName", p.avatar, r.value, r.take, r.updated_at as at
    from ratings r join items i on i.id = r.item_id and i.slug = p_slug and i.status = 'live'
    join profiles p on p.user_id = r.user_id and not p.banned
    where r.take <> '' and not r.take_hidden
    order by r.updated_at desc offset greatest(p_offset,0) limit 20) x
$$;

-- A random thing you have not rated, for the home card and Quick Rating.
create or replace function public.api_next(p_viewer uuid, p_category text, p_skip text[]) returns jsonb
language sql volatile security definer set search_path = public as $$
  select item_json(i, p_viewer) from items i
  where i.status = 'live' and not (i.id::text = any(coalesce(p_skip, '{}')))
    and not exists (select 1 from ratings r where r.item_id = i.id and r.user_id = p_viewer)
    and (coalesce(p_category,'') = '' or exists (select 1 from item_categories ic join categories c on c.id = ic.category_id
                                                where ic.item_id = i.id and c.slug = p_category))
  order by random() limit 1
$$;

-- ------------------------------------------------------------------ the hourly duel
-- Two listings from the same category, chosen at random once per clock hour and the same for everyone.
create or replace function public.api_hour_duel(p_viewer uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare h bigint := floor(extract(epoch from now()) / 3600); d hour_duels; cat uuid; a items; b items; picked uuid;
begin
  perform pg_advisory_xact_lock(918273);
  select * into d from hour_duels where hour = h;
  if found and (select count(*) from items where id in (d.a, d.b) and status = 'live') < 2 then
    delete from hour_duels where hour = h; d := null;
  end if;
  if d.hour is null then
    select c.id into cat from categories c
      where (select count(*) from item_categories ic join items i on i.id = ic.item_id and i.status = 'live' where ic.category_id = c.id) >= 2
      order by random() limit 1;
    if cat is null then return null; end if;
    -- Prefer listings that were not in the last duel.
    -- (random order, so the pair changes every hour)
    with prev as (select x.a, x.b from hour_duels x where x.hour < h order by x.hour desc limit 1),
    pick as (
      select i.id from item_categories ic join items i on i.id = ic.item_id and i.status = 'live'
      where ic.category_id = cat
      order by exists (select 1 from prev where i.id in (prev.a, prev.b)), random() limit 2
    )
    insert into hour_duels (hour, a, b) select h, (array_agg(id))[1], (array_agg(id))[2] from pick;
    select * into d from hour_duels where hour = h;
  end if;
  select * into a from items where id = d.a;
  select * into b from items where id = d.b;
  select item_id into picked from duel_picks where hour = h and user_id = p_viewer;
  return jsonb_build_object('hour', h, 'endsAt', to_timestamp((h+1)*3600),
    'a', item_json(a, p_viewer), 'b', item_json(b, p_viewer), 'picked', picked,
    'picksA', (select count(*) from duel_picks where hour = h and item_id = d.a),
    'picksB', (select count(*) from duel_picks where hour = h and item_id = d.b));
end $$;

create or replace function public.api_duel_pick(p_user uuid, p_hour bigint, p_item uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform assert_active(p_user);
  if p_hour <> floor(extract(epoch from now()) / 3600) or not exists (select 1 from hour_duels where hour = p_hour and p_item in (a,b)) then
    raise exception 'DUELIO:That duel has ended. A new one is up.';
  end if;
  insert into duel_picks (hour, user_id, item_id) values (p_hour, p_user, p_item) on conflict (hour, user_id) do nothing;
  return api_hour_duel(p_user);
end $$;

-- ------------------------------------------------------------------ rating
create or replace function public.api_rate(p_user uuid, p_item uuid, p_value int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i items;
begin
  perform assert_active(p_user);
  if not exists (select 1 from items where id = p_item and status = 'live') then raise exception 'DUELIO:That listing is not available.'; end if;
  if p_value = 0 then
    delete from ratings where user_id = p_user and item_id = p_item;
  elsif p_value in (1,-1) then
    insert into ratings (user_id, item_id, value) values (p_user, p_item, p_value)
    on conflict (user_id, item_id) do update set value = excluded.value, updated_at = now() where ratings.value <> excluded.value;
  else raise exception 'DUELIO:Rate thumbs up or thumbs down.';
  end if;
  select * into i from items where id = p_item;
  return jsonb_build_object('up', i.up_count, 'down', i.down_count, 'mine', nullif(p_value,0),
    'points', (select points from profiles where user_id = p_user));
end $$;

create or replace function public.api_take(p_user uuid, p_item uuid, p_take text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform assert_active(p_user);
  -- An edited take stays hidden if staff hid it.
  update ratings set take = left(trim(coalesce(p_take,'')), 500), updated_at = now() where user_id = p_user and item_id = p_item;
  if not found then raise exception 'DUELIO:Rate it first, then add your take.'; end if;
  return 'true'::jsonb;
end $$;

create or replace function public.api_report(p_user uuid, p_item uuid, p_username text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  perform assert_active(p_user);
  if char_length(trim(coalesce(p_reason,''))) < 3 then raise exception 'DUELIO:Say what is wrong in a few words.'; end if;
  if coalesce(p_username,'') <> '' then
    select user_id into target from profiles where username = p_username;
    if target is null then raise exception 'DUELIO:Nothing to report.'; end if;
  end if;
  if p_item is null and target is null then raise exception 'DUELIO:Nothing to report.'; end if;
  insert into content_reports (item_id, target_user, reporter, reason) values (p_item, target, p_user, left(trim(p_reason), 300));
  return 'true'::jsonb;
end $$;

-- ------------------------------------------------------------------ people
create or replace function public.api_me(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform make_profile(u.id, u.email, u.raw_user_meta_data) from auth.users u where u.id = p_user;
  return (select jsonb_build_object('username', username, 'displayName', display_name, 'bio', bio, 'avatar', avatar,
    'banner', banner, 'role', role, 'points', points, 'banned', banned) from profiles where user_id = p_user);
end $$;

create or replace function public.api_mine(p_user uuid, p_ids text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(item_id, value), '{}'::jsonb) from ratings where user_id = p_user and item_id::text = any(p_ids)
$$;

create or replace function public.api_update_profile(p_user uuid, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u text := lower(p_patch->>'username');
begin
  perform assert_active(p_user);
  if u is not null and u !~ '^[a-z0-9_]{3,24}$' then raise exception 'DUELIO:Usernames are 3 to 24 letters, numbers or underscores.'; end if;
  if (p_patch ? 'displayName') and char_length(trim(p_patch->>'displayName')) not between 1 and 40 then raise exception 'DUELIO:Your name must be 1 to 40 characters.'; end if;
  if coalesce(p_patch->>'avatar','') <> '' and (p_patch->>'avatar') !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'DUELIO:That picture could not be used.'; end if;
  if coalesce(p_patch->>'banner','') <> '' and (p_patch->>'banner') !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'DUELIO:That picture could not be used.'; end if;
  if char_length(coalesce(p_patch->>'avatar','')) > 40000 or char_length(coalesce(p_patch->>'banner','')) > 250000 then raise exception 'DUELIO:That picture is too large.'; end if;
  begin
    update profiles set
      username = coalesce(u, username),
      display_name = coalesce(trim(p_patch->>'displayName'), display_name),
      bio = coalesce(left(p_patch->>'bio', 300), bio),
      avatar = coalesce(p_patch->>'avatar', avatar),
      banner = coalesce(p_patch->>'banner', banner)
    where user_id = p_user;
  exception when unique_violation then raise exception 'DUELIO:That username is taken.';
  end;
  return api_me(p_user);
end $$;

create or replace function public.api_profile(p_username text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('username', username, 'displayName', display_name, 'bio', bio, 'avatar', avatar, 'banner', banner,
    'points', points, 'role', role, 'joined', created_at,
    'up', (select count(*) from ratings r join items i on i.id = r.item_id and i.status='live' where r.user_id = p.user_id and r.value = 1),
    'down', (select count(*) from ratings r join items i on i.id = r.item_id and i.status='live' where r.user_id = p.user_id and r.value = -1),
    'rank', (select 1 + count(*) from profiles o where not o.banned and o.points > p.points))
  from profiles p where username = lower(p_username) and not banned
$$;

create or replace function public.api_profile_ratings(p_username text, p_filter text, p_q text, p_offset int, p_viewer uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with f as (
    select i.id, r.value, r.updated_at, case when r.take_hidden then '' else r.take end as take
    from profiles p join ratings r on r.user_id = p.user_id join items i on i.id = r.item_id and i.status = 'live'
    where p.username = lower(p_username) and not p.banned
      and (p_filter not in ('up','down') or r.value = case when p_filter = 'up' then 1 else -1 end)
      and (coalesce(p_q,'') = '' or position(lower(p_q) in lower(i.name)) > 0)
  )
  select jsonb_build_object('total', (select count(*) from f), 'rows', coalesce((
    select jsonb_agg(jsonb_build_object('item', item_json(i, p_viewer), 'value', x.value, 'take', x.take, 'at', x.updated_at) order by x.updated_at desc, i.name)
    from (select * from f order by updated_at desc, id offset greatest(p_offset,0) limit 10) x join items i on i.id = x.id), '[]'::jsonb))
$$;

create or replace function public.api_top_raters() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.points desc, x.username), '[]'::jsonb) from (
    select username, display_name as "displayName", avatar, points from profiles
    where not banned and points > 0 order by points desc, username limit 50) x
$$;

-- ------------------------------------------------------------------ staff desk
create or replace function public.staff_stats(p_actor uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_staff(p_actor);
  return jsonb_build_object(
    'listings', (select count(*) from items where status = 'live'),
    'members', (select count(*) from profiles),
    'ratings', (select count(*) from ratings),
    'ratingsToday', (select count(*) from ratings where updated_at > now() - interval '24 hours'),
    'openReports', (select count(*) from content_reports where status = 'open'));
end $$;

create or replace function public.staff_items(p_actor uuid, p_q text, p_offset int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_staff(p_actor);
  return (with f as (select * from items where coalesce(p_q,'') = '' or position(lower(p_q) in lower(name)) > 0)
    select jsonb_build_object('total', (select count(*) from f), 'items', coalesce((
      select jsonb_agg(item_json(i, null) order by i.created_at desc, i.name) from items i
      where i.id in (select id from f order by created_at desc, name offset greatest(p_offset,0) limit 30)), '[]'::jsonb)));
end $$;

-- p: {id?, name, slug?, description, image, sourceUrl, status, categories: [slug]}
create or replace function public.staff_save_item(p_actor uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p->>'id','')::uuid; v_name text := trim(p->>'name'); base text; v_slug text;
begin
  perform assert_staff(p_actor);
  if char_length(coalesce(v_name,'')) not between 1 and 100 then raise exception 'DUELIO:A listing needs a name (up to 100 characters).'; end if;
  if coalesce(p->>'image','') <> '' and p->>'image' !~ '^https://' then raise exception 'DUELIO:Image links must start with https://'; end if;
  if coalesce(p->>'sourceUrl','') <> '' and p->>'sourceUrl' !~ '^https://' then raise exception 'DUELIO:Source links must start with https://'; end if;
  begin
    if v_id is null then
      base := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
      if base = '' then base := 'listing'; end if;
      v_slug := left(base, 60);
      if exists (select 1 from items where slug = v_slug) then v_slug := v_slug || '-' || substr(md5(random()::text), 1, 5); end if;
      insert into items (slug, name, description, image, source_url, status)
      values (v_slug, v_name, left(coalesce(p->>'description',''),500), coalesce(p->>'image',''), coalesce(p->>'sourceUrl',''), coalesce(nullif(p->>'status',''),'live'))
      returning id into v_id;
    else
      update items set name = v_name, description = left(coalesce(p->>'description',''),500), image = coalesce(p->>'image',''),
        source_url = coalesce(p->>'sourceUrl',''), status = coalesce(nullif(p->>'status',''), status) where id = v_id;
      if not found then raise exception 'DUELIO:Listing not found.'; end if;
    end if;
  exception when unique_violation then raise exception 'DUELIO:"%" is already listed.', v_name;
  end;
  delete from item_categories where item_id = v_id;
  insert into item_categories (item_id, category_id)
    select v_id, c.id from categories c where c.slug in (select jsonb_array_elements_text(coalesce(p->'categories','[]'::jsonb)));
  return (select item_json(i, null) from items i where id = v_id);
end $$;

create or replace function public.staff_delete_item(p_actor uuid, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin perform assert_staff(p_actor); delete from items where id = p_id; return 'true'::jsonb; end $$;

create or replace function public.staff_save_category(p_actor uuid, p_slug text, p_name text, p_emoji text, p_position int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s text := coalesce(nullif(p_slug,''), trim(both '-' from regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g')));
begin
  perform assert_staff(p_actor);
  if char_length(trim(coalesce(p_name,''))) not between 1 and 40 or coalesce(s,'') = '' then raise exception 'DUELIO:A category needs a name.'; end if;
  insert into categories (slug, name, emoji, position) values (s, trim(p_name), coalesce(nullif(p_emoji,''),'⭐'), coalesce(p_position,100))
  on conflict (slug) do update set name = excluded.name, emoji = excluded.emoji, position = excluded.position;
  return 'true'::jsonb;
end $$;

create or replace function public.staff_delete_category(p_actor uuid, p_slug text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin perform assert_staff(p_actor); delete from categories where slug = p_slug; return 'true'::jsonb; end $$;

create or replace function public.staff_reports(p_actor uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_staff(p_actor);
  return (select coalesce(jsonb_agg(x order by x.at), '[]'::jsonb) from (
    select r.id, r.reason, r.created_at as at, i.name as "itemName", i.slug as "itemSlug", t.username as target,
      rep.username as reporter, rt.take
    from content_reports r left join items i on i.id = r.item_id
    left join profiles t on t.user_id = r.target_user join profiles rep on rep.user_id = r.reporter
    left join ratings rt on rt.item_id = r.item_id and rt.user_id = r.target_user
    where r.status = 'open' limit 100) x);
end $$;

-- remove: a take is hidden; a profile has its pictures and bio cleared; a listing is hidden.
create or replace function public.staff_resolve(p_actor uuid, p_report uuid, p_remove boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r content_reports;
begin
  perform assert_staff(p_actor);
  select * into r from content_reports where id = p_report and status = 'open';
  if not found then return 'true'::jsonb; end if;
  if p_remove then
    if r.target_user is not null and r.item_id is not null then
      update ratings set take_hidden = true where user_id = r.target_user and item_id = r.item_id;
    elsif r.target_user is not null then
      update profiles set avatar = '', banner = '', bio = '', display_name = username where user_id = r.target_user;
    else update items set status = 'hidden' where id = r.item_id;
    end if;
  end if;
  update content_reports set status = case when p_remove then 'removed' else 'dismissed' end where id = p_report;
  return 'true'::jsonb;
end $$;

create or replace function public.staff_members(p_actor uuid, p_q text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_staff(p_actor);
  return (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select username, display_name as "displayName", role, banned, points, created_at as joined from profiles
    where coalesce(p_q,'') = '' or position(lower(p_q) in lower(username || ' ' || display_name)) > 0
    order by (role <> 'member') desc, created_at desc limit 50) x);
end $$;

create or replace function public.staff_set_role(p_actor uuid, p_username text, p_role text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform assert_staff(p_actor, true);
  if p_role not in ('member','staff','admin') then raise exception 'DUELIO:Unknown role.'; end if;
  if exists (select 1 from profiles where username = p_username and user_id = p_actor) then raise exception 'DUELIO:You cannot change your own role.'; end if;
  update profiles set role = p_role where username = p_username;
  return 'true'::jsonb;
end $$;

-- Banning removes the person's ratings, so their votes stop counting. Staff can ban members only.
create or replace function public.staff_ban(p_actor uuid, p_username text, p_ban boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t profiles;
begin
  perform assert_staff(p_actor);
  select * into t from profiles where username = p_username;
  if not found then raise exception 'DUELIO:No such member.'; end if;
  if t.user_id = p_actor or t.role = 'admin' or (t.role = 'staff' and (select role from profiles where user_id = p_actor) <> 'admin') then
    raise exception 'DUELIO:You cannot ban that account.';
  end if;
  update profiles set banned = p_ban where user_id = t.user_id;
  if p_ban then
    delete from ratings where user_id = t.user_id;
    delete from duel_picks where user_id = t.user_id;
  end if;
  return 'true'::jsonb;
end $$;

-- ------------------------------------------------------------------ only the server may call any of this
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.proname like 'api\_%' or p.proname like 'staff\_%'
      or p.proname in ('make_profile','on_new_user','ratings_count','item_json','assert_active','assert_staff','wilson'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- ------------------------------------------------------------------ starting categories
insert into public.categories (slug, name, emoji, position) values
  ('movies','Movies','🎬',10), ('music','Music','🎤',20), ('food','Food','🍔',30), ('sports','Sports','⚽',40),
  ('people','Famous people','🌟',50), ('politicians','Politicians','🏛️',60), ('places','Places','🌍',70),
  ('games','Games','🎮',80), ('history','History','📜',90), ('animals','Animals','🐾',100)
on conflict (slug) do nothing;
