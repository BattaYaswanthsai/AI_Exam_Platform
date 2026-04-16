import bodyParser from 'body-parser';
import cors from 'cors';
import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import {
  AnswerSheet,
  AuthStats,
  Difficulty,
  ExamSession,
  EvaluateRequest,
  EvaluationResult,
  GenerateRequest,
  PastPaper,
  PublishedExam,
  Question,
  QuestionType,
  ReviewOverride,
  StudentAnswer,
  User,
  UserRole,
} from './types';
import { DatabaseSchema, loadDatabase, saveDatabase } from './db';

const app = express();
app.use(cors());
app.use(bodyParser.json());

let db: DatabaseSchema;
let questionBank: Question[] = [];
let pastPapers: PastPaper[] = [];
let sessions: ExamSession[] = [];
let reviewOverrides: ReviewOverride[] = [];
let latestGeneratedQuestions: Question[] = [];
let answerSheets: AnswerSheet[] = [];
let activePublishedExam: PublishedExam | null = null;
let users: User[] = [];

function isValidEmail(value: string) {
  return /^[A-Za-z0-9]+@(gmail\.com|email\.com)$/.test(value);
}

function isValidUsername(value: string) {
  return /^[A-Za-z0-9_]{3,20}$/.test(value);
}

function isStrongPassword(value: string) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(value);
}

async function passwordAlreadyExists(plainPassword: string) {
  for (const user of users) {
    // eslint-disable-next-line no-await-in-loop
    const match = await bcrypt.compare(plainPassword, user.passwordHash);
    if (match) return true;
  }
  return false;
}

function buildAuthStats(): AuthStats {
  const studentsRegistered = users.filter((u) => u.role === 'student').length;
  const teachersRegistered = users.filter((u) => u.role === 'teacher').length;
  const studentLogins = users.filter((u) => u.role === 'student').reduce((sum, u) => sum + (u.loginCount || 0), 0);
  const teacherLogins = users.filter((u) => u.role === 'teacher').reduce((sum, u) => sum + (u.loginCount || 0), 0);
  const activeStudents = users.filter((u) => u.role === 'student' && u.isActive).length;
  const activeTeachers = users.filter((u) => u.role === 'teacher' && u.isActive).length;
  const inactiveStudents = users.filter((u) => u.role === 'student' && !u.isActive).length;
  const inactiveTeachers = users.filter((u) => u.role === 'teacher' && !u.isActive).length;
  return {
    totals: {
      studentsRegistered,
      teachersRegistered,
      totalRegistered: users.length,
      studentLogins,
      teacherLogins,
      totalLogins: studentLogins + teacherLogins,
      activeStudents,
      activeTeachers,
      activeTotal: activeStudents + activeTeachers,
      inactiveStudents,
      inactiveTeachers,
      inactiveTotal: inactiveStudents + inactiveTeachers,
    },
  };
}

function chooseDifficultyBySplit(difficultySplit: GenerateRequest['difficultySplit'], index: number): Difficulty {
  const buckets = [] as Difficulty[];
  buckets.push(...Array(difficultySplit.easy).fill('easy'));
  buckets.push(...Array(difficultySplit.medium).fill('medium'));
  buckets.push(...Array(difficultySplit.hard).fill('hard'));
  return buckets[index % buckets.length];
}

function buildMarks(difficulty: Difficulty) {
  if (difficulty === 'easy') return 4;
  if (difficulty === 'medium') return 8;
  return 12;
}

function detectDuplicates(text: string) {
  const duplicates = pastPapers.flatMap((paper) => paper.questions).filter((question) => question.text === text);
  return duplicates.map((question) => ({ id: question.id, text: question.text, subject: question.subject, topic: question.topic }));
}

function getUsedGeneratedQuestionTexts() {
  const generatedTexts = pastPapers
    .filter((paper) => paper.id.startsWith('generated-'))
    .flatMap((paper) => paper.questions.map((question) => question.text));
  return new Set(generatedTexts);
}

app.get('/api/questions', (req, res) => {
  res.json({ questionBank, latestGeneratedQuestions });
});

app.get('/api/questions/latest', (req, res) => {
  if (req.query.role !== 'teacher') {
    return res.status(403).json({ message: 'Only teachers can access generated question bank.' });
  }
  res.json({ questions: latestGeneratedQuestions });
});

app.post('/api/auth/signup', async (req, res) => {
  const { email, username, password, role } = req.body as {
    email?: string;
    username?: string;
    password?: string;
    role?: UserRole;
  };

  if (!email || !username || !password || (role !== 'student' && role !== 'teacher')) {
    return res.status(400).json({ message: 'Missing required fields.' });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({ message: 'Invalid email. Use letters/numbers before @ and domain must be @gmail.com or @email.com.' });
  }

  if (!isValidUsername(username)) {
    return res.status(400).json({ message: 'Invalid username. Use 3-20 characters: letters, numbers, underscore.' });
  }

  if (!isStrongPassword(password)) {
    return res.status(400).json({ message: 'Weak password. Use uppercase, lowercase, number, special character, and minimum 8 characters.' });
  }

  const emailExists = users.some((u) => u.email.toLowerCase() === email.toLowerCase());
  if (emailExists) {
    return res.status(409).json({ message: 'Email already exists. Please login.' });
  }

  if (await passwordAlreadyExists(password)) {
    return res.status(409).json({ message: 'Password already exists. Please choose a different password.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const createdAt = new Date().toISOString();
  const newUser: User = {
    id: uuidv4(),
    email,
    username,
    role,
    passwordHash,
    createdAt,
    lastLoginAt: undefined,
    isActive: false,
    loginCount: 0,
  };
  users.push(newUser);
  db.users = users;
  await saveDatabase(db);

  return res.json({
    user: { email: newUser.email, username: newUser.username, role: newUser.role, createdAt: newUser.createdAt },
    stats: buildAuthStats(),
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) return res.status(400).json({ message: 'Missing email or password.' });

  const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return res.status(401).json({ message: 'Invalid credentials.' });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials.' });

  user.isActive = true;
  user.lastLoginAt = new Date().toISOString();
  user.loginCount = (user.loginCount || 0) + 1;
  db.users = users;
  await saveDatabase(db);

  return res.json({
    session: { email: user.email, username: user.username, role: user.role },
    stats: buildAuthStats(),
  });
});

app.post('/api/auth/logout', async (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email) return res.status(400).json({ message: 'Missing email.' });

  const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return res.status(404).json({ message: 'User not found.' });

  user.isActive = false;
  db.users = users;
  await saveDatabase(db);
  return res.json({ ok: true, stats: buildAuthStats() });
});

app.get('/api/auth/stats', (req, res) => {
  res.json(buildAuthStats());
});

app.post('/api/exams/publish', (req, res) => {
  const { title, subject, topic, questionIds } = req.body as {
    title?: string;
    subject?: string;
    topic?: string;
    questionIds?: string[];
  };
  if (!subject || !topic || !Array.isArray(questionIds) || !questionIds.length) {
    return res.status(400).json({ message: 'Invalid publish payload.' });
  }

  const selectedQuestions = latestGeneratedQuestions.filter((question) => questionIds.includes(question.id));
  if (!selectedQuestions.length) {
    return res.status(404).json({ message: 'No generated questions matched for publishing.' });
  }

  activePublishedExam = {
    id: uuidv4(),
    title: title || `${subject} - ${topic} Final Paper`,
    subject,
    topic,
    questionIds: selectedQuestions.map((question) => question.id),
    publishedAt: new Date().toISOString(),
  };

  res.json({ exam: activePublishedExam, questionCount: selectedQuestions.length });
});

app.get('/api/exams/active', (req, res) => {
  if (!activePublishedExam) return res.json({ exam: null, questions: [] });
  const questions = questionBank.filter((question) => activePublishedExam?.questionIds.includes(question.id));
  res.json({ exam: activePublishedExam, questions });
});

app.post('/api/questions/generate', (req, res) => {
  const payload = req.body as GenerateRequest;
  if (!payload || !payload.topics || !payload.questionTypes || !payload.subject) {
    return res.status(400).json({ message: 'Invalid generation payload.' });
  }

  const topicCount = payload.topics.length;
  const types: QuestionType[] = payload.questionTypes.length
    ? payload.questionTypes
    : ['multiple-choice', 'short-answer', 'essay', 'coding'];
  if (!topicCount) {
    return res.status(400).json({ message: 'Please select at least one topic.' });
  }

  const usedGeneratedQuestionTexts = getUsedGeneratedQuestionTexts();
  const fullPool = questionBank.filter(
    (question) =>
      question.subject === payload.subject
      && payload.topics.includes(question.topic)
      && types.includes(question.type)
  );

  if (!fullPool.length) {
    return res.status(400).json({
      message: 'No questions available for selected subject/topic/type. Please change selection or reseed sample data.',
    });
  }

  const freshPool = fullPool.filter((question) => !usedGeneratedQuestionTexts.has(question.text));
  const reuseFallback = freshPool.length === 0;
  const sourcePool = reuseFallback ? fullPool : freshPool;

  const desiredCount = Math.min(
    sourcePool.length,
    Math.max(5, Math.min(10, topicCount * Math.max(types.length, 1))),
  );
  const generated: Question[] = [];
  const availablePool = shuffleQuestions(sourcePool);

  for (let i = 0; i < desiredCount; i += 1) {
    const difficulty = chooseDifficultyBySplit(payload.difficultySplit, i);
    const type = types[i % types.length];
    let selectedIndex = availablePool.findIndex(
      (question) => question.type === type && question.difficulty === difficulty,
    );
    if (selectedIndex < 0) {
      selectedIndex = availablePool.findIndex((question) => question.type === type);
    }
    if (selectedIndex < 0) {
      selectedIndex = availablePool.findIndex(() => true);
    }
    if (selectedIndex < 0) break;

    const selected = availablePool.splice(selectedIndex, 1)[0];
    generated.push({
      ...selected,
      id: uuidv4(),
      marks: selected.marks || buildMarks(selected.difficulty),
    });
  }

  if (!generated.length) {
    return res.status(400).json({ message: 'No matching questions found for selected filters.' });
  }

  latestGeneratedQuestions = generated;
  questionBank.push(...generated);
  const generatedPaper: PastPaper = {
    id: `generated-${Date.now()}`,
    title: `${payload.subject} Generated Paper`,
    subject: payload.subject,
    topics: Array.from(new Set(generated.map((question) => question.topic))),
    createdAt: new Date().toISOString().slice(0, 10),
    questions: generated,
  };
  pastPapers = [generatedPaper, ...pastPapers];
  db.latestGeneratedQuestions = latestGeneratedQuestions;
  db.questionBank = questionBank;
  db.pastPapers = pastPapers;
  saveDatabase(db).catch(() => {
    // eslint-disable-next-line no-console
    console.error('Failed to save generated questions');
  });
  res.json({ questions: generated, duplicates: reuseFallback, examPublished: false });
});

app.post('/api/papers/compare', (req, res) => {
  const { firstId, secondId } = req.body as { firstId: string; secondId: string };
  const first = pastPapers.find((paper) => paper.id === firstId);
  const second = pastPapers.find((paper) => paper.id === secondId);
  if (!first || !second) return res.status(404).json({ message: 'Paper not found' });

  const matchCount = first.topics.filter((topic) => second.topics.includes(topic)).length;
  const total = new Set([...first.topics, ...second.topics]).size || 1;
  const overlap = Math.round((matchCount / total) * 100);
  res.json({ overlap, first, second });
});

app.get('/api/past-papers', (req, res) => {
  res.json({ pastPapers });
});

function shuffleQuestions<T>(items: T[]): T[] {
  return items
    .map((item) => ({ item, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map((entry) => entry.item);
}

app.post('/api/exam-sessions', (req, res) => {
  const { studentId, durationSeconds } = req.body as { studentId?: string; durationSeconds?: number };
  if (!activePublishedExam) return res.status(400).json({ message: 'No active published exam found.' });
  const student = studentId || `student-${Math.floor(Math.random() * 1000)}`;
  const sourceQuestions = questionBank.filter((question) => activePublishedExam?.questionIds.includes(question.id));
  const questions = sourceQuestions.length
    ? shuffleQuestions(sourceQuestions).slice(0, Math.min(7, sourceQuestions.length))
    : [];

  const session: ExamSession = {
    id: uuidv4(),
    studentId: student,
    questions,
    startedAt: new Date().toISOString(),
    durationSeconds: durationSeconds || 1800,
    secureMode: true,
  };
  sessions.push(session);
  db.sessions = sessions;
  saveDatabase(db).catch(() => {
    // eslint-disable-next-line no-console
    console.error('Failed to save exam session');
  });
  res.json({ session });
});

app.get('/api/exam-sessions/:id', (req, res) => {
  const session = sessions.find((item) => item.id === req.params.id);
  if (!session) return res.status(404).json({ message: 'Exam session not found' });
  res.json({ session });
});

app.post('/api/evaluate', (req, res) => {
  const { sessionId, answers } = req.body as EvaluateRequest;
  if (!answers || !sessionId) return res.status(400).json({ message: 'Missing session ID or answers.' });

  const session = sessions.find((item) => item.id === sessionId);
  const results: EvaluationResult[] = answers.map((answer) => {
    const question = questionBank.find((item) => item.id === answer.questionId);
    if (!question) {
      return {
        questionId: answer.questionId,
        score: 0,
        maxScore: 0,
        justification: 'Question not found in bank.',
        subjective: true,
      };
    }

    const isSubjective = question.type !== 'multiple-choice';
    let score = 0;
    const maxScore = question.marks;
    let justification = '';

    if (!isSubjective) {
      score = answer.answer.trim().toLowerCase() === question.answer.trim().toLowerCase() ? maxScore : 0;
      justification = score === maxScore ? 'Correct answer selected for the multiple-choice question.' : 'Answer did not match the correct choice.';
    } else {
      const normalized = answer.answer.trim().toLowerCase();
      const keywordCount = ['explain', 'describe', 'because', 'therefore', 'solution', 'analysis'].reduce(
        (count, keyword) => count + (normalized.includes(keyword) ? 1 : 0),
        0,
      );
      score = Math.min(maxScore, Math.max(0, Math.round((keywordCount / 5) * maxScore)));
      justification = keywordCount >= 3
        ? 'Response is aligned with the scoring rubric and contains supporting reasoning.'
        : 'Response is partially complete; more rubric-aligned points are required.';
    }

    return {
      questionId: question.id,
      score,
      maxScore,
      justification,
      subjective: isSubjective,
    };
  });

  const totalScore = results.reduce((sum, item) => sum + item.score, 0);
  const totalMax = results.reduce((sum, item) => sum + item.maxScore, 0) || 1;
  const reviewDelayMinutes = 15 + Math.floor(Math.random() * 10);
  const reviewAvailableAt = new Date(Date.now() + reviewDelayMinutes * 60 * 1000).toISOString();
  const answerSheet: AnswerSheet = {
    sessionId,
    studentId: session?.studentId ?? 'unknown',
    submittedAt: new Date().toISOString(),
    answers,
    results,
    totalScore,
    percentage: Math.round((totalScore / totalMax) * 100),
    reviewAvailableAt,
  };

  answerSheets.push(answerSheet);
  db.answerSheets = answerSheets;
  saveDatabase(db).catch(() => {
    // eslint-disable-next-line no-console
    console.error('Failed to save answer sheet');
  });

  res.json({ results, answerSheet });
});

app.get('/api/reviews', (req, res) => {
  const reviewPayload = latestGeneratedQuestions
    .filter((question) => question.type !== 'multiple-choice')
    .map((question) => ({
      questionId: question.id,
      prompt: question.text,
      aiScore: question.marks - 2,
      maxScore: question.marks,
    }));
  res.json({ reviewPayload, reviewOverrides });
});

app.get('/api/teacher/review-queue', (req, res) => {
  const reviewQueue = answerSheets.flatMap((sheet) => {
    const session = sessions.find((item) => item.id === sheet.sessionId);
    if (!session) return [];

    return sheet.results
      .map((result) => {
        const question = session.questions.find((item) => item.id === result.questionId);
        if (!question || question.type === 'multiple-choice') return null;
        const studentAnswer = sheet.answers.find((item) => item.questionId === question.id);
        return {
          sessionId: sheet.sessionId,
          studentId: sheet.studentId,
          questionId: question.id,
          prompt: question.text,
          studentAnswer: studentAnswer?.answer || '',
          aiScore: result.score,
          maxScore: result.maxScore,
        };
      })
      .filter(Boolean);
  });

  res.json({ reviewQueue, reviewOverrides });
});

app.get('/api/answer-sheets/:sessionId', (req, res) => {
  const answerSheet = answerSheets.find((sheet) => sheet.sessionId === req.params.sessionId);
  if (!answerSheet) return res.status(404).json({ message: 'Answer sheet not found.' });
  res.json({ answerSheet });
});

app.post('/api/reviews', (req, res) => {
  const override = req.body as ReviewOverride;
  if (!override || !override.questionId) {
    return res.status(400).json({ message: 'Invalid override payload.' });
  }
  const existing = reviewOverrides.find((item) => item.questionId === override.questionId);
  if (existing) {
    existing.adjustedScore = override.adjustedScore;
    existing.teacherReason = override.teacherReason;
  } else {
    reviewOverrides.push(override);
  }
  saveDatabase(db).catch(() => {
    // eslint-disable-next-line no-console
    console.error('Failed to save review override');
  });
  res.json({ override });
});

app.get('/api/students/:studentId/completed-exams', (req, res) => {
  const studentId = req.params.studentId;
  const now = Date.now();
  const completedExams = answerSheets
    .filter((sheet) => sheet.studentId === studentId)
    .map((sheet) => {
      const session = sessions.find((item) => item.id === sheet.sessionId);
      const totalMax = sheet.results.reduce((sum, item) => sum + item.maxScore, 0) || 1;
      const reviewVisible = !!sheet.reviewAvailableAt && now >= new Date(sheet.reviewAvailableAt).getTime();
      const reviewedItems = sheet.results.map((result) => {
        const question = session?.questions.find((item) => item.id === result.questionId);
        const studentAnswer = sheet.answers.find((item) => item.questionId === result.questionId);
        const override = reviewOverrides.find(
          (item) =>
            item.questionId === result.questionId &&
            (item.sessionId ? item.sessionId === sheet.sessionId : true) &&
            (item.studentId ? item.studentId === sheet.studentId : true),
        );
        return {
          questionId: result.questionId,
          aiScore: result.score,
          maxScore: result.maxScore,
          teacherScore: override?.adjustedScore ?? null,
          teacherReason: override?.teacherReason ?? null,
          questionText: question?.text ?? '',
          submittedAnswer: studentAnswer?.answer ?? '',
          correctAnswer: question?.answer ?? '',
        };
      });

      return {
        sessionId: sheet.sessionId,
        startedAt: session?.startedAt ?? null,
        submittedAt: sheet.submittedAt,
        totalScore: sheet.totalScore,
        totalMax,
        percentage: sheet.percentage,
        reviewAvailableAt: sheet.reviewAvailableAt ?? null,
        reviewVisible,
        reviewedItems,
      };
    });

  res.json({
    completedExams,
    overall: {
      totalExams: completedExams.length,
      averagePercentage: completedExams.length
        ? Math.round(completedExams.reduce((sum, exam) => sum + exam.percentage, 0) / completedExams.length)
        : 0,
    },
  });
});

app.get('/api/completed-exams/summary', (req, res) => {
  const completedExams = answerSheets.map((sheet) => {
    const session = sessions.find((item) => item.id === sheet.sessionId);
    const totalMax = sheet.results.reduce((sum, item) => sum + item.maxScore, 0) || 1;
    return {
      sessionId: sheet.sessionId,
      studentId: sheet.studentId,
      startedAt: session?.startedAt ?? null,
      submittedAt: sheet.submittedAt,
      totalScore: sheet.totalScore,
      totalMax,
      percentage: sheet.percentage,
    };
  });

  res.json({
    completedExams,
    overall: {
      totalExams: completedExams.length,
      completionRate: sessions.length ? Math.round((completedExams.length / sessions.length) * 100) : 0,
    },
  });
});

app.get('/api/analytics', (req, res) => {
  const questionPerformance = latestGeneratedQuestions.map((question, index) => ({
    label: `Q${index + 1}`,
    average: 60 + (index * 8) % 40,
  }));
  const topicPerformance = latestGeneratedQuestions.reduce<Record<string, number[]>>((acc, question, index) => {
    if (!acc[question.topic]) acc[question.topic] = [];
    acc[question.topic].push(70 + index * 5 % 30);
    return acc;
  }, {});
  const topicList = Object.entries(topicPerformance).map(([topic, values]) => ({
    label: topic,
    average: Math.round(values.reduce((sum, value) => sum + value, 0) / values.length),
  }));
  res.json({ questionPerformance, topicPerformance: topicList });
});

app.post('/api/questions/check-duplication', (req, res) => {
  const { text } = req.body as { text: string };
  if (!text) return res.status(400).json({ message: 'Missing text to compare.' });
  const duplicates = detectDuplicates(text);
  res.json({ duplicates, duplicateCount: duplicates.length });
});

async function startServer() {
  db = await loadDatabase();
  questionBank = db.questionBank;
  pastPapers = db.pastPapers;
  sessions = db.sessions;
  reviewOverrides = db.reviewOverrides;
  latestGeneratedQuestions = db.latestGeneratedQuestions;
  answerSheets = db.answerSheets;
  users = db.users || [];

  const port = process.env.PORT || 4000;
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Backend listening on http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server', error);
});
