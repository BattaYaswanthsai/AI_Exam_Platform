import { useEffect, useState } from 'react';
import { api } from '../api';

export default function AutoEvaluation({ studentId, viewerRole }: { studentId: string; viewerRole: 'teacher' | 'student' }) {
  const [selectedStudentId, setSelectedStudentId] = useState(studentId);
  const [knownStudents, setKnownStudents] = useState<string[]>([]);
  const [completedExams, setCompletedExams] = useState<Array<{
    sessionId: string;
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
  }>>([]);
  const [overall, setOverall] = useState({ totalExams: 0, averagePercentage: 0 });
  const [cgpa, setCgpa] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadDashboard(targetStudentId: string) {
    setLoading(true);
    setError('');
    return api.getCompletedExams(targetStudentId)
      .then((data) => {
        setCompletedExams(data.completedExams);
        setOverall(data.overall);
        setCgpa(Number((data.overall.averagePercentage / 9.5).toFixed(2)));
        if (!data.completedExams.length) {
          setError('No completed exams found yet. Submit an exam first.');
        }
      })
      .catch(() => {
        setError('Unable to fetch student results dashboard.');
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    if (viewerRole === 'teacher') {
      api.getCompletedExamSummary()
        .then((summary) => {
          const studentIds = Array.from(new Set(summary.completedExams.map((exam) => exam.studentId)));
          setKnownStudents(studentIds);
          const fallback = studentIds[0] || studentId;
          setSelectedStudentId(fallback);
          return loadDashboard(fallback);
        })
        .catch(() => {
          setError('Unable to load students summary.');
          setLoading(false);
        });
      return;
    }
    loadDashboard(studentId);
  }, [studentId]);

  return (
    <section className="card">
      <h1 className="page-heading">Student Results & Review Dashboard</h1>
      <p>View exam results, CGPA, answer-sheet details, and teacher review updates.</p>
      {viewerRole === 'teacher' && (
        <div className="form-grid grid-2">
          <div>
            <label htmlFor="student-results-filter">Select student</label>
            <select
              id="student-results-filter"
              value={selectedStudentId}
              onChange={(event) => setSelectedStudentId(event.target.value)}
            >
              {knownStudents.map((id) => (
                <option key={id} value={id}>{id}</option>
              ))}
            </select>
          </div>
          <div className="inline-group">
            <button type="button" className="primary" onClick={() => loadDashboard(selectedStudentId)}>
              Load student results
            </button>
          </div>
        </div>
      )}
      <div className="form-grid grid-2">
        <div>
          <div className="section-title">Total exams completed</div>
          <p>{overall.totalExams}</p>
        </div>
        <div>
          <div className="section-title">Overall average</div>
          <p>{overall.averagePercentage}%</p>
        </div>
        <div>
          <div className="section-title">CGPA</div>
          <p>{cgpa}</p>
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}
      {loading && <p>Loading results...</p>}

      {completedExams.map((exam) => (
        <div key={exam.sessionId} className="preview-item">
          <div className="inline-group">
            <strong>Session {exam.sessionId.slice(0, 8)}</strong>
            <span className="small-chip">{exam.totalScore} / {exam.totalMax}</span>
            <span className="small-chip">{exam.percentage}%</span>
          </div>
          <p>Submitted at: {new Date(exam.submittedAt).toLocaleString()}</p>
          {!exam.reviewVisible ? (
            <p>
              Teacher review pending. It will appear after{' '}
              {exam.reviewAvailableAt ? new Date(exam.reviewAvailableAt).toLocaleString() : 'scheduled delay'}.
            </p>
          ) : (
            exam.reviewedItems.map((item) => (
              <div key={`${exam.sessionId}-${item.questionId}`} className="preview-item">
                <div className="inline-group">
                  <strong>Question {item.questionId}</strong>
                  <span className="small-chip">AI: {item.aiScore}/{item.maxScore}</span>
                  <span className="small-chip">Teacher: {item.teacherScore ?? item.aiScore}/{item.maxScore}</span>
                </div>
                <p><strong>Question:</strong> {item.questionText || 'Question text unavailable.'}</p>
                <p><strong>Student answer sheet:</strong> {item.submittedAnswer || 'No answer provided.'}</p>
                <p><strong>Expected answer:</strong> {item.correctAnswer || 'Not available.'}</p>
                <p>{item.teacherReason || 'No manual comment added by teacher.'}</p>
              </div>
            ))
          )}
        </div>
      ))}
    </section>
  );
}
