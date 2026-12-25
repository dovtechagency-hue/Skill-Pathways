// All participant-facing questions and copy live here, so wording can change
// without touching components. Written in TVO's voice.
export const QUESTIONNAIRE_VERSION = "v1";

export interface Question {
  key: string;
  label: string;
  hint?: string;
  rows?: number;
  oneLine?: boolean;
}

export interface Part {
  title: string;
  subtitle: string;
  intro: string;
  kind: "questions" | "goals" | "projects";
  questions?: Question[];
  /** Shows the value chips before the questions. */
  values?: boolean;
}

export const VALUES = [
  "Integrity", "Growth", "Faith", "Family", "Discipline", "Courage",
  "Curiosity", "Service", "Freedom", "Excellence", "Peace", "Creativity",
];
export const MAX_VALUES = 3;

export const PARTS: Part[] = [
  {
    title: "Looking back", subtitle: "Your 2026", kind: "questions",
    intro: "Before we plan ahead, I want you to look at this year honestly. A few sentences is enough.",
    questions: [
      { key: "proud", label: "What are you proud of this year?" },
      { key: "hard", label: "What was hardest, and what did it teach you?" },
      { key: "leave", label: "What are you leaving behind?" },
    ],
  },
  {
    title: "Looking inward", subtitle: "Who you are right now", kind: "questions", values: true,
    intro: "This part is about you, not your results. Take your time.",
    questions: [{ key: "pattern", label: "What pattern or belief holds you back?" }],
  },
  {
    title: "Looking ahead", subtitle: "Your 2027", kind: "questions",
    intro: "Picture the year you want, then the person you want to be in it.",
    questions: [
      { key: "year", label: "Describe the year you want, in a few sentences." },
      { key: "become", label: "Who do you want to become?" },
    ],
  },
  {
    title: "Building", subtitle: "Your goals", kind: "goals",
    intro: "Add the goals that matter most to you. Fewer, clearer goals work better, but add as many as you need.",
  },
  {
    title: "Projects", subtitle: "What you will carry out", kind: "projects",
    intro: "Add the projects you intend to execute.",
  },
  {
    title: "Commitments", subtitle: "How you will stay on track", kind: "questions",
    intro: "Last part. Be honest about what will keep you going.",
    questions: [
      { key: "who", label: "Who will hold you accountable?", oneLine: true },
      { key: "msg", label: "Send a message to TVO", hint: "Anything I should know, or support you want from me.", rows: 4 },
    ],
  },
];

export const GOAL_FIELDS = [
  { key: "title", label: "Goal in a sentence", rows: 2 },
  { key: "why", label: "Why it matters", rows: 2 },
  { key: "success", label: "What success looks like", rows: 2 },
  { key: "become", label: "Who do I need to become to achieve this?", rows: 2 },
] as const;

export const PROJECT_FIELDS = [
  { key: "name", label: "Project name and who it is for", rows: 2 },
  { key: "what", label: "What it is, in a few sentences", rows: 3 },
  { key: "need", label: "What you need (skills, people, money, tools)", rows: 2 },
  { key: "challenge", label: "Biggest challenge", rows: 2 },
] as const;

export const STEP_SLOTS = 3;
