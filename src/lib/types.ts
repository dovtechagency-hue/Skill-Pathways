export type SubmissionStatus = "in_progress" | "submitted";

export interface Submission {
  id: string;
  user_id: string;
  status: SubmissionStatus;
  current_part: number;
  last_saved_at: string;
  submitted_at: string | null;
}

export interface Goal {
  id: string;
  submission_id: string;
  position: number;
  title: string;
  why: string;
  success: string;
  become: string;
  steps: string[];
}

export interface Project {
  id: string;
  submission_id: string;
  position: number;
  name: string;
  what: string;
  need: string;
  challenge: string;
  steps: string[];
}

export type Answers = Record<string, unknown>;

export interface SubmissionData {
  answers: Answers;
  goals: Goal[];
  projects: Project[];
}

export type ItemKind = "goals" | "projects";
