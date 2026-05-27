create extension if not exists "pgcrypto";

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  owner text default '',
  location text default '',
  work_type text default '',
  status text default 'กำลังดำเนินการ',
  start_date text default '',
  end_date text default '',
  engineer text default '',
  foreman text default '',
  risk text default '',
  today_note text default '',
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_steps (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  step_order integer not null,
  name text not null,
  percent integer not null default 0 check (percent >= 0 and percent <= 100),
  updated_label text default '-',
  created_at timestamptz not null default now()
);

create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  report_date text not null,
  reporter_name text default '',
  work text not null,
  quantity text default '',
  manpower integer default 0,
  machines text default '',
  fuel_liters numeric default 0,
  issue text default '',
  photo_count integer default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.absences (
  id uuid primary key default gen_random_uuid(),
  daily_report_id uuid not null references public.daily_reports(id) on delete cascade,
  person_name text not null,
  reason text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_logs (
  id uuid primary key default gen_random_uuid(),
  daily_report_id uuid references public.daily_reports(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  machine text not null,
  problem text default '',
  status text default '',
  site text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  daily_report_id uuid references public.daily_reports(id) on delete cascade,
  category text not null default 'เอกสารแนบ',
  file_name text not null,
  file_path text not null,
  file_url text default '',
  mime_type text default '',
  file_size bigint default 0,
  created_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists projects_touch_updated_at on public.projects;
create trigger projects_touch_updated_at
before update on public.projects
for each row execute procedure public.touch_updated_at();

alter table public.projects enable row level security;
alter table public.project_steps enable row level security;
alter table public.daily_reports enable row level security;
alter table public.absences enable row level security;
alter table public.maintenance_logs enable row level security;
alter table public.attachments enable row level security;

create policy "public read projects" on public.projects for select using (true);
create policy "public write projects" on public.projects for insert with check (true);
create policy "public update projects" on public.projects for update using (true);

create policy "public read steps" on public.project_steps for select using (true);
create policy "public write steps" on public.project_steps for insert with check (true);
create policy "public update steps" on public.project_steps for update using (true);

create policy "public read daily" on public.daily_reports for select using (true);
create policy "public write daily" on public.daily_reports for insert with check (true);

create policy "public read absences" on public.absences for select using (true);
create policy "public write absences" on public.absences for insert with check (true);

create policy "public read maintenance" on public.maintenance_logs for select using (true);
create policy "public write maintenance" on public.maintenance_logs for insert with check (true);

create policy "public read attachments" on public.attachments for select using (true);
create policy "public write attachments" on public.attachments for insert with check (true);

insert into storage.buckets (id, name, public)
values ('road-attachments', 'road-attachments', true)
on conflict (id) do nothing;

create policy "public read road attachments"
on storage.objects for select
using (bucket_id = 'road-attachments');

create policy "public upload road attachments"
on storage.objects for insert
with check (bucket_id = 'road-attachments');
