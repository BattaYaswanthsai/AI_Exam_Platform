import { useEffect, useMemo, useState } from 'react';
import { api, Question } from '../api';

const typeOrder: Record<Question['type'], number> = {
  'multiple-choice': 1,
  'short-answer': 2,
  essay: 3,
  coding: 4,
};

function typeTitle(type: Question['type']) {
  if (type === 'multiple-choice') return 'Section A: MCQ';
  if (type === 'coding') return 'Section B: Coding';
  if (type === 'essay') return 'Section C: Essay';
  return 'Section: Short Answer';
}

export default function PaperPreview() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    api.getLatestQuestions('teacher')
      .then((data) => {
        if (!data.questions.length) {
          setError('No generated questions found. Create an exam first.');
          return;
        }
        setQuestions(data.questions);
        setSelectedQuestionIds(data.questions.map((question) => question.id));
        setSelectedSubject(data.questions[0]?.subject ?? '');
        setSelectedTopic(data.questions[0]?.topic ?? '');
      })
      .catch(() => {
        setError('Unable to load preview from the backend.');
      })
      .finally(() => setLoading(false));
  }, []);

  const totalMarks = useMemo(() => questions.reduce((sum, item) => sum + item.marks, 0), [questions]);
  const subjects = useMemo(() => Array.from(new Set(questions.map((question) => question.subject))), [questions]);
  const topics = useMemo(
    () => Array.from(new Set(questions.filter((question) => !selectedSubject || question.subject === selectedSubject).map((question) => question.topic))),
    [questions, selectedSubject],
  );
  const filteredQuestions = useMemo(
    () => questions.filter((question) => (!selectedSubject || question.subject === selectedSubject) && (!selectedTopic || question.topic === selectedTopic)),
    [questions, selectedSubject, selectedTopic],
  );

  const groupedQuestions = useMemo(() => {
    const sorted = [...filteredQuestions].sort((a, b) => (typeOrder[a.type] ?? 99) - (typeOrder[b.type] ?? 99));
    const groups = new Map<Question['type'], Question[]>();
    for (const q of sorted) {
      if (!groups.has(q.type)) groups.set(q.type, []);
      groups.get(q.type)!.push(q);
    }
    return Array.from(groups.entries()).sort((a, b) => (typeOrder[a[0]] ?? 99) - (typeOrder[b[0]] ?? 99));
  }, [filteredQuestions]);

  function handleDragStart(index: number) {
    setDraggedIndex(index);
  }

  function handleDrop(index: number) {
    if (draggedIndex === null || draggedIndex === index) {
      return;
    }
    setQuestions((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(draggedIndex, 1);
      updated.splice(index, 0, moved);
      return updated;
    });
    setDraggedIndex(null);
  }

  function updateQuestion(id: string, data: Partial<Question>) {
    setQuestions((prev) => prev.map((item) => (item.id === id ? { ...item, ...data } : item)));
  }

  function toggleQuestionSelection(questionId: string) {
    setSelectedQuestionIds((current) =>
      current.includes(questionId) ? current.filter((id) => id !== questionId) : [...current, questionId],
    );
  }

  if (loading) {
    return (
      <section className="card">
        <h1 className="page-heading">Paper preview</h1>
        <p>Loading preview…</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card">
        <h1 className="page-heading">Paper preview</h1>
        <p style={{ color: '#b91c1c' }}>{error}</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h1 className="page-heading">Paper preview</h1>
      <p className="small-chip">Drag and drop to reorder the paper. Click edit to adjust wording or marks.</p>
      <div className="form-grid grid-2">
        <div>
          <label htmlFor="subject-filter">Subject</label>
          <select
            id="subject-filter"
            value={selectedSubject}
            onChange={(event) => {
              setSelectedSubject(event.target.value);
              setSelectedTopic('');
            }}
          >
            <option value="">All subjects</option>
            {subjects.map((subject) => (
              <option key={subject} value={subject}>{subject}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="topic-filter">Topic</label>
          <select id="topic-filter" value={selectedTopic} onChange={(event) => setSelectedTopic(event.target.value)}>
            <option value="">All topics</option>
            {topics.map((topic) => (
              <option key={topic} value={topic}>{topic}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="paper-sheet">
        <div className="paper-sheet-header">
          <div>
            <strong>{selectedSubject || questions[0]?.subject || 'Exam Paper'}</strong>
            <div className="paper-sheet-subtitle">{selectedTopic ? `Topic: ${selectedTopic}` : 'Generated question paper'}</div>
          </div>
          <div className="paper-sheet-marks">Total: {totalMarks} marks</div>
        </div>

        {groupedQuestions.map(([type, group]) => (
          <div key={type} className="paper-section">
            <div className="paper-section-title">{typeTitle(type)}</div>
            {group.map((question, localIndex) => {
              const isEditing = editingId === question.id;
              const globalIndex = filteredQuestions.findIndex((q) => q.id === question.id);
              return (
                <div
                  key={question.id}
                  className={`paper-question-row ${draggedIndex === globalIndex ? 'dragging' : ''}`}
                  draggable
                  onDragStart={() => handleDragStart(globalIndex)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => handleDrop(globalIndex)}
                >
                  <div className="paper-question-meta">
                    <span className="paper-qno">Q{localIndex + 1}</span>
                    <span className="small-chip">{question.marks} marks</span>
                    <label className="paper-include">
                      <input
                        type="checkbox"
                        checked={selectedQuestionIds.includes(question.id)}
                        onChange={() => toggleQuestionSelection(question.id)}
                      />{' '}
                      Include
                    </label>
                    <button type="button" className="secondary" onClick={() => setEditingId(isEditing ? null : question.id)}>
                      {isEditing ? 'Close' : 'Edit'}
                    </button>
                  </div>

                  {isEditing ? (
                    <div className="form-grid grid-2" style={{ marginTop: 10 }}>
                      <div>
                        <label htmlFor={`question-${question.id}`}>Text</label>
                        <textarea
                          id={`question-${question.id}`}
                          value={question.text}
                          onChange={(event) => updateQuestion(question.id, { text: event.target.value })}
                        />
                      </div>
                      <div>
                        <label htmlFor={`marks-${question.id}`}>Marks</label>
                        <input
                          id={`marks-${question.id}`}
                          type="number"
                          min={1}
                          value={question.marks}
                          onChange={(event) => updateQuestion(question.id, { marks: Number(event.target.value) })}
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="paper-question-text">{question.text}</div>
                      <div className="paper-question-answer">
                        <strong>Answer:</strong> {question.answer}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {status && <p className="small-chip">{status}</p>}
      <p>
        <strong>Total preview marks:</strong> {totalMarks}
      </p>

      <div className="inline-group">
        <button
          type="button"
          className="primary"
          onClick={async () => {
            if (!selectedQuestionIds.length) {
              setStatus('Select at least one question to publish.');
              return;
            }
            const first = questions.find((item) => item.id === selectedQuestionIds[0]);
            if (!first) return;
            await api.publishExam({
              title: `${first.subject} ${selectedTopic || first.topic} Published Exam`,
              subject: first.subject,
              topic: selectedTopic || first.topic,
              questionIds: selectedQuestionIds,
            });
            setStatus('Exam published successfully. Students can now access this paper.');
          }}
        >
          Publish exam for students
        </button>
      </div>
    </section>
  );
}
