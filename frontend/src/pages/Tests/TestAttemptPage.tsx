import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, Flag, ChevronLeft, ChevronRight, CheckCircle2, Grid } from 'lucide-react';
import { testService } from '../../services/testService';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';

export const TestAttemptPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, { selected_option: string | null; is_marked_for_review: boolean }>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    testService
      .startTest(id)
      .then((data) => {
        setQuestions(data.questions || []);
        const ansMap: Record<string, { selected_option: string | null; is_marked_for_review: boolean }> = {};
        (data.attempt?.answers || []).forEach((a: any) => {
          ansMap[a.question] = { selected_option: a.selected_option, is_marked_for_review: a.is_marked_for_review };
        });
        setAnswers(ansMap);
        const exp = new Date(data.attempt.expires_at).getTime();
        const srv = new Date(data.server_time).getTime();
        setSecondsLeft(Math.max(0, Math.floor((exp - srv) / 1000)));
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (auto = false) => {
    if (!id) return;
    if (!auto) {
      const ok = await toast.confirm({
        title: 'Submit Test',
        message: 'Are you sure you want to submit your test? You cannot change answers after submission.',
        confirmText: 'Submit Test',
      });
      if (!ok) return;
    }
    const res = await testService.submitTest(id);
    toast.success(auto ? 'Time expired — test auto-submitted.' : 'Test submitted successfully!');
    setResult(res);
  };

  useEffect(() => {
    if (loading || result || questions.length === 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, result, questions.length]);

  const selectOption = async (questionId: string, opt: string | null) => {
    if (!id) return;
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { selected_option: opt, is_marked_for_review: prev[questionId]?.is_marked_for_review || false },
    }));
    await testService.saveAnswer(id, { question: questionId, selected_option: opt });
  };

  const toggleReview = async (questionId: string) => {
    if (!id) return;
    const next = !(answers[questionId]?.is_marked_for_review || false);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { selected_option: prev[questionId]?.selected_option || null, is_marked_for_review: next },
    }));
    await testService.saveAnswer(id, { question: questionId, is_marked_for_review: next });
  };

  if (loading) return <div className="glass-card p-card">Starting test session...</div>;

  if (result) {
    return (
      <div className="glass-card p-card" style={{ maxWidth: 680, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <CheckCircle2 size={46} color="#10b981" />
          <h2 style={{ margin: '10px 0 4px' }}>Test Submitted!</h2>
          <p className="text-muted text-sm">{result.test_name}</p>
        </div>
        <div className="grid-2 mb-16">
          <div className="glass-card p-card"><div>Score</div><strong style={{ fontSize: '1.4rem' }}>{result.marks_obtained} / {result.maximum_marks} ({result.score_percentage}%)</strong></div>
          <div className="glass-card p-card"><div>Accuracy</div><strong style={{ fontSize: '1.4rem' }}>{result.accuracy_percentage}%</strong></div>
          <div className="glass-card p-card"><div>Correct / Incorrect</div><strong>{result.correct_count} / {result.incorrect_count}</strong></div>
          <div className="glass-card p-card"><div>Unattempted / Time</div><strong>{result.unattempted_count} / {result.time_taken_minutes}m</strong></div>
        </div>
        <div className="flex-row" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/test-history')}>
            View Test History & Analytics
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/tests')}>
            Back to Tests
          </button>
        </div>
      </div>
    );
  }

  const q = questions[currentIdx];
  const attemptedCount = Object.values(answers).filter((a) => a.selected_option).length;
  const unattemptedCount = questions.length - attemptedCount;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div>
      {/* Sticky Top Bar */}
      <div className="glass-card p-card mb-16 flex-between">
        <div className="flex-row">
          <span className="badge badge-violet">Q {currentIdx + 1} / {questions.length}</span>
          <span className="badge badge-success">Attempted: {attemptedCount}</span>
          <span className="badge badge-muted">Left: {unattemptedCount}</span>
        </div>
        <div className="flex-row">
          <span className={`badge ${secondsLeft < 120 ? 'badge-error' : 'badge-info'}`} style={{ fontSize: '0.9rem', padding: '6px 12px' }}>
            <Clock size={15} /> {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPaletteOpen((o) => !o)}>
            <Grid size={16} /> Palette
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSubmit(false)}>
            Submit Test
          </button>
        </div>
      </div>

      {paletteOpen && (
        <div className="glass-card p-card mb-16 flex-row">
          {questions.map((item, idx) => {
            const ans = answers[item.id];
            const bg = ans?.is_marked_for_review
              ? 'rgba(245, 158, 11, 0.25)'
              : ans?.selected_option
              ? 'rgba(16, 185, 129, 0.25)'
              : 'var(--glass-bg-elevated)';
            return (
              <button
                key={item.id}
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ minWidth: 44, background: bg, borderColor: idx === currentIdx ? 'var(--cyan)' : undefined }}
                onClick={() => {
                  setCurrentIdx(idx);
                  setPaletteOpen(false);
                }}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      )}

      {q && (
        <div className="glass-card p-card">
          <div className="flex-between mb-16">
            <span className="text-muted text-sm">Marks: +{q.marks} | Negative: -{q.negative_marks}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleReview(q.id)}>
              <Flag size={14} color={answers[q.id]?.is_marked_for_review ? '#f59e0b' : undefined} />
              {answers[q.id]?.is_marked_for_review ? 'Marked' : 'Mark for Review'}
            </button>
          </div>

          <h3 style={{ margin: '0 0 18px', lineHeight: 1.5 }}>{q.question_text}</h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
            {(['A', 'B', 'C', 'D'] as const).map((opt) => {
              const text = q[`option_${opt.toLowerCase()}`];
              const selected = answers[q.id]?.selected_option === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => selectOption(q.id, opt)}
                  className="glass-card"
                  style={{
                    minHeight: 52,
                    padding: '12px 16px',
                    textAlign: 'left',
                    color: 'inherit',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    borderColor: selected ? 'var(--cyan)' : 'var(--glass-border)',
                    background: selected ? 'rgba(6, 182, 212, 0.16)' : undefined,
                  }}
                >
                  <span className={`badge ${selected ? 'badge-info' : 'badge-muted'}`}>{opt}</span>
                  <span>{text}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-between">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft size={16} /> Previous
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => selectOption(q.id, null)}>
              Clear
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={currentIdx === questions.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
