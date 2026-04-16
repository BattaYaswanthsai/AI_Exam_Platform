export type QuestionType = 'multiple-choice' | 'short-answer' | 'essay' | 'coding';
export type Difficulty = 'easy' | 'medium' | 'hard';

export type UserRole = 'teacher' | 'student';

export interface User {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
  lastLoginAt?: string;
  isActive: boolean;
  loginCount: number;
}

export interface AuthStats {
  totals: {
    studentsRegistered: number;
    teachersRegistered: number;
    totalRegistered: number;
    studentLogins: number;
    teacherLogins: number;
    totalLogins: number;
    activeStudents: number;
    activeTeachers: number;
    activeTotal: number;
    inactiveStudents: number;
    inactiveTeachers: number;
    inactiveTotal: number;
  };
}

export interface Question {
  id: string;
  subject: string;
  topic: string;
  type: QuestionType;
  difficulty: Difficulty;
  text: string;
  answer: string;
  marks: number;
}

export interface PastPaper {
  id: string;
  title: string;
  subject: string;
  topics: string[];
  createdAt: string;
  questions: Question[];
}

export interface ExamSession {
  id: string;
  studentId: string;
  questions: Question[];
  startedAt: string;
  durationSeconds: number;
  secureMode: boolean;
}

export interface StudentAnswer {
  questionId: string;
  answer: string;
}

export interface EvaluationResult {
  questionId: string;
  score: number;
  maxScore: number;
  justification: string;
  subjective: boolean;
}

export interface ReviewOverride {
  questionId: string;
  adjustedScore: number;
  teacherReason: string;
  sessionId?: string;
  studentId?: string;
}

export interface AnswerSheet {
  sessionId: string;
  studentId: string;
  submittedAt: string;
  answers: StudentAnswer[];
  results: EvaluationResult[];
  totalScore: number;
  percentage: number;
  reviewAvailableAt?: string;
}

export interface PublishedExam {
  id: string;
  title: string;
  subject: string;
  topic: string;
  questionIds: string[];
  publishedAt: string;
}

export interface GenerateRequest {
  subject: string;
  topics: string[];
  questionTypes: QuestionType[];
  difficultySplit: {
    easy: number;
    medium: number;
    hard: number;
  };
  totalMarks: number;
}

export interface EvaluateRequest {
  sessionId: string;
  answers: StudentAnswer[];
}
