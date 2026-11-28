export type Role = "system" | "admin" | "teacher" | "student" | "parent";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  role_label: string;
  phone: string | null;
  bio: string | null;
  avatar_url: string | null;
  is_active: boolean;
  email_verified?: boolean;
  permissions: string[];
  created_at: string | null;
  subjects_count?: number;
}

export interface Subject {
  id: number;
  name: string;
  code: string;
  description: string | null;
  color: string;
  icon: string;
  is_active: boolean;
  sort_order?: number;
  teachers_count?: number | null;
  students_count?: number | null;
  assignments_count?: number | null;
  exams_count?: number | null;
}

export interface SubjectDetail extends Subject {
  teachers: { id: number; name: string; email: string }[];
  students: { id: number; name: string; email: string }[];
}

export interface Assignment {
  id: number;
  subject_id?: number;
  subject: string | null;
  icon: string | null;
  color: string | null;
  title: string;
  description: string | null;
  due_at: string | null;
  max_score: number;
  is_published?: boolean;
  attachment_url: string | null;
  submissions_count?: number;
  graded_count?: number;
  created_at?: string | null;
  submission?: StudentSubmission | null;
}

export interface StudentSubmission {
  id: number;
  content: string | null;
  file_url: string | null;
  submitted_at: string | null;
  score: number | null;
  feedback: string | null;
  is_late: boolean;
  is_graded: boolean;
}

export interface SubmissionRow {
  student_id: number;
  student: string;
  email: string;
  submission_id: number | null;
  submitted_at: string | null;
  content: string | null;
  file_url: string | null;
  score: number | null;
  feedback: string | null;
  is_late: boolean;
  status: "missing" | "pending" | "graded";
}

export type QuestionType = "mcq" | "true_false" | "short" | "essay";

export interface Question {
  id: number;
  exam_id?: number;
  type: QuestionType;
  question: string;
  options: string[];
  correct_answer?: string;
  marks: number;
  sort_order?: number;
  saved_answer?: string | null;
}

export interface Exam {
  id: number;
  subject_id?: number;
  subject: string | null;
  icon: string | null;
  color: string | null;
  title: string;
  description: string | null;
  starts_at: string | null;
  ends_at: string | null;
  duration_minutes: number;
  pass_mark: number;
  shuffle_questions?: boolean;
  shuffle_options?: boolean;
  questions_per_attempt?: number | null;
  show_answers?: boolean;
  is_published?: boolean;
  questions_count?: number;
  attempts_count?: number;
  total_marks?: number;
  questions?: Question[];
  is_open?: boolean;
  attempt?: {
    id: number;
    status: string;
    score: number | null;
    total_marks: number;
    started_at: string | null;
    submitted_at: string | null;
  } | null;
}

export interface LiveSession {
  id: number;
  subject: string | null;
  icon: string | null;
  color?: string | null;
  teacher?: string | null;
  title: string;
  description: string | null;
  starts_at: string | null;
  duration_minutes: number;
  platform?: string;
  meeting_url: string;
  recording_url?: string | null;
  status: string;
}

export interface AdminDashboard {
  counters: Record<string, number>;
  recent_users: User[];
  subjects: { id: number; name: string; icon: string; color: string; students_count: number; teachers_count: number; assignments_count: number; exams_count: number }[];
}

export interface TeacherDashboard {
  counters: Record<string, number>;
  subjects: { id: number; name: string; icon: string; color: string; students_count: number }[];
  upcoming_sessions: LiveSession[];
  pending_submissions: { id: number; student: string; assignment: string; subject: string; submitted_at: string | null }[];
}

export interface StudentDashboard {
  counters: Record<string, number>;
  subjects: { id: number; name: string; icon: string; color: string }[];
  upcoming_exams: { id: number; title: string; subject: string; icon: string; starts_at: string | null; ends_at: string | null; duration_minutes: number }[];
  pending_assignments: { id: number; title: string; subject: string; icon: string; due_at: string | null }[];
  recent_grades: { id: number; assignment: string; subject: string; icon: string; score: number; max_score: number; graded_at: string | null }[];
  upcoming_sessions: { id: number; title: string; subject: string; icon: string; starts_at: string | null; meeting_url: string }[];
}

export interface AttemptPayload {
  attempt_id: number;
  status: string;
  exam: { id: number; title: string; description: string | null; duration_minutes: number; total_marks: number };
  started_at: string | null;
  deadline: string | null;
  remaining_seconds: number | null;
  questions: Question[];
}

export interface ExamResult {
  attempt_id: number;
  exam_id: number;
  title: string;
  subject: string | null;
  score: number;
  total_marks: number;
  percent: number;
  pass_mark: number;
  passed: boolean | null;
  pending_grading?: boolean;
  submitted_at: string | null;
  show_answers: boolean;
  details:
    | {
        question_id: number;
        question: string;
        type: QuestionType;
        answer: string | null;
        correct_answer: string | null;
        is_correct: boolean | null;
        feedback?: string | null;
        pending?: boolean;
        marks_awarded: number;
        marks: number;
      }[]
    | null;
}

export interface GradeBookRow {
  subject_id: number;
  subject: string;
  icon: string;
  color: string;
  homework: { graded: number; total: number; earned: number; possible: number; percent: number | null };
  exams: { taken: number; average_percent: number | null };
  overall_percent: number | null;
  items: { type: string; title: string; score: number | null; max_score: number; graded_at: string | null; feedback: string | null }[];
}

export interface ExamResultsPayload {
  exam: Exam;
  total_marks: number;
  rows: { student_id: number; student: string; email: string; attempt_id: number | null; status: string; score: number | null; total_marks: number; submitted_at: string | null }[];
  summary: { submitted: number; average: number | null; highest: number | null; lowest: number | null; pass_rate: number | null };
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  subject: string | null;
  author: string | null;
  created_at: string | null;
}
