export type UserRole = "admin" | "teacher";
export type ProfileStatus = "pending" | "active" | "inactive" | "rejected";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type AttendanceStatus = "PRESENT" | "ABSENT";
export type TeacherAttendanceStatus = "PRESENT" | "ABSENT" | "LEAVE";

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  username: string;
  mobile_number: string;
  email: string | null;
  avatar_url: string | null;
  status: ProfileStatus;
  created_at: string;
  updated_at: string;
}

export interface AdminRecord {
  id: string;
  profile_id: string;
  designation: string;
  department: string;
  is_super_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface TeacherRecord {
  id: string;
  profile_id: string;
  employee_code: string | null;
  qualification: string | null;
  subjects_list: string[];
  is_active: boolean;
  can_edit_attendance: boolean;
  joining_date: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

export interface TeacherSignupRequest {
  id: string;
  profile_id: string;
  full_name: string;
  mobile_number: string;
  username: string;
  email: string | null;
  status: RequestStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AcademicSession {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

export interface SchoolClass {
  id: string;
  name: string;
  numeric_order: number;
  academic_session_id: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Section {
  id: string;
  class_id: string;
  name: string;
  class_teacher_id: string | null;
  capacity: number;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string | null;
  class_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Student {
  id: string;
  full_name: string;
  father_name: string;
  mother_name: string;
  mobile_number: string;
  roll_number: string;
  admission_number: string;
  class_id: string;
  section_id: string;
  academic_session_id: string;
  date_of_birth: string | null;
  address: string | null;
  photo_url: string | null;
  status: "active" | "promoted" | "inactive";
  created_at: string;
  updated_at: string;
}

export interface SchoolSettings {
  id: string;
  school_name: string;
  tagline: string;
  address: string;
  phone: string | null;
  email: string | null;
  principal_name: string | null;
  logo_url: string | null;
  allow_teacher_attendance_edit: boolean;
  attendance_cutoff_time: string | null;
  allow_teacher_self_signup: boolean;
}
