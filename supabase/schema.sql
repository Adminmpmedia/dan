-- D.A.V Inter College School Management System Schema & RLS
-- Complete Postgres Schema, Constraints, Indexes, Triggers, Helper Functions, and RLS Policies

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'teacher')),
  full_name text not null,
  username text not null,
  mobile_number text not null,
  email text,
  avatar_url text,
  status text not null default 'pending' check (status in ('pending', 'active', 'inactive', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_uidx on public.profiles (lower(username));
create unique index if not exists profiles_mobile_uidx on public.profiles (mobile_number);
create index if not exists profiles_role_status_idx on public.profiles (role, status);

-- 2. admins
create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  designation text not null default 'Super Admin',
  department text not null default 'Administration',
  is_super_admin boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. teachers
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  employee_code text unique,
  qualification text,
  subjects_list text[] not null default '{}',
  is_active boolean not null default false,
  can_edit_attendance boolean not null default false,
  joining_date date default current_date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists teachers_is_active_idx on public.teachers (is_active);
create index if not exists teachers_created_by_idx on public.teachers (created_by);

-- 4. teacher_signup_requests
create table if not exists public.teacher_signup_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  full_name text not null,
  mobile_number text not null,
  username text not null,
  email text,
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  rejection_reason text,
  reviewed_by uuid references public.admins(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists teacher_signup_requests_status_idx on public.teacher_signup_requests (status, created_at desc);
create index if not exists tsr_reviewed_by_idx on public.teacher_signup_requests (reviewed_by);

-- 5. academic_sessions
create table if not exists public.academic_sessions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint academic_sessions_dates_chk check (end_date >= start_date)
);

create unique index if not exists academic_sessions_one_current_uidx on public.academic_sessions (is_current) where (is_current = true);

-- 6. classes
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  numeric_order integer not null default 1,
  academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint classes_name_session_unique unique (name, academic_session_id)
);

create index if not exists classes_session_order_idx on public.classes (academic_session_id, numeric_order);

-- 7. sections
create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  class_teacher_id uuid references public.teachers(id) on delete set null,
  capacity integer not null default 60,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sections_class_name_unique unique (class_id, name)
);

create index if not exists sections_class_teacher_idx on public.sections (class_teacher_id);

-- 8. subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  class_id uuid references public.classes(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subjects_class_idx on public.subjects (class_id);

-- 9. teacher_class_assignments
create table if not exists public.teacher_class_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
  is_class_teacher boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists teacher_class_assignments_uidx
  on public.teacher_class_assignments (teacher_id, class_id, section_id, coalesce(subject_id, '00000000-0000-0000-0000-000000000000'::uuid), academic_session_id);
create index if not exists teacher_class_assignments_teacher_sec_idx
  on public.teacher_class_assignments (teacher_id, class_id, section_id);
create index if not exists tca_session_id_idx on public.teacher_class_assignments (academic_session_id);
create index if not exists tca_class_id_idx on public.teacher_class_assignments (class_id);
create index if not exists tca_section_id_idx on public.teacher_class_assignments (section_id);
create index if not exists tca_subject_id_idx on public.teacher_class_assignments (subject_id);

-- 10. students
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  father_name text not null,
  mother_name text not null,
  mobile_number text not null,
  roll_number text not null,
  admission_number text not null unique,
  class_id uuid not null references public.classes(id) on delete restrict,
  section_id uuid not null references public.sections(id) on delete restrict,
  academic_session_id uuid not null references public.academic_sessions(id) on delete restrict,
  date_of_birth date,
  address text,
  photo_url text,
  status text not null default 'active' check (status in ('active', 'promoted', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint students_roll_class_section_session_unique unique (class_id, section_id, roll_number, academic_session_id)
);

create index if not exists students_class_section_idx on public.students (class_id, section_id, status);
create index if not exists students_name_idx on public.students (full_name);
create index if not exists students_session_idx on public.students (academic_session_id);
create index if not exists students_section_id_idx on public.students (section_id);

-- 11. attendance
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
  attendance_date date not null,
  status text not null check (status in ('PRESENT', 'ABSENT')),
  marked_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_student_date_session_unique unique (student_id, attendance_date, academic_session_id)
);

create index if not exists attendance_class_section_date_idx on public.attendance (class_id, section_id, attendance_date);
create index if not exists attendance_date_session_idx on public.attendance (attendance_date, academic_session_id);
create index if not exists attendance_marked_by_idx on public.attendance (marked_by);
create index if not exists attendance_academic_session_id_idx on public.attendance (academic_session_id);
create index if not exists attendance_section_id_idx on public.attendance (section_id);
create index if not exists attendance_updated_by_idx on public.attendance (updated_by);

-- 12. teacher_attendance
create table if not exists public.teacher_attendance (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  academic_session_id uuid not null references public.academic_sessions(id) on delete cascade,
  attendance_date date not null,
  status text not null check (status in ('PRESENT', 'ABSENT', 'LEAVE')),
  check_in_time time,
  marked_by uuid references public.profiles(id) on delete set null,
  remarks text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint teacher_attendance_unique unique (teacher_id, attendance_date, academic_session_id)
);

create index if not exists teacher_attendance_date_idx on public.teacher_attendance (attendance_date, academic_session_id);
create index if not exists teacher_attendance_session_id_idx on public.teacher_attendance (academic_session_id);
create index if not exists teacher_attendance_marked_by_idx on public.teacher_attendance (marked_by);

-- 13. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_profile_id uuid references public.profiles(id) on delete cascade,
  recipient_role text not null default 'admin' check (recipient_role in ('admin', 'teacher', 'all')),
  title text not null,
  message text not null,
  type text not null default 'system' check (type in ('approval', 'attendance', 'system', 'alert')),
  is_read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notifications_recipient_idx on public.notifications (recipient_role, recipient_profile_id, is_read, created_at desc);
create index if not exists notifications_recipient_profile_id_idx on public.notifications (recipient_profile_id);

-- 14. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_actor_idx on public.audit_logs (actor_profile_id);

-- 15. school_settings
create table if not exists public.school_settings (
  id uuid primary key default gen_random_uuid(),
  school_name text not null default 'D.A.V Inter College',
  tagline text not null default 'Excellence in Education & Character Building',
  address text not null default 'Muzaffarnagar, Uttar Pradesh',
  phone text default '+91 98765 43210',
  email text default 'info@davintercollege.edu.in',
  principal_name text default 'Dr. R. K. Sharma',
  logo_url text default '/images/dav-logo.png',
  allow_teacher_attendance_edit boolean not null default false,
  attendance_cutoff_time time default '11:30:00',
  allow_teacher_self_signup boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper security functions and RLS policies (see applied migrations in Supabase)
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.teachers enable row level security;
alter table public.teacher_signup_requests enable row level security;
alter table public.academic_sessions enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.subjects enable row level security;
alter table public.teacher_class_assignments enable row level security;
alter table public.students enable row level security;
alter table public.attendance enable row level security;
alter table public.teacher_attendance enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.school_settings enable row level security;
