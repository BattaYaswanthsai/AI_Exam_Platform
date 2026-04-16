export type QuestionType = 'multiple-choice' | 'short-answer' | 'essay' | 'coding';

export interface GeneratePayload {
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

export interface Question {
  id: string;
  subject: string;
  topic: string;
  type: QuestionType;
  difficulty: 'easy' | 'medium' | 'hard';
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

export interface PublishedExam {
  id: string;
  title: string;
  subject: string;
  topic: string;
  questionIds: string[];
  publishedAt: string;
}

export type UserRole = 'teacher' | 'student';

export interface AuthSession {
  email: string;
  username: string;
  role: UserRole;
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

const baseUrl = '/api';

async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!response.ok) {
    let message = `Request failed: ${response.status} ${response.statusText}`;
    try {
      const maybeJson = (await response.json()) as { message?: unknown };
      if (maybeJson && typeof maybeJson === 'object' && typeof maybeJson.message === 'string' && maybeJson.message.trim()) {
        message = maybeJson.message;
      }
    } catch {
      // ignore json parse errors
    }
    throw new Error(message);
  }
  return response.json();
}

export const api = {
  signup: (payload: { email: string; username: string; password: string; role: UserRole }) =>
    fetchJson<{ user: { email: string; username: string; role: UserRole; createdAt: string }; stats: AuthStats }>(
      '/auth/signup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  login: (payload: { email: string; password: string }) =>
    fetchJson<{ session: AuthSession; stats: AuthStats }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: (payload: { email: string }) =>
    fetchJson<{ ok: true; stats: AuthStats }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAuthStats: () => fetchJson<AuthStats>('/auth/stats'),
  generateQuestions: (payload: GeneratePayload) => fetchJson<{ questions: Question[] }>('/questions/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getLatestQuestions: (role: 'teacher' | 'student') => fetchJson<{ questions: Question[] }>(`/questions/latest?role=${role}`),
  getPastPapers: () => fetchJson<{ pastPapers: PastPaper[] }>('/past-papers'),
  comparePapers: (firstId: string, secondId: string) => fetchJson<{ overlap: number }>('/papers/compare', {
    method: 'POST',
    body: JSON.stringify({ firstId, secondId }),
  }),
  createSession: (studentId?: string, durationSeconds?: number) =>
    fetchJson<{ session: ExamSession }>('/exam-sessions', {
      method: 'POST',
      body: JSON.stringify({ studentId, durationSeconds }),
    }),
  getSession: (id: string) => fetchJson<{ session: ExamSession }>(`/exam-sessions/${id}`),
  evaluateAnswers: (sessionId: string, answers: StudentAnswer[]) =>
    fetchJson<{ results: EvaluationResult[]; answerSheet: { reviewAvailableAt?: string } }>('/evaluate', {
      method: 'POST',
      body: JSON.stringify({ sessionId, answers }),
    }),
  publishExam: (payload: { title: string; subject: string; topic: string; questionIds: string[] }) =>
    fetchJson<{ exam: PublishedExam; questionCount: number }>('/exams/publish', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getActiveExam: () =>
    fetchJson<{ exam: PublishedExam | null; questions: Question[] }>('/exams/active'),
  getReviews: () => fetchJson<{ reviewPayload: Array<{ questionId: string; prompt: string; aiScore: number; maxScore: number }>; reviewOverrides: ReviewOverride[] }>('/reviews'),
  getTeacherReviewQueue: () =>
    fetchJson<{ reviewQueue: Array<{ sessionId: string; studentId: string; questionId: string; prompt: string; studentAnswer: string; aiScore: number; maxScore: number }>; reviewOverrides: ReviewOverride[] }>('/teacher/review-queue'),
  submitReview: (override: ReviewOverride) => fetchJson<{ override: ReviewOverride }>('/reviews', {
    method: 'POST',
    body: JSON.stringify(override),
  }),
  getCompletedExams: (studentId: string) =>
    fetchJson<{
      completedExams: Array<{
        sessionId: string;
        startedAt: string | null;
        submittedAt: string;
        totalScore: number;
        totalMax: number;
        percentage: number;
        reviewAvailableAt: string | null;
        reviewVisible: boolean;
        reviewedItems: Array<{
          questionId: string;
          aiScore: number;
          maxScore: number;
          teacherScore: number | null;
          teacherReason: string | null;
          questionText: string;
          submittedAnswer: string;
          correctAnswer: string;
        }>;
      }>;
      overall: { totalExams: number; averagePercentage: number };
    }>(`/students/${studentId}/completed-exams`),
  getCompletedExamSummary: () =>
    fetchJson<{
      completedExams: Array<{
        sessionId: string;
        studentId: string;
        startedAt: string | null;
        submittedAt: string;
        totalScore: number;
        totalMax: number;
        percentage: number;
      }>;
      overall: { totalExams: number; completionRate: number };
    }>('/completed-exams/summary'),
  getAnalytics: () => fetchJson<{ questionPerformance: Array<{ label: string; average: number }>; topicPerformance: Array<{ label: string; average: number }> }>('/analytics'),
};
