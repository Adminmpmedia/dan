# D.A.V Inter College — School Management System

A full-stack, mobile-responsive School Management Website for **D.A.V Inter College**, built with **Next.js (App Router, TypeScript, Tailwind CSS)** and **Supabase (Postgres, Auth, Row Level Security)**.

## Key Features

### 1. Role-Based Access & Separate Portals
- **Landing Gateway (`/`)**: Direct entry points for Admin Panel and Teacher Portal.
- **One-Time Admin Setup (`/admin/setup`)**: Secure initial Super Admin bootstrap; automatically locks once an administrator exists. Public Admin signup is permanently disabled.
- **Admin Login (`/admin/login`)** & **Teacher Login (`/teacher/login`)**: Strict portal separation enforced server-side and in Postgres RLS.
- **Teacher Self-Signup (`/teacher/signup`)**: Creates `PENDING` registration requests; pending teachers cannot access the dashboard until approved by Admin.

### 2. Admin Panel (`/admin/*`)
- **Dashboard (`/admin`)**: Live student, teacher, class, present/absent stats, 7-day trend chart, 6-month analytics, live teacher attendance, absent students list, and audit activity feed.
- **Teacher Management (`/admin/teachers`)**: Add teachers with generated/custom temporary passwords, assign subjects & classes/sections, activate/deactivate accounts, toggle attendance edit permission, reset passwords, view profiles/attendance, and delete accounts securely.
- **Teacher Approvals (`/admin/approvals`)**: Review pending teacher signup requests and approve or reject with reason.
- **Student Management (`/admin/students`)**: Full CRUD, search by name/roll/admission number, filter by class & section, bulk CSV/Excel import with template download, and individual student profiles + attendance history.
- **Classes & Sections (`/admin/classes`)**: Create classes, sections, subjects, assign class teachers, view class-wise rosters, and promote students across academic sessions.
- **Attendance Center (`/admin/attendance`)**: View/correct student attendance and mark/view daily teacher attendance.
- **Reports & Analytics (`/admin/reports`)**: Daily, weekly, and monthly attendance reports (student-wise, class-wise, teacher-wise) with **PDF** and **Excel (`.xlsx`)** export.
- **Settings (`/admin/settings`)**: Admin credentials management, school details, academic sessions, and teacher permissions.

### 3. Teacher Panel (`/teacher/*`)
- **Dashboard (`/teacher`)**: Assigned class cards, student totals, today's stats, and recent attendance history.
- **Mark Attendance (`/teacher/attendance`)**: Fast attendance marking with **Mark All Present**, **Mark All Absent (with confirmation)**, duplicate submission protection (`UNIQUE (student_id, attendance_date, academic_session_id)`), and Admin-controlled edit locking.
- **My Students (`/teacher/students`)**: Strictly read-only roster of assigned students.
- **Attendance History (`/teacher/history`)** & **Account Settings (`/teacher/settings`)**: Update username, mobile number, profile, or password with current password verification.

## Environment Setup

1. Copy `.env.example` to `.env.local` and fill in your Supabase credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
   SUPABASE_SECRET_KEY=sb_secret_your_server_only_key_here
   ```
   > **Security Notice:** Never prefix `SUPABASE_SECRET_KEY` with `NEXT_PUBLIC_` and never commit `.env.local`.

2. Apply the SQL schema in `supabase/schema.sql` to your Supabase Postgres database.

3. Install dependencies and run:
   ```bash
   npm install
   npm run dev
   ```
4. Visit `http://localhost:3000/admin/setup` once to initialize your Super Admin account.
