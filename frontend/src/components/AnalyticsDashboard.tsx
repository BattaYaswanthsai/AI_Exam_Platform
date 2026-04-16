import { useEffect, useState } from 'react';
import { api } from '../api';

export default function AnalyticsDashboard() {
  const [questionPerformance, setQuestionPerformance] = useState<Array<{ label: string; average: number }>>([]);
  const [topicPerformance, setTopicPerformance] = useState<Array<{ label: string; average: number }>>([]);
  const [authStats, setAuthStats] = useState<null | {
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
  }>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.getAnalytics(), api.getAuthStats()])
      .then(([analytics, stats]) => {
        setQuestionPerformance(analytics.questionPerformance);
        setTopicPerformance(analytics.topicPerformance);
        setAuthStats(stats);
      })
      .catch(() => {
        setError('Unable to load analytics data.');
      });
  }, []);

  return (
    <section className="card">
      <h1 className="page-heading">Analytics</h1>
      <p>View class-wide performance distribution per question and per topic.</p>
      {error && <p style={{ color: '#b91c1c' }}>{error}</p>}
      {authStats && (
        <div className="info-card" style={{ margin: '18px 0' }}>
          <strong>Users (Students / Teachers)</strong>
          <div className="form-grid grid-3" style={{ marginTop: 12 }}>
            <div className="preview-item">
              <strong>Registered</strong>
              <p style={{ margin: '8px 0 0' }}>
                Total: {authStats.totals.totalRegistered}
                <br />
                Students: {authStats.totals.studentsRegistered}
                <br />
                Teachers: {authStats.totals.teachersRegistered}
              </p>
            </div>
            <div className="preview-item">
              <strong>Logins</strong>
              <p style={{ margin: '8px 0 0' }}>
                Total: {authStats.totals.totalLogins}
                <br />
                Students: {authStats.totals.studentLogins}
                <br />
                Teachers: {authStats.totals.teacherLogins}
              </p>
            </div>
            <div className="preview-item">
              <strong>Active / Inactive</strong>
              <p style={{ margin: '8px 0 0' }}>
                Active: {authStats.totals.activeTotal} (S {authStats.totals.activeStudents} / T {authStats.totals.activeTeachers})
                <br />
                Inactive: {authStats.totals.inactiveTotal} (S {authStats.totals.inactiveStudents} / T {authStats.totals.inactiveTeachers})
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="analytics-grid">
        <div className="preview-item">
          <h2 className="section-title">Performance by question</h2>
          {questionPerformance.map((item) => (
            <div key={item.label} className="bar-row">
              <span>{item.label}</span>
              <div style={{ width: '70%' }}>
                <div className="bar-fill" style={{ width: `${item.average}%` }} />
              </div>
              <span>{item.average}%</span>
            </div>
          ))}
        </div>
        <div className="preview-item">
          <h2 className="section-title">Performance by topic</h2>
          {topicPerformance.map((item) => (
            <div key={item.label} className="bar-row">
              <span>{item.label}</span>
              <div style={{ width: '70%' }}>
                <div className="bar-fill" style={{ width: `${item.average}%` }} />
              </div>
              <span>{item.average}%</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
