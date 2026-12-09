-- Completion migration: owner access to private biodata, admin review RPC, secure payment crediting, subscription activation.
create extension if not exists pgcrypto;

-- Owner-only access to sensitive biodata tables. Public queries must use profiles_public only.
create policy "education owner read write" on public.profile_education for all to authenticated using (exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()) or public.has_role(array['super_admin','admin','moderator']::public.app_role[])) with check (exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()) or public.has_role(array['super_admin','admin','moderator']::public.app_role[]));
create policy "religious owner read write" on public.profile_religious_info for all to authenticated using (exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()) or public.has_role(array['super_admin','admin','moderator']::public.app_role[])) with check (exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()) or public.has_role(array['super_admin','admin','moderator']::public.app_role[]));
create policy "family owner read write" on public.profile_family for all to authenticated using (exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()) or public.has_role(array['super_admin','admin','moderator']::public.app_role[])) with check (exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()) or public.has_role(array['super_admin','admin','moderator']::public.app_role[]));
create policy "preferences owner read write" on public.profile_preferences for all to authenticated using (exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()) or public.has_role(array['super_admin','admin','moderator']::public.app_role[])) with check (exists(select 1 from public.profiles p where p.id=profile_id and p.user_id=auth.uid()) or public.has_role(array['super_admin','admin','moderator']::public.app_role[]));
create policy "notifications owner read" on public.notifications for select to authenticated using(user_id=auth.uid());
create policy "notifications owner update" on public.notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "support insert own" on public.support_tickets for insert to authenticated with check(user_id=auth.uid());
create policy "support staff read update" on public.support_tickets for select to authenticated using(public.has_role(array['super_admin','admin','support_staff']::public.app_role[]));
create policy "support staff update" on public.support_tickets for update to authenticated using(public.has_role(array['super_admin','admin','support_staff']::public.app_role[])) with check(public.has_role(array['super_admin','admin','support_staff']::public.app_role[]));
create policy "roles own read" on public.user_roles for select to authenticated using(user_id=auth.uid() or public.has_role(array['super_admin']::public.app_role[]));
create policy "plans admin manage" on public.subscription_plans for all to authenticated using(public.has_role(array['super_admin','admin']::public.app_role[])) with check(public.has_role(array['super_admin','admin']::public.app_role[]));
create policy "packages admin manage" on public.recharge_packages for all to authenticated using(public.has_role(array['super_admin','admin','finance_manager']::public.app_role[])) with check(public.has_role(array['super_admin','admin','finance_manager']::public.app_role[]));
create policy "audit admin read" on public.admin_audit_logs for select to authenticated using(public.has_role(array['super_admin','admin']::public.app_role[]));
create policy "report owner insert" on public.profile_reports for insert to authenticated with check(reporter_id=auth.uid());
create policy "report staff manage" on public.profile_reports for all to authenticated using(public.has_role(array['super_admin','admin','moderator']::public.app_role[])) with check(public.has_role(array['super_admin','admin','moderator']::public.app_role[]));

-- Keep the public view restricted to non-sensitive fields. Private biodata is only available to its owner and authorized staff.
create or replace function public.review_profile(p_profile_id uuid,p_decision text) returns void language plpgsql security definer set search_path=public as $$
declare v_actor uuid:=auth.uid(); v_user uuid;
begin
 if not public.has_role(array['super_admin','admin','moderator']::public.app_role[]) then raise exception 'Forbidden'; end if;
 if p_decision not in ('approve','reject') then raise exception 'Invalid decision'; end if;
 update profiles set status=case when p_decision='approve' then 'approved'::profile_status else 'rejected'::profile_status end,is_hidden=(p_decision<>'approve'),updated_at=now() where id=p_profile_id returning user_id into v_user;
 if v_user is null then raise exception 'Profile not found'; end if;
 insert into notifications(user_id,title,body) values(v_user,case when p_decision='approve' then 'বায়োডাটা অনুমোদিত' else 'বায়োডাটা সংশোধন প্রয়োজন' end,case when p_decision='approve' then 'আপনার বায়োডাটা অনুমোদিত হয়েছে।' else 'আপনার বায়োডাটা অনুমোদিত হয়নি। ড্যাশবোর্ডে গিয়ে সংশোধন করুন।' end);
 insert into admin_audit_logs(actor_id,action,target_type,target_id,details) values(v_actor,'profile_'||p_decision,'profile',p_profile_id,jsonb_build_object('decision',p_decision));
end; $$;
revoke all on function public.review_profile(uuid,text) from public;grant execute on function public.review_profile(uuid,text) to authenticated;

-- Finance staff must independently verify payment before this function can credit the wallet.
create or replace function public.verify_payment_and_credit(p_payment_id uuid,p_provider_reference text) returns void language plpgsql security definer set search_path=public as $$
declare v_actor uuid:=auth.uid(); v_payment payments%rowtype;
begin
 if not public.has_role(array['super_admin','admin','finance_manager']::public.app_role[]) then raise exception 'Forbidden'; end if;
 select * into v_payment from payments where id=p_payment_id for update;
 if not found then raise exception 'Payment not found'; end if;
 if v_payment.status='verified' then return; end if;
 if v_payment.status<>'pending' then raise exception 'Payment is not pending'; end if;
 update payments set status='verified',provider_reference=p_provider_reference,verified_by=v_actor,verified_at=now() where id=p_payment_id;
 update wallets set balance=balance+v_payment.credits,updated_at=now() where user_id=v_payment.user_id;
 insert into wallet_transactions(user_id,amount,kind,reference_type,reference_id,description) values(v_payment.user_id,v_payment.credits,'credit','payment',p_payment_id,'Verified recharge');
 insert into notifications(user_id,title,body) values(v_payment.user_id,'ওয়ালেট রিচার্জ সফল','যাচাইকৃত পেমেন্টের ক্রেডিট আপনার ওয়ালেটে যোগ হয়েছে।');
 insert into admin_audit_logs(actor_id,action,target_type,target_id,details) values(v_actor,'payment_verified','payment',p_payment_id,jsonb_build_object('provider_reference',p_provider_reference));
end; $$;
revoke all on function public.verify_payment_and_credit(uuid,text) from public;grant execute on function public.verify_payment_and_credit(uuid,text) to authenticated;

create or replace function public.activate_subscription(p_user_id uuid,p_plan_id uuid) returns uuid language plpgsql security definer set search_path=public as $$
declare v_actor uuid:=auth.uid(); v_plan subscription_plans%rowtype; v_id uuid;
begin
 if not public.has_role(array['super_admin','admin','finance_manager']::public.app_role[]) then raise exception 'Forbidden'; end if;
 select * into v_plan from subscription_plans where id=p_plan_id and is_active=true;
 if not found then raise exception 'Plan unavailable'; end if;
 insert into subscriptions(user_id,plan_id,starts_at,expires_at,status) values(p_user_id,p_plan_id,now(),now()+make_interval(days=>v_plan.duration_days),'active') returning id into v_id;
 insert into notifications(user_id,title,body) values(p_user_id,'মেম্বারশিপ সক্রিয়','আপনার '||v_plan.name||' মেম্বারশিপ সক্রিয় হয়েছে।');
 insert into admin_audit_logs(actor_id,action,target_type,target_id,details) values(v_actor,'subscription_activated','subscription',v_id,jsonb_build_object('plan_id',p_plan_id));
 return v_id;
end; $$;
revoke all on function public.activate_subscription(uuid,uuid) from public;grant execute on function public.activate_subscription(uuid,uuid) to authenticated;

-- Webhook event IDs are unique so a provider retry cannot credit twice.
create table if not exists public.payment_webhook_events(id uuid primary key default gen_random_uuid(),provider text not null,event_id text not null,payload_hash text not null,processed_at timestamptz,created_at timestamptz not null default now(),unique(provider,event_id));
alter table public.payment_webhook_events enable row level security;

insert into public.recharge_packages(name,amount,credits,sort_order) values
('Starter',50,50,1),('Silver',100,100,2),('Gold',200,200,3),('Premium',500,500,4),('Platinum',1000,1000,5)
on conflict do nothing;
insert into public.subscription_plans(name,price,duration_days,features,unlock_limit) values
('FREE',0,36500,'["সাধারণ প্রোফাইল দেখা","সীমিত সার্চ"]',0),
('SILVER',199,30,'["উন্নত সার্চ","সীমিত আনলক"]',5),
('GOLD',399,30,'["Advanced Filters","Favourite Management"]',15),
('PREMIUM',799,30,'["Advanced Matching","Priority Support"]',40),
('VIP',1499,30,'["Priority Assistance","Dedicated Support"]',100)
on conflict(name) do nothing;
insert into public.website_settings(key,value) values('unlock_pricing','{"details":10,"biodata":15,"pdf":10}'::jsonb),('public_contact','{}'::jsonb),('homepage_content','{}'::jsonb) on conflict(key) do nothing;

-- Private profile image/document bucket. No public listing or anonymous reads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('profile-private','profile-private',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']) on conflict(id) do nothing;
create policy "profile private owner upload" on storage.objects for insert to authenticated with check(bucket_id='profile-private' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "profile private owner read" on storage.objects for select to authenticated using(bucket_id='profile-private' and ((storage.foldername(name))[1]=auth.uid()::text or public.has_role(array['super_admin','admin','moderator']::public.app_role[])));
create policy "profile private owner update" on storage.objects for update to authenticated using(bucket_id='profile-private' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='profile-private' and (storage.foldername(name))[1]=auth.uid()::text);
