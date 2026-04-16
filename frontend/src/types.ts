export type QuestionType = 'multiple-choice' | 'short-answer' | 'essay' | 'coding';

export interface ExamConfig {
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

export interface PaperQuestion {
  id: string;
  text: string;
  type: QuestionType;
  marks: number;
  topic: string;
  editable?: boolean;
}

export interface PastPaper {
  id: string;
  title: string;
  subjects: string[];
  topics: string[];
  createdAt: string;
}

export interface StudentAnswer {
  questionId: string;
  answer: string;
  attachment?: File | null;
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
}
