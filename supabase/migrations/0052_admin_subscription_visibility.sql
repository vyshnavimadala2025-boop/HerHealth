-- SIRILA — Stage 6E-1: Admin Subscription Visibility (READ-ONLY)
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE: closes the largest operational gap left after Stage 6D — nothing
-- in this codebase let an admin see a user's subscription/billing state.
-- This migration adds exactly one function, admin_list_subscriptions(),
-- following the EXACT precedent admin_list_users() (0022) and
-- admin_user_detail() (0023) already established: is_admin() checked
-- first, `stable security definer`, pinned search_path, bound parameters
-- (no string concatenation, no injection surface), explicit revoke from
-- anon (not just `public` — the 0021 lesson), grant to authenticated only,
-- server-side search/filter/sort/pagination via a `count(*) over()`
-- window rather than ever returning the full table.
--
-- THIS IS READ-ONLY. No INSERT/UPDATE/DELETE statement of any kind exists
-- in this file. The one existing admin mutation path,
-- admin_set_user_subscription (0046), is completely untouched and remains
-- the only way to change a subscription's trusted state — this migration
-- does not call it, wrap it, or expose it, and no frontend code added in
-- this stage calls it either. Manual subscription editing, activation,
-- cancellation, plan changes, refunds, trial controls, and pause/resume
-- are all explicitly out of scope for this migration and this stage.
--
-- Fields returned are the same fields already visible to the subscription
-- owner via getSubscription() (subscriptionService.ts) plus provider
-- identifiers/plan name/user identity — nothing an admin couldn't already
-- justify seeing for support purposes, and nothing from
-- subscription_events.payload (which can carry more provider detail) is
-- exposed by this function at all; that remains a separate, deliberately
-- unbuilt capability (0043's own header already anticipated needing a
-- curating RPC for exactly this, never a raw table policy, if that
-- capability is ever added).
--
-- Depends on 0019_admin_roles.sql (public.is_admin()).

create or replace function public.admin_list_subscriptions(
  p_search text default null,
  p_status text default 'all',
  p_provider text default 'all',
  p_sort text default 'newest',
  p_page integer default 1,
  p_page_size integer default 25
)
returns table (
  user_id uuid,
  full_name text,
  email text,
  plan_slug text,
  plan_name text,
  status text,
  billing_interval text,
  provider text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean,
  cancelled_at timestamptz,
  updated_at timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := least(greatest(coalesce(p_page_size, 25), 1), 100);
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  return query
  with filtered as (
    select
      s.user_id,
      p.full_name,
      p.email,
      pl.slug as plan_slug,
      pl.name as plan_name,
      s.status,
      s.billing_interval,
      s.provider,
      s.provider_subscription_id,
      s.current_period_start,
      s.current_period_end,
      s.cancel_at_period_end,
      s.cancelled_at,
      s.updated_at
    from public.subscriptions s
    left join public.profiles p on p.id = s.user_id
    join public.plans pl on pl.id = s.plan_id
    where
      (
        v_search is null
        or p.full_name ilike '%' || v_search || '%'
        or p.email ilike '%' || v_search || '%'
        or s.user_id::text = v_search
        or s.provider_subscription_id = v_search
      )
      and (p_status is null or p_status = 'all' or s.status = p_status)
      and (
        p_provider is null or p_provider = 'all'
        or (p_provider = 'none' and s.provider is null)
        or s.provider = p_provider
      )
  )
  select
    f.user_id,
    f.full_name,
    f.email,
    f.plan_slug,
    f.plan_name,
    f.status,
    f.billing_interval,
    f.provider,
    f.provider_subscription_id,
    f.current_period_start,
    f.current_period_end,
    f.cancel_at_period_end,
    f.cancelled_at,
    f.updated_at,
    count(*) over() as total_count
  from filtered f
  order by
    case when p_sort = 'oldest' then f.updated_at end asc,
    case when p_sort = 'newest' or p_sort is null then f.updated_at end desc,
    case when p_sort = 'period_end_asc' then f.current_period_end end asc nulls last,
    case when p_sort = 'period_end_desc' then f.current_period_end end desc nulls last,
    f.updated_at desc
  limit v_page_size
  offset (v_page - 1) * v_page_size;
end;
$$;

revoke all on function public.admin_list_subscriptions(text, text, text, text, integer, integer) from public;
revoke execute on function public.admin_list_subscriptions(text, text, text, text, integer, integer) from anon;
grant execute on function public.admin_list_subscriptions(text, text, text, text, integer, integer) to authenticated;

comment on function public.admin_list_subscriptions(text, text, text, text, integer, integer) is
  'Admin-only, READ-ONLY, paginated, searchable/filterable/sortable '
  'subscription directory for /admin/subscriptions. Checks '
  'public.is_admin() internally and raises an exception for any non-admin '
  'caller; EXECUTE is explicitly revoked from anon and granted only to '
  'authenticated. Contains no INSERT/UPDATE/DELETE of any kind. Returns '
  'user identity, plan, status, provider identifiers, billing period, '
  'cancellation state, and updated_at — never subscription_events.payload '
  'or any provider secret. p_search/p_status/p_provider/p_sort/p_page/'
  'p_page_size are ordinary bound function parameters, not concatenated '
  'SQL, so there is no injection surface. Does not call, wrap, or expose '
  'admin_set_user_subscription (0046) — that remains the sole mutation '
  'path and is not reachable from any frontend code added in this stage.';
