-- =============================================================================
-- Naav Bins · 005 · Students can delete their own account
--
-- Run AFTER 004_wallet_cashback.sql. Safe to run more than once.
--
-- Deleting a student (auth.users -> user_profiles, on delete cascade) removes their ledgers,
-- flags and claims. Two kinds of records are kept, without the student's identity:
--   * deposits (waste_logs), which bin fill, contamination and campus totals depend on;
--     user_id, image_hash and gps_distance_m are cleared;
--   * counter payments (vendor_payments): a completed payment is money the campus owes the
--     vendor, so it stays in the counter's settlement with user_id NULL.
--   * a security record (deleted_accounts): email, final balances and fraud flags, kept for
--     2 years for fraud checks, visible only to admins, then purged.
-- It also:
--   * makes naav_refund_payment refuse a payment whose student no longer exists, instead of
--     marking it Refunded while crediting nobody.
-- The foreign key keeps its name (vendor_payments_user_id_fkey) because the API joins on it.
-- =============================================================================
begin;

alter table public.vendor_payments alter column user_id drop not null;
alter table public.vendor_payments drop constraint if exists vendor_payments_user_id_fkey;
alter table public.vendor_payments
    add constraint vendor_payments_user_id_fkey
    foreign key (user_id) references public.user_profiles (id) on delete set null;

-- Deposits (waste_logs) feed bin fill estimates, contamination rates and campus totals, so they
-- are kept too, made anonymous: the user link, photo fingerprint and GPS distance are cleared.
alter table public.waste_logs alter column user_id drop not null;
alter table public.waste_logs drop constraint if exists waste_logs_user_id_fkey;
alter table public.waste_logs
    add constraint waste_logs_user_id_fkey
    foreign key (user_id) references public.user_profiles (id) on delete set null;

-- Security record: who deleted their account, with their final balances, kept for a fixed period
-- (purge_after) so fraud stays traceable. Admin-only (RLS on, no policies). Their fraud flags are
-- kept and linked here instead of being deleted; purging the record removes those flags too.
create table if not exists public.deleted_accounts (
    id              uuid primary key,                  -- the former user id
    email           text,
    name            text,
    role            text,
    department      text,
    hostel          text,
    eco_points      integer not null default 0,
    wallet_inr      integer not null default 0,
    pending_points  integer not null default 0,
    items           integer not null default 0,
    flag_count      integer not null default 0,
    was_blocked     boolean not null default false,
    account_created timestamptz,
    deleted_at      timestamptz not null default now(),
    purge_after     timestamptz not null default now() + interval '2 years'
);
create index if not exists deleted_accounts_deleted_idx on public.deleted_accounts (deleted_at desc);
alter table public.deleted_accounts enable row level security;
revoke all on public.deleted_accounts from anon, authenticated;

alter table public.fraud_flags add column if not exists deleted_account_id uuid
    references public.deleted_accounts (id) on delete cascade;
alter table public.fraud_flags drop constraint if exists fraud_flags_user_id_fkey;
alter table public.fraud_flags
    add constraint fraud_flags_user_id_fkey
    foreign key (user_id) references public.user_profiles (id) on delete set null;

-- Runs just before a profile is deleted: write the security record, re-link flags, anonymise deposits.
drop trigger if exists naav_anonymise_user_logs on public.user_profiles;
drop function if exists public.naav_anonymise_user_logs();
create or replace function public.naav_archive_deleted_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    insert into public.deleted_accounts
        (id, email, name, role, department, hostel, eco_points, wallet_inr, pending_points,
         items, flag_count, was_blocked, account_created)
    values (
        old.id, old.email, old.name, old.role, old.department, old.hostel,
        coalesce(old."ecoPoints", 0), coalesce(old."walletBalance", 0), coalesce(old.pending_points, 0),
        (select count(*) from public.waste_logs where user_id = old.id and accepted),
        (select count(*) from public.fraud_flags where user_id = old.id),
        coalesce(old.is_blocked, false), old."createdAt"
    )
    on conflict (id) do nothing;
    update public.fraud_flags set deleted_account_id = old.id where user_id = old.id;
    update public.waste_logs
       set user_id = null, image_hash = null, gps_distance_m = null
     where user_id = old.id;
    return old;
end;
$$;
drop trigger if exists naav_archive_deleted_user on public.user_profiles;
create trigger naav_archive_deleted_user
    before delete on public.user_profiles
    for each row execute function public.naav_archive_deleted_user();
revoke execute on function public.naav_archive_deleted_user() from public, anon, authenticated;

-- Remove security records past their retention date (and the flags linked to them).
create or replace function public.naav_purge_deleted_accounts() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
    delete from public.deleted_accounts where purge_after < now();
    get diagnostics n = row_count;
    return n;
end;
$$;
revoke execute on function public.naav_purge_deleted_accounts() from public, anon, authenticated;
grant  execute on function public.naav_purge_deleted_accounts() to service_role;

create or replace function public.naav_refund_payment(
    p_code text, p_actor text, p_reason text, p_window_days integer default 7
) returns text
language plpgsql security definer set search_path = '' as $$
declare
    r        public.vendor_payments%rowtype;
    v_reason text := btrim(coalesce(p_reason, ''));
begin
    if char_length(v_reason) < 3 or char_length(v_reason) > 200 then return 'no_reason'; end if;
    select * into r from public.vendor_payments where code = p_code for update;
    if not found then return 'not_found'; end if;
    if r.status <> 'Completed' then return 'not_completed'; end if;
    if r.user_id is null then return 'user_deleted'; end if;
    if r.completed_at < now() - make_interval(days => greatest(coalesce(p_window_days, 7), 0)) then
        return 'too_old';
    end if;
    update public.vendor_payments
       set status = 'Refunded', refunded_at = now(), refunded_by = p_actor, refund_reason = v_reason
     where id = r.id;
    perform set_config('naav.kind', 'payment_refund', true);
    perform set_config('naav.ref', r.code, true);
    update public.user_profiles set "walletBalance" = "walletBalance" + r.amount_inr where id = r.user_id;
    return 'ok';
end;
$$;

revoke execute on function public.naav_refund_payment(text, text, text, integer) from public, anon, authenticated;
grant  execute on function public.naav_refund_payment(text, text, text, integer) to service_role;

commit;
