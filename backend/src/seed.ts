import { v4 as uuidv4 } from 'uuid';
import { loadDatabase, saveDatabase } from './db';
import { PastPaper, Question } from './types';

const randomQuestionBlueprints = [
  {
    subject: 'Mathematics',
    topic: 'Algebra',
    type: 'multiple-choice',
    difficulty: 'easy',
    text: 'Solve for y: 3y - 6 = 15.',
    answer: 'y = 7',
    marks: 3,
  },
  {
    subject: 'Mathematics',
    topic: 'Calculus',
    type: 'short-answer',
    difficulty: 'medium',
    text: 'Differentiate f(x) = 4x^3 - 5x.',
    answer: 'f\'(x) = 12x^2 - 5',
    marks: 6,
  },
  {
    subject: 'Physics',
    topic: 'Mechanics',
    type: 'short-answer',
    difficulty: 'medium',
    text: 'State Newton\'s second law and identify all variables.',
    answer: 'F = ma, where F is net force, m is mass, and a is acceleration.',
    marks: 6,
  },
  {
    subject: 'Physics',
    topic: 'Waves',
    type: 'essay',
    difficulty: 'hard',
    text: 'Explain how frequency and wavelength are related in wave motion.',
    answer: 'For a fixed wave speed, frequency increases when wavelength decreases because v = f lambda.',
    marks: 10,
  },
  {
    subject: 'Chemistry',
    topic: 'Organic Chemistry',
    type: 'multiple-choice',
    difficulty: 'easy',
    text: 'Which functional group is found in alcohols?',
    answer: 'Hydroxyl (-OH)',
    marks: 3,
  },
  {
    subject: 'Chemistry',
    topic: 'Physical Chemistry',
    type: 'short-answer',
    difficulty: 'medium',
    text: 'What does Le Chatelier\'s principle predict for a disturbed equilibrium?',
    answer: 'The system shifts in the direction that counteracts the disturbance.',
    marks: 6,
  },
  {
    subject: 'Biology',
    topic: 'Genetics',
    type: 'short-answer',
    difficulty: 'medium',
    text: 'Differentiate genotype and phenotype in one example.',
    answer: 'Genotype is genetic makeup; phenotype is the expressed trait, such as TT leading to tall plants.',
    marks: 6,
  },
  {
    subject: 'Biology',
    topic: 'Cell Biology',
    type: 'essay',
    difficulty: 'hard',
    text: 'Describe the role of mitochondria in ATP production.',
    answer: 'Mitochondria produce ATP through aerobic respiration, especially oxidative phosphorylation.',
    marks: 10,
  },
  {
    subject: 'Computer Science',
    topic: 'Algorithms',
    type: 'multiple-choice',
    difficulty: 'easy',
    text: 'What is the average time complexity of binary search?',
    answer: 'O(log n)',
    marks: 3,
  },
  {
    subject: 'Computer Science',
    topic: 'Programming',
    type: 'coding',
    difficulty: 'medium',
    text: 'Write a function that reverses a string in JavaScript.',
    answer: 'const reverse = (s) => s.split(\'\').reverse().join(\'\');',
    marks: 8,
  },
  {
    subject: 'Computer Science',
    topic: 'Databases',
    type: 'short-answer',
    difficulty: 'medium',
    text: 'What is a primary key in SQL tables?',
    answer: 'A primary key uniquely identifies each row and cannot be null.',
    marks: 5,
  },
  {
    subject: 'Mathematics',
    topic: 'Probability',
    type: 'multiple-choice',
    difficulty: 'easy',
    text: 'A fair die is rolled once. What is P(rolling an even number)?',
    answer: '1/2',
    marks: 3,
  },
] as const;

function shuffled<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}

function buildRandomQuestions(total = 20): Question[] {
  const selected = Array.from({ length: total }, (_, index) => {
    const base = randomQuestionBlueprints[index % randomQuestionBlueprints.length];
    return {
      id: `sample-random-q${index + 1}`,
      subject: base.subject,
      topic: base.topic,
      type: base.type,
      difficulty: base.difficulty,
      text: base.text,
      answer: base.answer,
      marks: base.marks,
    } as Question;
  });
  return shuffled(selected);
}

function buildRandomPastPapers(questionPool: Question[]): PastPaper[] {
  const groupedBySubject = questionPool.reduce<Record<string, Question[]>>((acc, question) => {
    if (!acc[question.subject]) acc[question.subject] = [];
    acc[question.subject].push(question);
    return acc;
  }, {});

  return Object.entries(groupedBySubject).map(([subject, questions], index) => ({
    id: `sample-${String(index + 1).padStart(3, '0')}`,
    title: `${subject} Random Practice Paper`,
    subject,
    topics: Array.from(new Set(questions.map((question) => question.topic))),
    createdAt: new Date().toISOString().slice(0, 10),
    questions: questions.slice(0, Math.min(5, questions.length)),
  }));
}

async function main() {
  await loadDatabase();

  const sampleQuestions = buildRandomQuestions(20).map((question) => ({
    ...question,
    id: question.id || uuidv4(),
  }));
  const samplePastPapers = buildRandomPastPapers(sampleQuestions);

  const initial = {
    questionBank: sampleQuestions,
    pastPapers: samplePastPapers,
    sessions: [],
    reviewOverrides: [],
    latestGeneratedQuestions: [],
    answerSheets: [],
    users: [],
  };

  await saveDatabase(initial);
  console.log('Sample dataset imported successfully.');
}

main().catch((error) => {
  console.error('Failed to import sample dataset:', error);
  process.exit(1);
});
