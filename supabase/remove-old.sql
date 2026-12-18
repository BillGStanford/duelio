-- OPTIONAL and PERMANENT: deletes everything the old Duelio stored (dilemmas, matchups, WikiRush).
-- Accounts are kept. Export anything you want first, then run this after supabase/duelio.sql.
drop view if exists public.wikirush_daily_board;
drop trigger if exists on_auth_user_created_wikirush on auth.users;
do $$
declare t record; f record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename not in
    ('profiles','categories','items','item_categories','ratings','content_reports','hour_duels','duel_picks','rate_limits')
    and (tablename like 'wiki%' or tablename like 'duel\_%' or tablename in
      ('dilemmas','votes','daily_dilemmas','defenses','defense_endorsements','submissions','reports','events'))
  loop execute format('drop table if exists public.%I cascade', t.tablename); end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.proname like '%wikirush%' or p.proname in ('duel_ensure_active_round','duel_admin_close_round','duel_cast_vote'))
  loop execute format('drop function if exists %s cascade', f.sig); end loop;
end $$;
