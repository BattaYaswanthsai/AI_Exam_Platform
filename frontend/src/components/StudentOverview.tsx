import { useEffect, useState } from 'react';
import { api } from '../api';

export default function StudentOverview({ studentId, viewerRole }: { studentId: string; viewerRole: 'teacher' | 'student' }) {
  const [totalExams, setTotalExams] = useState(0);
  const [averagePercentage, setAveragePercentage] = useState(0);
  const [cgpa, setCgpa] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (viewerRole === 'teacher') {
      api.getCompletedExamSummary()
        .then((data) => {
          setTotalExams(data.overall.totalExams);
          const avg =
            data.completedExams.length
              ? Math.round(data.completedExams.reduce((sum, exam) => sum + exam.percentage, 0) / data.completedExams.length)
              : 0;
          setAveragePercentage(avg);
          setCgpa(Number((avg / 9.5).toFixed(2)));
        })
        .catch(() => setError('Unable to load student overview.'));
      return;
    }

    api.getCompletedExams(studentId)
      .then((data) => {
        setTotalExams(data.overall.totalExams);
        setAveragePercentage(data.overall.averagePercentage);
        setCgpa(Number((data.overall.averagePercentage / 9.5).toFixed(2)));
      })
      .catch(() => setError('Unable to load student overview.'));
  }, [studentId, viewerRole]);

  return (
    <section className="card">
      <h1 className="page-heading">Student Overview</h1>
      <p>Performance snapshot including submissions, percentage average, and CGPA.</p>
      {error && <p className="error-text">{error}</p>}
      <div className="form-grid grid-3">
        <div className="preview-item">
          <strong>Total Exams</strong>
          <p>{totalExams}</p>
        </div>
        <div className="preview-item">
          <strong>Average Percentage</strong>
          <p>{averagePercentage}%</p>
        </div>
        <div className="preview-item">
          <strong>CGPA</strong>
          <p>{cgpa}</p>
        </div>
      </div>
    </section>
  );
}
