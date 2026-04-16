import { useEffect, useState } from 'react';
import { api, PastPaper } from '../api';

export default function PastPapersLibrary() {
  const [availablePapers, setAvailablePapers] = useState<PastPaper[]>([]);
  const [completionSummary, setCompletionSummary] = useState({ totalExams: 0, completionRate: 0 });
  const [completedExams, setCompletedExams] = useState<Array<{ sessionId: string; studentId: string; totalScore: number; totalMax: number; percentage: number }>>([]);
  const [selectedOne, setSelectedOne] = useState('');
  const [selectedTwo, setSelectedTwo] = useState('');
  const [overlapScore, setOverlapScore] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getPastPapers()
      .then((data) => {
        setAvailablePapers(data.pastPapers);
        if (data.pastPapers.length >= 2) {
          setSelectedOne(data.pastPapers[0].id);
          setSelectedTwo(data.pastPapers[1].id);
        }
      })
      .catch(() => {
        setError('Unable to load past papers from the backend.');
      });
    api.getCompletedExamSummary()
      .then((data) => {
        setCompletionSummary(data.overall);
        setCompletedExams(data.completedExams);
      })
      .catch(() => {
        setError('Unable to load completed exam summary.');
      });
  }, []);

  useEffect(() => {
    if (!selectedOne || !selectedTwo || selectedOne === selectedTwo) {
      setOverlapScore(0);
      return;
    }
    api.comparePapers(selectedOne, selectedTwo)
      .then((data) => {
        setOverlapScore(data.overlap);
      })
      .catch(() => {
        setOverlapScore(0);
      });
  }, [selectedOne, selectedTwo]);

  return (
    <section className="card">
      <h1 className="page-heading">Past paper library</h1>
      <p>Browse previous exam papers and compare overlap or similarity across topics.</p>
      <div className="form-grid grid-2">
        <div>
          <label htmlFor="paper-one">Select paper one</label>
          <select id="paper-one" value={selectedOne} onChange={(event) => setSelectedOne(event.target.value)}>
            {availablePapers.map((paper) => (
              <option key={paper.id} value={paper.id}>
                {paper.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="paper-two">Select paper two</label>
          <select id="paper-two" value={selectedTwo} onChange={(event) => setSelectedTwo(event.target.value)}>
            {availablePapers.map((paper) => (
              <option key={paper.id} value={paper.id}>
                {paper.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="warning-card preview-item">
        <strong>Similarity score</strong>
        <p>{overlapScore}% overlap in topic coverage between the two selected papers.</p>
      </div>
      <div className="info-card">
        <strong>Last exam completion overview</strong>
        <p>Total submitted exams: {completionSummary.totalExams}</p>
        <p>Completion rate: {completionSummary.completionRate}%</p>
      </div>

      <div className="section-title">Library</div>
      {availablePapers.map((paper) => (
        <div key={paper.id} className="library-item">
          <div className="inline-group">
            <strong>{paper.title}</strong>
            <span className="small-chip">{paper.createdAt}</span>
          </div>
          <p>
            Subject: {paper.subject} | Topics: {paper.topics.join(', ')}
          </p>
          <button type="button" className="secondary">
            Review paper
          </button>
          {!!paper.questions?.length && (
            <div className="preview-item" style={{ marginTop: 12 }}>
              <strong>Questions & Answers</strong>
              {paper.questions.slice(0, 10).map((question, index) => (
                <div key={question.id} className="preview-item">
                  <p><strong>Q{index + 1} ({question.type}):</strong> {question.text}</p>
                  <p><strong>Answer:</strong> {question.answer}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {!!completedExams.length && <div className="section-title">Submitted exam records</div>}
      {completedExams.map((exam) => (
        <div key={exam.sessionId} className="library-item">
          <div className="inline-group">
            <strong>Session {exam.sessionId.slice(0, 8)}</strong>
            <span className="small-chip">{exam.studentId}</span>
            <span className="small-chip">{exam.totalScore}/{exam.totalMax}</span>
            <span className="small-chip">{exam.percentage}%</span>
          </div>
        </div>
      ))}
    </section>
  );
}
