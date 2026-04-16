import { useEffect, useMemo, useState } from 'react';
import { api, ExamSession, EvaluationResult, StudentAnswer } from '../api';

const examDurationSeconds = 60 * 30;

export default function StudentExam({ studentId }: { studentId: string }) {
  const [session, setSession] = useState<ExamSession | null>(null);
  const [answers, setAnswers] = useState<StudentAnswer[]>([]);
  const [timeLeft, setTimeLeft] = useState(examDurationSeconds);
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState<EvaluationResult[] | null>(null);
  const [activeExamTitle, setActiveExamTitle] = useState('');
  const [reviewAvailableAt, setReviewAvailableAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getActiveExam()
      .then((active) => {
        if (!active.exam) {
          setError('No active exam published by teacher yet.');
          return;
        }
        setActiveExamTitle(active.exam.title);
        return api.createSession(studentId, examDurationSeconds);
      })
      .then((data) => {
        if (!data) return;
        setSession(data.session);
        setAnswers(data.session.questions.map((question) => ({ questionId: question.id, answer: '' })));
        setTimeLeft(data.session.durationSeconds);
      })
      .catch(() => {
        setError('Unable to create exam session.');
      })
      .finally(() => setLoading(false));
  }, [studentId]);

  useEffect(() => {
    if (!session) return undefined;
    const timer = setInterval(() => {
      setTimeLeft((current) => Math.max(current - 1, 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [session]);

  const formattedTime = useMemo(() => {
    const minutes = Math.floor(timeLeft / 60).toString().padStart(2, '0');
    const seconds = (timeLeft % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }, [timeLeft]);

  function updateAnswer(questionId: string, answer: string) {
    setAnswers((current) =>
      current.map((item) => (item.questionId === questionId ? { ...item, answer } : item)),
    );
  }

  if (loading) {
    return (
      <section className="card">
        <h1 className="page-heading">Student exam interface</h1>
        <p>Loading exam session…</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card">
        <h1 className="page-heading">Student exam interface</h1>
        <p style={{ color: '#b91c1c' }}>{error}</p>
      </section>
    );
  }

  if (!session) {
    return (
      <section className="card">
        <h1 className="page-heading">Student exam interface</h1>
        <p>No active exam session available.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="exam-header">
        <div>
          <h1 className="page-heading">Student exam interface</h1>
          <p className="exam-subtitle">{activeExamTitle}</p>
        </div>
        <div className="exam-meta">
          <span className="badge badge-lockdown" title="Secure exam mode enabled">
            Lockdown
          </span>
          <span className="badge badge-timer" title="Time remaining">
            {formattedTime}
          </span>
        </div>
      </div>

      {session.questions.map((question) => {
        const answer = answers.find((item) => item.questionId === question.id);
        return (
          <div key={question.id} className="preview-item">
            <div className="inline-group">
              <strong>{question.topic}</strong>
              <span className="small-chip">{question.type}</span>
              <span className="small-chip">{question.marks} marks</span>
            </div>
            <p>{question.text}</p>
            <label htmlFor={`answer-${question.id}`}>Answer</label>
            <textarea
              id={`answer-${question.id}`}
              className="answer-input"
              value={answer?.answer ?? ''}
              onChange={(event) => updateAnswer(question.id, event.target.value)}
            />
          </div>
        );
      })}
      <button
        type="button"
        className="primary"
        onClick={async () => {
          const evaluation = await api.evaluateAnswers(session.id, answers);
          setResults(evaluation.results);
          setReviewAvailableAt(evaluation.answerSheet.reviewAvailableAt ?? null);
          setSubmitted(true);
        }}
      >
        Submit exam
      </button>
      {submitted && results && (
        <div className="preview-item">
          <h2 className="section-title">Answer sheet with marks</h2>
          <p className="small-chip">Each question shows your submitted answer, score, and percentage.</p>
          <div className="preview-item">
            <strong>Total score:</strong> {results.reduce((sum, item) => sum + item.score, 0)} / {session.questions.reduce((sum, item) => sum + item.marks, 0)}
            <br />
            <strong>Percentage:</strong>{' '}
            {Math.round((results.reduce((sum, item) => sum + item.score, 0) / session.questions.reduce((sum, item) => sum + item.marks, 0)) * 100)}%
            {reviewAvailableAt && (
              <>
                <br />
                <strong>Teacher review unlock time:</strong> {new Date(reviewAvailableAt).toLocaleString()}
              </>
            )}
          </div>
          {session.questions.map((question) => {
            const answer = answers.find((item) => item.questionId === question.id);
            const result = results.find((item) => item.questionId === question.id);
            return (
              <div key={question.id} className="preview-item">
                <div className="inline-group">
                  <strong>{question.subject} / {question.topic}</strong>
                  <span className="small-chip">{question.type}</span>
                  <span className="small-chip">{result?.score ?? 0} / {question.marks}</span>
                </div>
                <p>{question.text}</p>
                <p><strong>Your answer:</strong> {answer?.answer || '(No answer provided)'}</p>
                <p><strong>Correct answer:</strong> {question.answer || '(Not available)'}</p>
                <p><strong>Evaluator note:</strong> {result?.justification}</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
