begin;
create table public.nutrient_definitions(key text primary key,label text not null,unit text not null,created_at timestamptz default now(),updated_at timestamptz default now());
create table public.nutrient_reference_values(
 nutrient text references public.nutrient_definitions(key), sex text check(sex in ('Male','Female')),
 age_min int check(age_min>=18),age_max int check(age_max>=age_min),
 kind text not null check(kind in ('RDA','AI')),amount numeric not null check(amount>0),
 upper_limit numeric check(upper_limit>=amount),source text not null,edition text not null,
 created_at timestamptz default now(),updated_at timestamptz default now(),primary key(nutrient,sex,age_min));
create function public.touch_row() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
do $$
declare t text;
begin
 foreach t in array array['nutrient_definitions','nutrient_reference_values'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy readable on public.%I for select to authenticated using(true)',t);
 execute format('create trigger stamp before update on public.%I for each row execute function public.touch_row()',t);
 end loop;
 -- Each document is an atomic aggregate with independent snapshots.
 foreach t in array array['profiles','foods','food_favourites','recipes','diary_entries','diary_days','hydration_logs','sleep_logs','workout_sessions','body_measurements'] loop
 execute format('create table public.%I(
 id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id) on delete cascade,
 data jsonb not null check(jsonb_typeof(data)=''object'' and octet_length(data::text)<=500000),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now())',t);
 if t <> 'foods' then execute format('alter table public.%I alter column user_id set not null',t); end if;
 execute format('create index on public.%I(user_id,created_at desc,id)',t);
 if t not in ('profiles','foods','food_favourites','recipes') then
 execute format('alter table public.%I add constraint valid_day check(data->>''date'' is not null and (data->>''date'')::date is not null)',t);
 execute format('create index on public.%I(user_id,(data->>''date''))',t);
 end if;
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant select,delete,insert(user_id,data),update(data) on public.%I to authenticated',t);
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy own on public.%I for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id)',t);
 execute format('create trigger stamp before update on public.%I for each row execute function public.touch_row()',t);
 end loop;
end $$;
create policy catalogue on public.foods for select to authenticated using(user_id is null);
create unique index catalogue_id on public.foods((data->>'id')) where user_id is null;
create unique index one_profile on public.profiles(user_id);
create unique index one_day on public.diary_days(user_id,(data->>'date'));
create unique index favourite on public.food_favourites(user_id,(data->>'id'));
alter table public.diary_entries add check(data ?& array['meal','food','grams'] and (data->>'grams')::numeric>0);
alter table public.hydration_logs add check(data ? 'ml' and (data->>'ml')::numeric>0);
alter table public.recipes add check(jsonb_array_length(data->'ingredients')>0 and (data->>'yield')::numeric>0);
alter table public.profiles add check(data ? 'age' and (data->>'age')::int between 18 and 110);
create function public.delete_my_account() returns void language sql security definer set search_path='' as $$
 delete from auth.users where id=auth.uid();
$$;
revoke all on function public.delete_my_account() from public,anon;
grant execute on function public.delete_my_account() to authenticated;
commit;
