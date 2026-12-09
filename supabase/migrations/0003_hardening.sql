create unique index if not exists recharge_packages_name_unique on public.recharge_packages(name);

create or replace function public.unlock_profile(p_profile_id uuid,p_unlock_type text) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_user uuid:=auth.uid(); v_cost bigint; v_balance bigint; v_unlock uuid; v_owner uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_unlock_type not in ('details','biodata','pdf') then raise exception 'Invalid unlock type'; end if;
 select user_id into v_owner from profiles where id=p_profile_id and status='approved' and is_hidden=false;
 if v_owner is null then raise exception 'Profile unavailable'; end if;
 if v_owner=v_user then raise exception 'You cannot unlock your own profile'; end if;
 if exists(select 1 from profile_unlocks where user_id=v_user and profile_id=p_profile_id and unlock_type=p_unlock_type) then return jsonb_build_object('already_unlocked',true); end if;
 select case p_unlock_type when 'details' then coalesce((value->>'details')::bigint,10) when 'biodata' then coalesce((value->>'biodata')::bigint,15) else coalesce((value->>'pdf')::bigint,10) end into v_cost from website_settings where key='unlock_pricing';
 v_cost:=coalesce(v_cost,case p_unlock_type when 'details' then 10 when 'biodata' then 15 else 10 end);
 select balance into v_balance from wallets where user_id=v_user for update;
 if coalesce(v_balance,0)<v_cost then raise exception 'Insufficient wallet balance'; end if;
 update wallets set balance=balance-v_cost,updated_at=now() where user_id=v_user;
 insert into profile_unlocks(user_id,profile_id,unlock_type,credits_spent) values(v_user,p_profile_id,p_unlock_type,v_cost) returning id into v_unlock;
 insert into wallet_transactions(user_id,amount,kind,reference_type,reference_id,description) values(v_user,-v_cost,'debit','profile_unlock',v_unlock,'Profile unlock: '||p_unlock_type);
 return jsonb_build_object('success',true,'credits_spent',v_cost,'unlock_id',v_unlock);
end; $$;
revoke all on function public.unlock_profile(uuid,text) from public;grant execute on function public.unlock_profile(uuid,text) to authenticated;

-- Restrict staff profile visibility to roles that actually review biodata; finance/support do not need it.

create or replace function public.notify_profile_submission() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.notifications(user_id,title,body) values(new.user_id,'বায়োডাটা জমা হয়েছে','আপনার বায়োডাটা পর্যালোচনার অপেক্ষায় রয়েছে।');
 return new;
end; $$;
create trigger profile_submission_notification after insert on public.profiles for each row when (new.status='pending') execute function public.notify_profile_submission();

-- Critical privacy hardening: do not expose the base profiles table to anonymous users.
drop policy if exists "profiles public approved" on public.profiles;
create policy "profiles owner read" on public.profiles for select to authenticated using(user_id=auth.uid());
create policy "profiles reviewer read" on public.profiles for select to authenticated using(public.has_role(array['super_admin','admin','moderator']::public.app_role[]));
create policy "profiles unlocked read" on public.profiles for select to authenticated using(exists(select 1 from public.profile_unlocks u where u.profile_id=id and u.user_id=auth.uid()));

-- Public view is deliberately a narrow, non-sensitive projection and runs with view-owner privileges.
create or replace view public.profiles_public with (security_invoker=false) as
select id,profile_code,gender,date_part('year',age(current_date,date_of_birth))::int as age,height_cm,marital_status,district,education_summary,profession,introduction,is_verified,created_at,status,is_hidden
from public.profiles where status='approved' and is_hidden=false;
revoke all on public.profiles_public from public;
grant select on public.profiles_public to anon,authenticated;

-- Unlock grants read-only access to biodata sections, never to another user's account or contact record.
create policy "education unlocked read" on public.profile_education for select to authenticated using(exists(select 1 from public.profile_unlocks u where u.profile_id=public.profile_education.profile_id and u.user_id=auth.uid()));
create policy "religious unlocked read" on public.profile_religious_info for select to authenticated using(exists(select 1 from public.profile_unlocks u where u.profile_id=public.profile_religious_info.profile_id and u.user_id=auth.uid()));
create policy "family unlocked read" on public.profile_family for select to authenticated using(exists(select 1 from public.profile_unlocks u where u.profile_id=public.profile_family.profile_id and u.user_id=auth.uid()));
create policy "preferences unlocked read" on public.profile_preferences for select to authenticated using(exists(select 1 from public.profile_unlocks u where u.profile_id=public.profile_preferences.profile_id and u.user_id=auth.uid()));

-- Staff should only see account phone details where operationally needed.
drop policy if exists "users read own" on public.users;
create policy "users read own or authorized staff" on public.users for select to authenticated using(id=auth.uid() or public.has_role(array['super_admin','admin','support_staff']::public.app_role[]));
