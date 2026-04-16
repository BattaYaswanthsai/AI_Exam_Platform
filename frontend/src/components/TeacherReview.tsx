import { useEffect, useState } from 'react';
import { api, ReviewOverride } from '../api';

export default function TeacherReview() {
  const [reviewPayload, setReviewPayload] = useState<Array<{ sessionId: string; studentId: string; questionId: string; prompt: string; studentAnswer: string; aiScore: number; maxScore: number }>>([]);
  const [overrides, setOverrides] = useState<ReviewOverride[]>([]);
  const [status, setStatus] = useState('');

  useEffect(() => {
    api.getTeacherReviewQueue()
      .then((data) => {
        const defaultReasons = [
          'Nice structure and reasoning in the response.',
          'The student captured the main ideas accurately.',
          'A stronger example would make this answer even better.',
          'The answer is on the right track but needs more depth.',
          'Excellent clarity and focus for this question.',
        ];
        const randomReason = () => defaultReasons[Math.floor(Math.random() * defaultReasons.length)];

        setReviewPayload(data.reviewQueue);
        setOverrides(
          data.reviewOverrides.length
            ? data.reviewOverrides
            : data.reviewQueue.map((question) => ({
                questionId: question.questionId,
                sessionId: question.sessionId,
                studentId: question.studentId,
                adjustedScore: question.aiScore,
                teacherReason: randomReason(),
              })),
        );
      })
      .catch(() => {
        setStatus('Unable to load review assignments.');
      });
  }, []);

  function updateOverride(sessionId: string, questionId: string, field: keyof ReviewOverride, value: string | number) {
    setOverrides((current) =>
      current.map((override) =>
        override.questionId === questionId && override.sessionId === sessionId ? { ...override, [field]: value } : override,
      ),
    );
  }

  async function submitOverride(sessionId: string, questionId: string) {
    const override = overrides.find((item) => item.questionId === questionId && item.sessionId === sessionId);
    if (!override) return;
    try {
      await api.submitReview(override);
      setStatus('Review override saved successfully.');
    } catch {
      setStatus('Failed to save the review override.');
    }
  }

  return (
    <section className="card">
      <h1 className="page-heading">Teacher review</h1>
      <p>Override AI scores for subjective answers and provide a reason for the update.</p>
      {status && <p style={{ color: '#1e3a8a' }}>{status}</p>}
      {reviewPayload.map((question) => {
        const override = overrides.find((item) => item.questionId === question.questionId && item.sessionId === question.sessionId);
        return (
          <div key={question.questionId} className="review-row">
            <div className="inline-group">
              <strong>Question {question.questionId.toUpperCase()}</strong>
              <span className="small-chip">AI score: {question.aiScore}/{question.maxScore}</span>
              <span className="small-chip">Student: {question.studentId}</span>
            </div>
            <p>{question.prompt}</p>
            <p><strong>Student answer:</strong> {question.studentAnswer || 'No answer submitted.'}</p>
            <div className="form-grid grid-2">
              <div>
                <label>Adjusted score</label>
                <input
                  type="number"
                  min={0}
                  max={question.maxScore}
                  value={override?.adjustedScore ?? question.aiScore}
                  onChange={(event) => updateOverride(question.sessionId, question.questionId, 'adjustedScore', Number(event.target.value))}
                />
              </div>
              <div>
                <label>Reason for override</label>
                <textarea
                  value={override?.teacherReason ?? ''}
                  onChange={(event) => updateOverride(question.sessionId, question.questionId, 'teacherReason', event.target.value)}
                />
              </div>
            </div>
            <button type="button" className="primary" onClick={() => submitOverride(question.sessionId, question.questionId)}>
              Submit review
            </button>
          </div>
        );
      })}
    </section>
  );
}
