-- Production hardening: prevent client-controlled payment amounts and protected profile fields.
create unique index if not exists payments_transaction_id_ci on public.payments(lower(transaction_id));

-- Users may not insert arbitrary payment credit values. Only this RPC snapshots an active package.
drop policy if exists "payment own create" on public.payments;
revoke insert, update, delete on public.payments from authenticated;

create or replace function public.create_recharge_request(
  p_package_id uuid, p_method text, p_sender_number text, p_transaction_id text
) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_user uuid:=auth.uid(); v_pkg public.recharge_packages%rowtype; v_id uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_method not in ('bkash','nagad','rocket','manual') then raise exception 'Unsupported payment method'; end if;
  if length(trim(p_sender_number)) not between 8 and 20 then raise exception 'Invalid sender number'; end if;
  if length(trim(p_transaction_id)) not between 5 and 100 then raise exception 'Invalid transaction ID'; end if;
  select * into v_pkg from public.recharge_packages where id=p_package_id and is_active=true;
  if not found then raise exception 'Package unavailable'; end if;
  insert into public.payments(user_id,recharge_package_id,amount,credits,method,sender_number,transaction_id,status)
  values(v_user,v_pkg.id,v_pkg.amount,v_pkg.credits,p_method,trim(p_sender_number),trim(p_transaction_id),'pending') returning id into v_id;
  insert into public.notifications(user_id,title,body) values(v_user,'পেমেন্ট রিকোয়েস্ট জমা হয়েছে','আপনার রিচার্জ রিকোয়েস্ট যাচাইয়ের অপেক্ষায় রয়েছে। যাচাই না হওয়া পর্যন্ত ক্রেডিট যোগ হবে না।');
  return v_id;
exception when unique_violation then raise exception 'এই Transaction ID আগে জমা দেওয়া হয়েছে';
end; $$;
revoke all on function public.create_recharge_request(uuid,text,text,text) from public;
grant execute on function public.create_recharge_request(uuid,text,text,text) to authenticated;

-- A member can edit their own biodata, but cannot self-approve or self-verify it.
create or replace function public.guard_profile_owner_update() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if auth.uid()=old.user_id and not public.has_role(array['super_admin','admin','moderator']::public.app_role[]) then
   if new.user_id<>old.user_id or new.profile_code<>old.profile_code or new.is_verified<>old.is_verified or new.gender<>old.gender or new.date_of_birth<>old.date_of_birth then
     raise exception 'Protected profile fields cannot be changed';
   end if;
   if new.status not in ('draft','pending','hidden') then raise exception 'Invalid profile status'; end if;
   if new.status='hidden' then new.is_hidden:=true; end if;
   if old.status='approved' and new.status='pending' then new.is_hidden:=true; end if;
 end if;
 new.updated_at:=now();
 return new;
end; $$;
drop trigger if exists guard_profile_owner_update on public.profiles;
create trigger guard_profile_owner_update before update on public.profiles for each row execute function public.guard_profile_owner_update();

-- Make finance verification single-credit and require an explicit non-empty reconciliation reference.
create or replace function public.verify_payment_and_credit(p_payment_id uuid,p_provider_reference text)
returns void language plpgsql security definer set search_path=public as $$
declare v_actor uuid:=auth.uid(); v_payment public.payments%rowtype;
begin
 if not public.has_role(array['super_admin','admin','finance_manager']::public.app_role[]) then raise exception 'Forbidden'; end if;
 if length(trim(coalesce(p_provider_reference,'')))<3 then raise exception 'Verification reference required'; end if;
 select * into v_payment from public.payments where id=p_payment_id for update;
 if not found then raise exception 'Payment not found'; end if;
 if v_payment.status='verified' then return; end if;
 if v_payment.status<>'pending' then raise exception 'Payment is not pending'; end if;
 update public.payments set status='verified',provider_reference=trim(p_provider_reference),verified_by=v_actor,verified_at=now() where id=p_payment_id;
 update public.wallets set balance=balance+v_payment.credits,updated_at=now() where user_id=v_payment.user_id;
 if not found then raise exception 'Wallet not found'; end if;
 insert into public.wallet_transactions(user_id,amount,kind,reference_type,reference_id,description)
 values(v_payment.user_id,v_payment.credits,'credit','payment',p_payment_id,'Verified recharge');
 insert into public.notifications(user_id,title,body) values(v_payment.user_id,'ওয়ালেট রিচার্জ সফল','যাচাইকৃত পেমেন্টের ক্রেডিট আপনার ওয়ালেটে যোগ হয়েছে।');
 insert into public.admin_audit_logs(actor_id,action,target_type,target_id,details)
 values(v_actor,'payment_verified','payment',p_payment_id,jsonb_build_object('provider_reference',trim(p_provider_reference)));
end; $$;
revoke all on function public.verify_payment_and_credit(uuid,text) from public;
grant execute on function public.verify_payment_and_credit(uuid,text) to authenticated;

-- Explicit profile owner controls and safer support/report lifecycle.
create table if not exists public.account_deletion_requests(
 id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id) on delete cascade,
 reason text, status text not null default 'pending' check(status in ('pending','processing','completed','rejected')),
 requested_at timestamptz not null default now(), processed_at timestamptz, processed_by uuid references public.users(id)
);
alter table public.account_deletion_requests enable row level security;
create policy "deletion request owner read" on public.account_deletion_requests for select to authenticated using(user_id=auth.uid());
create policy "deletion request owner insert" on public.account_deletion_requests for insert to authenticated with check(user_id=auth.uid());
create policy "deletion request admin manage" on public.account_deletion_requests for all to authenticated using(public.has_role(array['super_admin','admin']::public.app_role[])) with check(public.has_role(array['super_admin','admin']::public.app_role[]));

create or replace function public.request_account_deletion(p_reason text default null) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 insert into public.account_deletion_requests(user_id,reason) values(auth.uid(),left(coalesce(p_reason,''),1000))
 on conflict(user_id) do update set reason=excluded.reason,status='pending',requested_at=now(),processed_at=null,processed_by=null
 returning id into v_id;
 insert into public.notifications(user_id,title,body) values(auth.uid(),'অ্যাকাউন্ট মুছে ফেলার অনুরোধ গ্রহণ করা হয়েছে','আপনার অনুরোধ পর্যালোচনা করে প্রয়োজনীয় ব্যবস্থা নেওয়া হবে।');
 return v_id;
end; $$;
revoke all on function public.request_account_deletion(text) from public;
grant execute on function public.request_account_deletion(text) to authenticated;

-- Profile reports can only be created for public profiles; owner notification is not exposed.
create or replace function public.report_profile(p_profile_id uuid,p_reason text) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(p_reason,'')))<8 then raise exception 'Please provide a clear report reason'; end if;
 if not exists(select 1 from public.profiles where id=p_profile_id and status='approved' and is_hidden=false) then raise exception 'Profile unavailable'; end if;
 insert into public.profile_reports(reporter_id,profile_id,reason) values(auth.uid(),p_profile_id,left(trim(p_reason),1000)) returning id into v_id;
 return v_id;
end; $$;
revoke all on function public.report_profile(uuid,text) from public;
grant execute on function public.report_profile(uuid,text) to authenticated;

-- Allow the owner to hide/unhide only their own approved profile via a narrow RPC.
create or replace function public.set_my_profile_visibility(p_hidden boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 update public.profiles set is_hidden=p_hidden,status=case when p_hidden then 'hidden'::public.profile_status else 'pending'::public.profile_status end
 where user_id=auth.uid();
 if not found then raise exception 'Profile not found'; end if;
end; $$;
revoke all on function public.set_my_profile_visibility(boolean) from public;
grant execute on function public.set_my_profile_visibility(boolean) to authenticated;

-- Notifications can be marked read, but their ownership cannot be changed.
create policy "favourites owner select" on public.profile_favourites for select to authenticated using(user_id=auth.uid());
create policy "profile unlock owner read" on public.profile_unlocks for select to authenticated using(user_id=auth.uid());
create policy "subscriptions owner read" on public.subscriptions for select to authenticated using(user_id=auth.uid());
create policy "ledger owner select only" on public.wallet_transactions for select to authenticated using(user_id=auth.uid() or public.has_role(array['super_admin','admin','finance_manager']::public.app_role[]));

-- Useful indexes for filtering and admin queues.
create index if not exists profiles_gender_status_idx on public.profiles(gender,status,is_hidden);
create index if not exists profiles_district_idx on public.profiles(lower(district));
create index if not exists support_tickets_status_idx on public.support_tickets(status,created_at desc);
create index if not exists notifications_user_unread_idx on public.notifications(user_id,created_at desc) where read_at is null;
create index if not exists subscriptions_user_active_idx on public.subscriptions(user_id,expires_at desc) where status='active';

-- Keep staff audit log append-only from normal client sessions.
revoke insert, update, delete on public.admin_audit_logs from authenticated;

create table if not exists public.profile_views(
 id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.profiles(id) on delete cascade,
 viewer_id uuid references public.users(id) on delete set null, viewed_at timestamptz not null default now()
);
alter table public.profile_views enable row level security;
create index if not exists profile_views_profile_time_idx on public.profile_views(profile_id,viewed_at desc);
create index if not exists profile_views_viewer_time_idx on public.profile_views(viewer_id,viewed_at desc);
create policy "profile views owner read" on public.profile_views for select to authenticated using(exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()));
revoke insert,update,delete on public.profile_views from anon,authenticated;
create or replace function public.record_profile_view(p_profile_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare v_viewer uuid:=auth.uid(); v_owner uuid;
begin
 select user_id into v_owner from public.profiles where id=p_profile_id and status='approved' and is_hidden=false;
 if v_owner is null or v_viewer=v_owner then return; end if;
 if v_viewer is not null and exists(select 1 from public.profile_views where profile_id=p_profile_id and viewer_id=v_viewer and viewed_at>now()-interval '24 hours') then return; end if;
 insert into public.profile_views(profile_id,viewer_id) values(p_profile_id,v_viewer);
end; $$;
revoke all on function public.record_profile_view(uuid) from public;
grant execute on function public.record_profile_view(uuid) to anon,authenticated;

create or replace function public.set_profile_verified(p_profile_id uuid,p_verified boolean) returns void
language plpgsql security definer set search_path=public as $$
declare v_actor uuid:=auth.uid();
begin
 if not public.has_role(array['super_admin','admin']::public.app_role[]) then raise exception 'Forbidden'; end if;
 update public.profiles set is_verified=p_verified where id=p_profile_id and status='approved';
 if not found then raise exception 'Approved profile not found'; end if;
 insert into public.admin_audit_logs(actor_id,action,target_type,target_id,details)
 values(v_actor,case when p_verified then 'profile_verified' else 'profile_verification_revoked' end,'profile',p_profile_id,jsonb_build_object('verified',p_verified));
end; $$;
revoke all on function public.set_profile_verified(uuid,boolean) from public;
grant execute on function public.set_profile_verified(uuid,boolean) to authenticated;

create or replace function public.update_support_ticket(p_ticket_id uuid,p_status text,p_reply text default null) returns void
language plpgsql security definer set search_path=public as $$
declare v_user uuid;
begin
 if not public.has_role(array['super_admin','admin','support_staff']::public.app_role[]) then raise exception 'Forbidden'; end if;
 if p_status not in ('open','in_progress','resolved','closed') then raise exception 'Invalid status'; end if;
 update public.support_tickets set status=p_status where id=p_ticket_id returning user_id into v_user;
 if v_user is null then raise exception 'Ticket not found'; end if;
 if p_reply is not null and length(trim(p_reply))>0 then
   insert into public.notifications(user_id,title,body) values(v_user,'সাপোর্ট টিকিটে উত্তর','আপনার টিকিটে সাপোর্ট টিম উত্তর দিয়েছে: '||left(trim(p_reply),1200));
 end if;
 insert into public.admin_audit_logs(actor_id,action,target_type,target_id,details)
 values(auth.uid(),'support_ticket_updated','support_ticket',p_ticket_id,jsonb_build_object('status',p_status));
end; $$;
revoke all on function public.update_support_ticket(uuid,text,text) from public;
grant execute on function public.update_support_ticket(uuid,text,text) to authenticated;

create or replace function public.assign_user_role(p_target_user uuid,p_role public.app_role,p_grant boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.has_role(array['super_admin']::public.app_role[]) then raise exception 'Forbidden'; end if;
 if p_grant then insert into public.user_roles(user_id,role) values(p_target_user,p_role) on conflict do nothing;
 else delete from public.user_roles where user_id=p_target_user and role=p_role; end if;
 insert into public.admin_audit_logs(actor_id,action,target_type,target_id,details)
 values(auth.uid(),case when p_grant then 'role_granted' else 'role_revoked' end,'user',p_target_user,jsonb_build_object('role',p_role));
end; $$;
revoke all on function public.assign_user_role(uuid,public.app_role,boolean) from public;
grant execute on function public.assign_user_role(uuid,public.app_role,boolean) to authenticated;

create policy "settings admin manage" on public.website_settings for all to authenticated
using(public.has_role(array['super_admin','admin']::public.app_role[]))
with check(public.has_role(array['super_admin','admin']::public.app_role[]));

-- Notifications are immutable except for their read marker.
revoke update on public.notifications from authenticated;
grant update(read_at) on public.notifications to authenticated;
-- Anonymous page hits are not recorded; authenticated viewers are deduplicated for 24 hours.
revoke execute on function public.record_profile_view(uuid) from anon;
