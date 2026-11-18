export type Language = 'ja' | 'vi';
export interface Student {
  id: string;
  name: string;
  major: string;
  year: string;
  skills: string;
  goal: string;
  about: string;
}
export interface Project {
  id: string;
  studentId: string;
  title: string;
  description: string;
  role: string;
  tech: string;
  github: string;
  demo: string;
  video: string;
}
export interface Company { id: string; name: string }
export interface Job {
  id: string;
  companyId: string;
  title: string;
  description: string;
  skills: string;
  criteria: string;
  mode: 'online' | 'offline' | 'hybrid';
  showDate: string;
  showLocation: string;
}
export interface Invitation {
  id: string;
  companyId: string;
  studentId: string;
  jobId: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  updatedAt: string;
}
export interface Task {
  id: string;
  companyId: string;
  studentId: string;
  jobId: string;
  title: string;
  description: string;
  resource: string;
  submission: string;
  status: 'waiting' | 'submitted';
  feedback: string;
  createdAt: string;
  submittedAt?: string;
}
export interface Database {
  students: Student[];
  projects: Project[];
  companies: Company[];
  jobs: Job[];
  invitations: Invitation[];
  tasks: Task[];
  // Retain old evaluations and unknown fields without exposing company actions.
  evaluations: unknown[];
  [key: string]: unknown;
}
