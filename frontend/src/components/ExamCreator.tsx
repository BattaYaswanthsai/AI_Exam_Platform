import { useMemo, useState } from 'react';
import { api, GeneratePayload, QuestionType } from '../api';
import { useNavigate } from 'react-router-dom';

const subjectTopicMap: Record<string, string[]> = {
  Mathematics: ['Algebra', 'Geometry', 'Calculus', 'Probability', 'Statistics'],
  Physics: ['Mechanics', 'Electromagnetism', 'Thermodynamics', 'Waves', 'Optics'],
  Chemistry: ['Organic Chemistry', 'Inorganic Chemistry', 'Physical Chemistry', 'Biochemistry'],
  Biology: ['Genetics', 'Evolution', 'Ecology', 'Human Physiology', 'Cell Biology'],
  'Computer Science': ['Algorithms', 'Data Structures', 'Programming', 'Databases', 'Cybersecurity'],
};

const subjects = Object.keys(subjectTopicMap);

const questionTypeOptions: { label: string; value: QuestionType }[] = [
  { label: 'Multiple Choice Questions (MCQ)', value: 'multiple-choice' },
  { label: 'Essay Questions', value: 'essay' },
  { label: 'Coding Questions', value: 'coding' },
];

const initialConfig: GeneratePayload = {
  subject: subjects[0],
  topics: [subjectTopicMap[subjects[0]][0]],
  questionTypes: ['multiple-choice'],
  difficultySplit: { easy: 40, medium: 35, hard: 25 },
  totalMarks: 100,
};

export default function ExamCreator() {
  const [config, setConfig] = useState<GeneratePayload>(initialConfig);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [topicsOpen, setTopicsOpen] = useState(true);
  const [typesOpen, setTypesOpen] = useState(true);
  const navigate = useNavigate();

  const availableTopics = subjectTopicMap[config.subject] || [];
  const difficultyTotal = config.difficultySplit.easy + config.difficultySplit.medium + config.difficultySplit.hard;

  const summary = useMemo(() => {
    return `${config.subject} exam with ${config.topics.join(', ') || 'no topic selected'}, ${config.questionTypes
      .map((type) => questionTypeOptions.find((option) => option.value === type)?.label ?? type)
      .join(', ')}, ${config.difficultySplit.easy}% easy, ${config.difficultySplit.medium}% medium, ${config.difficultySplit.hard}% hard, total ${config.totalMarks} marks.`;
  }, [config]);

  function toggleTopic(topic: string) {
    setConfig((current) => {
      const topics = current.topics.includes(topic)
        ? current.topics.filter((item) => item !== topic)
        : [...current.topics, topic];
      return { ...current, topics };
    });
  }

  function selectQuestionType(type: QuestionType) {
    setConfig((current) => ({ ...current, questionTypes: [type] }));
  }

  return (
    <section className="card exam-creator-card">
      <div className="page-header">
        <div>
          <p className="eyebrow">Create exam paper</p>
          <h1 className="page-heading">📌 Exam Creation</h1>
          <p className="page-copy">Choose a subject, select topics, and define question types and difficulty distribution.</p>
        </div>
        <div className="status-chip">Student friendly design</div>
      </div>

      <div className="form-grid grid-2">
        <div className="field-card field-card-tall">
          <div className="field-header">
            <div>
              <label htmlFor="subject">Subject Selection</label>
              <p className="field-note">Pick a subject to update related topics dynamically.</p>
            </div>
            <span className="field-badge">Required</span>
          </div>
          <select
            id="subject"
            className="styled-select"
            value={config.subject}
            onChange={(event) => {
              const subject = event.target.value;
              const fallbackTopics = subjectTopicMap[subject] || [];
              setConfig({
                ...config,
                subject,
                topics: [fallbackTopics[0]],
              });
            }}
          >
            {subjects.map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
        </div>

        <div className="field-card field-card-tall">
          <div className="field-header">
            <div>
              <label htmlFor="total-marks">Total Marks</label>
              <p className="field-note">Set the exam weight. Example: 50, 100, 30.</p>
            </div>
            <span className="field-badge">Numeric</span>
          </div>
          <input
            id="total-marks"
            className="styled-input"
            type="number"
            min={0}
            value={config.totalMarks}
            onChange={(event) => setConfig({ ...config, totalMarks: Number(event.target.value) })}
          />
        </div>
      </div>

      <div className="form-grid grid-2">
        <div className="field-card field-card-tall">
          <div className="field-header">
            <div>
              <label htmlFor="topics">Topic Selection</label>
              <p className="field-note">Choose one or more topics from the current subject.</p>
            </div>
            <span className="field-badge">Multi-select</span>
          </div>
          <button
            type="button"
            className="accordion-trigger"
            onClick={() => setTopicsOpen((v) => !v)}
            aria-expanded={topicsOpen}
            aria-controls="topics-accordion"
          >
            <span>Topics</span>
            <span className={`accordion-arrow ${topicsOpen ? 'open' : ''}`} aria-hidden="true">▾</span>
          </button>
          <div id="topics-accordion" className={`accordion-body ${topicsOpen ? 'open' : ''}`}>
            <div id="topics" className="checkbox-grid">
              {availableTopics.map((topic) => (
                <label key={topic} className="checkbox-pill">
                  <input
                    type="checkbox"
                    checked={config.topics.includes(topic)}
                    onChange={() => toggleTopic(topic)}
                  />
                  <span>{topic}</span>
                </label>
              ))}
            </div>
            <div className="topic-chip-list">
              {config.topics.map((topic) => (
                <span key={topic} className="topic-chip">
                  {topic}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="field-card field-card-tall">
          <div className="field-header">
            <div>
              <label htmlFor="question-types">Question Type</label>
              <p className="field-note">Choose one format. (MCQ → only MCQ questions, Coding → only Coding, Essay → only Essay)</p>
            </div>
            <span className="field-badge">Single</span>
          </div>
          <button
            type="button"
            className="accordion-trigger"
            onClick={() => setTypesOpen((v) => !v)}
            aria-expanded={typesOpen}
            aria-controls="types-accordion"
          >
            <span>Question type</span>
            <span className={`accordion-arrow ${typesOpen ? 'open' : ''}`} aria-hidden="true">▾</span>
          </button>
          <div id="types-accordion" className={`accordion-body ${typesOpen ? 'open' : ''}`}>
            <div id="question-types" className="type-picker">
              {questionTypeOptions.map((option) => (
                <label key={option.value} className={`type-option ${config.questionTypes[0] === option.value ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="question-type"
                    checked={config.questionTypes[0] === option.value}
                    onChange={() => selectQuestionType(option.value)}
                  />
                  <span className="type-option-label">{option.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="section-card">
        <div className="section-heading">
          <div>
            <h2>Difficulty Split</h2>
            <p>Distribute the exam difficulty using dynamic percentages, ensuring it sums to 100%.</p>
          </div>
          <div className={`difficulty-badge ${difficultyTotal === 100 ? 'badge-ok' : 'badge-warning'}`}>
            {difficultyTotal}% total
          </div>
        </div>

        <div className="difficulty-grid">
          {(['easy', 'medium', 'hard'] as const).map((level) => (
            <div key={level} className="difficulty-card">
              <div className="difficulty-label">
                <span>{level.charAt(0).toUpperCase() + level.slice(1)}</span>
                <strong>{config.difficultySplit[level]}%</strong>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={config.difficultySplit[level]}
                onChange={(event) =>
                  setConfig({
                    ...config,
                    difficultySplit: {
                      ...config.difficultySplit,
                      [level]: Number(event.target.value),
                    },
                  })
                }
              />
            </div>
          ))}
        </div>
      </div>

      <div className="info-card">
        <strong>Configuration summary</strong>
        <p>{summary}</p>
      </div>

      <div className="inline-group">
        <button
          type="button"
          className="primary"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            setError('');
            try {
              await api.generateQuestions(config);
              navigate('/preview');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Failed to generate questions. Please try again.');
            } finally {
              setLoading(false);
            }
          }}
        >
          {loading ? 'Generating…' : 'Generate paper'}
        </button>
        <button type="button" className="secondary" onClick={() => setConfig(initialConfig)}>
          Reset question paper
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
    </section>
  );
}
