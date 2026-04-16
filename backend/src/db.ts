import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool, QueryResultRow } from 'pg';
import { AnswerSheet, ExamSession, PastPaper, Question, ReviewOverride, User } from './types';

dotenv.config();
const connectionString = process.env.DATABASE_URL;

const dataFilePath = path.resolve(__dirname, '..', 'data', 'db.json');

type StorageMode = 'postgres' | 'file';
let storageMode: StorageMode | null = null;
let pool: Pool | null = null;

async function detectStorageMode(): Promise<StorageMode> {
  if (storageMode) return storageMode;

  if (connectionString) {
    try {
      const candidatePool = new Pool({ connectionString, max: 5 });
      const client = await candidatePool.connect();
      client.release();
      pool = candidatePool;
      storageMode = 'postgres';
      return storageMode;
    } catch {
      // Fallback to file storage when Postgres is unavailable.
      pool = null;
    }
  }

  storageMode = 'file';
  return storageMode;
}

export interface DatabaseSchema {
  questionBank: Question[];
  pastPapers: PastPaper[];
  sessions: ExamSession[];
  reviewOverrides: ReviewOverride[];
  latestGeneratedQuestions: Question[];
  answerSheets: AnswerSheet[];
  users: User[];
}

const defaultPastPapers: PastPaper[] = [
  {
    id: 'past-001',
    title: 'Mathematics Midterm 2024',
    subject: 'Mathematics',
    topics: ['Algebra', 'Geometry'],
    createdAt: '2024-05-18',
    questions: [
      {
        id: 'past-001-q1',
        subject: 'Mathematics',
        topic: 'Algebra',
        type: 'multiple-choice',
        difficulty: 'easy',
        text: 'What is the value of x if 2x + 4 = 12?',
        answer: '4',
        marks: 3,
      },
      {
        id: 'past-001-q2',
        subject: 'Mathematics',
        topic: 'Geometry',
        type: 'short-answer',
        difficulty: 'medium',
        text: 'Explain why the angles in a triangle sum to 180 degrees.',
        answer: 'Because the triangle can be decomposed into parallel lines and corresponding angles.',
        marks: 6,
      },
    ],
  },
  {
    id: 'past-002',
    title: 'Physics Final 2025',
    subject: 'Physics',
    topics: ['Mechanics', 'Waves'],
    createdAt: '2025-03-22',
    questions: [
      {
        id: 'past-002-q1',
        subject: 'Physics',
        topic: 'Mechanics',
        type: 'essay',
        difficulty: 'hard',
        text: 'Describe Newton’s three laws of motion with examples.',
        answer: 'Newton’s first law is inertia; second law is F=ma; third law is action-reaction.',
        marks: 12,
      },
      {
        id: 'past-002-q2',
        subject: 'Physics',
        topic: 'Waves',
        type: 'short-answer',
        difficulty: 'medium',
        text: 'Explain the difference between longitudinal and transverse waves.',
        answer: 'Longitudinal waves oscillate parallel to motion, while transverse oscillate perpendicular.',
        marks: 6,
      },
    ],
  },
  {
    id: 'past-003',
    title: 'Chemistry Revision 2024',
    subject: 'Chemistry',
    topics: ['Organic Chemistry', 'Thermodynamics'],
    createdAt: '2024-11-02',
    questions: [
      {
        id: 'past-003-q1',
        subject: 'Chemistry',
        topic: 'Organic Chemistry',
        type: 'multiple-choice',
        difficulty: 'easy',
        text: 'Which functional group is present in ethanol?',
        answer: 'Hydroxyl group',
        marks: 3,
      },
      {
        id: 'past-003-q2',
        subject: 'Chemistry',
        topic: 'Thermodynamics',
        type: 'short-answer',
        difficulty: 'medium',
        text: 'Explain how entropy changes during phase transition.',
        answer: 'Entropy increases when a solid becomes liquid or gas because disorder rises.',
        marks: 6,
      },
    ],
  },
  {
    id: 'past-004',
    title: 'Biology Quick Check 2023',
    subject: 'Biology',
    topics: ['Cell Biology', 'Genetics'],
    createdAt: '2023-08-19',
    questions: [
      {
        id: 'past-004-q1',
        subject: 'Biology',
        topic: 'Cell Biology',
        type: 'essay',
        difficulty: 'hard',
        text: 'Discuss the role of mitochondria in cellular energy production.',
        answer: 'Mitochondria generate ATP through the electron transport chain and oxidative phosphorylation.',
        marks: 12,
      },
      {
        id: 'past-004-q2',
        subject: 'Biology',
        topic: 'Genetics',
        type: 'short-answer',
        difficulty: 'medium',
        text: 'Define phenotype and genotype with an example.',
        answer: 'Genotype is genetic makeup; phenotype is observable traits like eye color.',
        marks: 6,
      },
    ],
  },
];

async function query<T extends QueryResultRow>(sql: string, params: any[] = []): Promise<T[]> {
  if (!pool) {
    throw new Error('Postgres pool is not available.');
  }
  const result = await pool.query<T>(sql, params);
  return result.rows;
}

async function ensureSchema(): Promise<void> {
  if (!pool) {
    throw new Error('Postgres pool is not available.');
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      text TEXT NOT NULL,
      answer TEXT NOT NULL,
      marks INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS past_papers (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      topics TEXT[] NOT NULL,
      created_at TEXT NOT NULL,
      questions JSONB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      questions JSONB NOT NULL,
      started_at TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL,
      secure_mode BOOLEAN NOT NULL
    );

    CREATE TABLE IF NOT EXISTS review_overrides (
      question_id TEXT PRIMARY KEY,
      adjusted_score INTEGER NOT NULL,
      teacher_reason TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS latest_generated_questions (
      id TEXT PRIMARY KEY,
      subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      text TEXT NOT NULL,
      answer TEXT NOT NULL,
      marks INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS answer_sheets (
      session_id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      submitted_at TEXT NOT NULL,
      answers JSONB NOT NULL,
      results JSONB NOT NULL,
      total_score INTEGER NOT NULL,
      percentage INTEGER NOT NULL,
      review_available_at TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL,
      role TEXT NOT NULL,
      password_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      last_login_at TEXT,
      is_active BOOLEAN NOT NULL,
      login_count INTEGER NOT NULL
    );
  `);

  await pool.query(`
    ALTER TABLE answer_sheets
    ADD COLUMN IF NOT EXISTS review_available_at TEXT
  `);
}

function convertQuestionRow(row: any): Question {
  return {
    id: row.id,
    subject: row.subject,
    topic: row.topic,
    type: row.type,
    difficulty: row.difficulty,
    text: row.text,
    answer: row.answer,
    marks: row.marks,
  };
}

async function readFileDatabase(): Promise<DatabaseSchema | null> {
  try {
    const raw = await fs.readFile(dataFilePath, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      questionBank: Array.isArray(parsed.questionBank) ? parsed.questionBank : [],
      pastPapers: Array.isArray(parsed.pastPapers) ? parsed.pastPapers : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      reviewOverrides: Array.isArray(parsed.reviewOverrides) ? parsed.reviewOverrides : [],
      latestGeneratedQuestions: Array.isArray(parsed.latestGeneratedQuestions) ? parsed.latestGeneratedQuestions : [],
      answerSheets: Array.isArray(parsed.answerSheets) ? parsed.answerSheets : [],
      users: Array.isArray((parsed as any).users) ? (parsed as any).users : [],
    };
  } catch {
    return null;
  }
}

async function writeFileDatabase(db: DatabaseSchema): Promise<void> {
  await fs.mkdir(path.dirname(dataFilePath), { recursive: true });
  await fs.writeFile(dataFilePath, JSON.stringify(db, null, 2), 'utf8');
}

export async function loadDatabase(): Promise<DatabaseSchema> {
  const mode = await detectStorageMode();
  if (mode === 'file') {
    const loaded = await readFileDatabase();
    if (loaded && (loaded.questionBank.length || loaded.pastPapers.length)) {
      return {
        ...loaded,
        users: Array.isArray((loaded as any).users) ? (loaded as any).users : [],
      };
    }

    const initial: DatabaseSchema = {
      questionBank: defaultPastPapers.flatMap((paper) => paper.questions),
      pastPapers: defaultPastPapers,
      sessions: [],
      reviewOverrides: [],
      latestGeneratedQuestions: [],
      answerSheets: [],
      users: [],
    };
    await writeFileDatabase(initial);
    return initial;
  }

  await ensureSchema();

  const questionBank = (await query<Question>('SELECT * FROM questions ORDER BY id'))
    .map(convertQuestionRow);
  const pastPapersRows = await query<any>('SELECT * FROM past_papers ORDER BY id');
  const sessionsRows = await query<any>('SELECT * FROM sessions ORDER BY id');
  const reviewOverrides = await query<ReviewOverride>('SELECT * FROM review_overrides ORDER BY question_id');
  const latestGeneratedQuestions = (await query<Question>('SELECT * FROM latest_generated_questions ORDER BY id'))
    .map(convertQuestionRow);
  const answerSheetsRows = await query<any>('SELECT * FROM answer_sheets ORDER BY session_id');
  const usersRows = await query<any>('SELECT * FROM users ORDER BY created_at');

  const pastPapers = pastPapersRows.map((row) => ({
    id: row.id,
    title: row.title,
    subject: row.subject,
    topics: row.topics,
    createdAt: row.created_at,
    questions: row.questions,
  }));

  const sessions = sessionsRows.map((row) => ({
    id: row.id,
    studentId: row.student_id,
    questions: row.questions,
    startedAt: row.started_at,
    durationSeconds: row.duration_seconds,
    secureMode: row.secure_mode,
  }));

  const answerSheets = answerSheetsRows.map((row) => ({
    sessionId: row.session_id,
    studentId: row.student_id,
    submittedAt: row.submitted_at,
    answers: row.answers,
    results: row.results,
    totalScore: row.total_score,
    percentage: row.percentage,
    reviewAvailableAt: row.review_available_at ?? undefined,
  }));

  const users = usersRows.map((row) => ({
    id: row.id,
    email: row.email,
    username: row.username,
    role: row.role,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at ?? undefined,
    isActive: !!row.is_active,
    loginCount: Number(row.login_count) || 0,
  })) as User[];

  const loaded: DatabaseSchema = {
    questionBank,
    pastPapers,
    sessions,
    reviewOverrides,
    latestGeneratedQuestions,
    answerSheets,
    users,
  };

  if (!questionBank.length && !pastPapers.length) {
    const initial: DatabaseSchema = {
      questionBank: defaultPastPapers.flatMap((paper) => paper.questions),
      pastPapers: defaultPastPapers,
      sessions: [],
      reviewOverrides: [],
      latestGeneratedQuestions: [],
      answerSheets: [],
      users: [],
    };
    await saveDatabase(initial);
    return initial;
  }

  return loaded;
}

export async function saveDatabase(db: DatabaseSchema): Promise<void> {
  const mode = await detectStorageMode();
  if (mode === 'file') {
    await writeFileDatabase(db);
    return;
  }

  if (!pool) {
    throw new Error('Postgres pool is not available.');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`TRUNCATE questions, past_papers, sessions, review_overrides, latest_generated_questions, answer_sheets, users`);

    for (const question of db.questionBank) {
      await client.query(
        `INSERT INTO questions (id, subject, topic, type, difficulty, text, answer, marks) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [question.id, question.subject, question.topic, question.type, question.difficulty, question.text, question.answer, question.marks],
      );
    }

    for (const paper of db.pastPapers) {
      await client.query(
        `INSERT INTO past_papers (id, title, subject, topics, created_at, questions) VALUES ($1, $2, $3, $4, $5, $6)`,
        [paper.id, paper.title, paper.subject, paper.topics, paper.createdAt, JSON.stringify(paper.questions)],
      );
    }

    for (const session of db.sessions) {
      await client.query(
        `INSERT INTO sessions (id, student_id, questions, started_at, duration_seconds, secure_mode) VALUES ($1, $2, $3, $4, $5, $6)`,
        [session.id, session.studentId, JSON.stringify(session.questions), session.startedAt, session.durationSeconds, session.secureMode],
      );
    }

    for (const override of db.reviewOverrides) {
      await client.query(
        `INSERT INTO review_overrides (question_id, adjusted_score, teacher_reason) VALUES ($1, $2, $3)`,
        [override.questionId, override.adjustedScore, override.teacherReason],
      );
    }

    for (const question of db.latestGeneratedQuestions) {
      await client.query(
        `INSERT INTO latest_generated_questions (id, subject, topic, type, difficulty, text, answer, marks) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [question.id, question.subject, question.topic, question.type, question.difficulty, question.text, question.answer, question.marks],
      );
    }

    for (const sheet of db.answerSheets) {
      await client.query(
        `INSERT INTO answer_sheets (session_id, student_id, submitted_at, answers, results, total_score, percentage, review_available_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          sheet.sessionId,
          sheet.studentId,
          sheet.submittedAt,
          JSON.stringify(sheet.answers),
          JSON.stringify(sheet.results),
          sheet.totalScore,
          sheet.percentage,
          sheet.reviewAvailableAt ?? null,
        ],
      );
    }

    for (const user of db.users) {
      await client.query(
        `INSERT INTO users (id, email, username, role, password_hash, created_at, last_login_at, is_active, login_count)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          user.id,
          user.email,
          user.username,
          user.role,
          user.passwordHash,
          user.createdAt,
          user.lastLoginAt ?? null,
          user.isActive,
          user.loginCount,
        ],
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
