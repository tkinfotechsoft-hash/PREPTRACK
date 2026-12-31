import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Play, FileCheck, Upload, Copy, Trash2, HelpCircle } from 'lucide-react';
import { testService } from '../../services/testService';
import { syllabusService } from '../../services/syllabusService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';

export const TestsPage: React.FC = () => {
  const { activeExaminationId } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [tests, setTests] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(tests, 10);
  const [testTypes, setTestTypes] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [filters, setFilters] = useState({ test_type: '', examination: activeExaminationId || '', status: '' });

  const [createOpen, setCreateOpen] = useState(false);
  const [questionModal, setQuestionModal] = useState<{ open: boolean; test?: any }>({ open: false });
  const [manualModal, setManualModal] = useState<{ open: boolean; test?: any }>({ open: false });

  const [testForm, setTestForm] = useState({
    name: '',
    test_type: '',
    examination: activeExaminationId || '',
    subject: '',
    test_date: new Date().toISOString().slice(0, 10),
    start_time: '10:00',
    duration_minutes: 60,
    maximum_marks: 100,
    total_questions: 50,
    marks_per_correct: 2,
    negative_marks: 0.66,
    pass_percentage: 40,
    test_mode: 'online_mcq',
    status: 'scheduled',
    description: '',
    instructions: '',
  });

  const [qForm, setQForm] = useState({
    question_text: '',
    option_a: '',
    option_b: '',
    option_c: '',
    option_d: '',
    correct_answer: 'A',
    explanation: '',
    difficulty: 'medium',
    marks: 2,
    negative_marks: 0.66,
  });
  const [qFile, setQFile] = useState<File | null>(null);
  const [qMsg, setQMsg] = useState('');

  const [manualForm, setManualForm] = useState({
    total_questions: 50,
    attempted_count: 45,
    correct_count: 35,
    incorrect_count: 10,
    unattempted_count: 5,
    marks_obtained: 63.4,
    maximum_marks: 100,
    time_taken_minutes: 55,
    difficulty: 'medium',
    performance_notes: '',
    weak_topics: '',
    improvement_areas: '',
  });
  const [manualErr, setManualErr] = useState('');

  const loadMasterData = async () => {
    const [ttList, exList] = await Promise.all([
      testService.getTestTypes({ is_active: true }),
      syllabusService.getExaminations(),
    ]);
    setTestTypes(ttList);
    setExams(exList);
    if (ttList.length > 0 && !testForm.test_type) {
      const first = ttList[0];
      setTestForm((f) => ({
        ...f,
        test_type: first.id,
        duration_minutes: first.default_duration_minutes,
        maximum_marks: first.default_total_marks,
        total_questions: first.default_question_count,
        negative_marks: first.default_negative_marking,
        pass_percentage: first.default_pass_percentage,
      }));
    }
    if (exList.length > 0 && !testForm.examination) {
      setTestForm((f) => ({ ...f, examination: exList[0].id }));
    }
  };

  const loadTests = async () => {
    const params: Record<string, string> = {};
    if (filters.test_type) params.test_type = filters.test_type;
    if (filters.examination) params.examination = filters.examination;
    if (filters.status) params.status = filters.status;
    const data = await testService.getTests(params);
    setTests(data);
  };

  useEffect(() => {
    loadMasterData();
  }, []);

  useEffect(() => {
    loadTests();
  }, [filters]);

  useEffect(() => {
    if (testForm.examination) {
      syllabusService.getSubjects(testForm.examination).then(setSubjects);
    }
  }, [testForm.examination]);

  const openCreateTest = async () => {
    // Mandatory: always fetch fresh active test types from GET /api/test-types/
    const freshTypes = await testService.getTestTypes({ is_active: true });
    setTestTypes(freshTypes);
    setCreateOpen(true);
  };

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    await testService.createTest({
      ...testForm,
      subject: testForm.subject || null,
      test_date: testForm.test_date || null,
      start_time: testForm.start_time || null,
    });
    toast.success('Test created.');
    setCreateOpen(false);
    loadTests();
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionModal.test) return;
    await testService.createQuestion({
      ...qForm,
      test: questionModal.test.id,
      examination: questionModal.test.examination,
      subject: questionModal.test.subject || null,
    });
    setQMsg('Question added!');
    toast.success('Question added to bank.');
    setQForm({ ...qForm, question_text: '', option_a: '', option_b: '', option_c: '', option_d: '', explanation: '' });
    loadTests();
  };

  const handleImportQuestions = async () => {
    if (!questionModal.test || !qFile) return;
    const res = await testService.importQuestions(questionModal.test.id, qFile);
    setQMsg(`Imported ${res.created_questions} questions.`);
    toast.success(`Imported ${res.created_questions} questions.`);
    setQFile(null);
    loadTests();
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualErr('');
    if (!manualModal.test) return;
    try {
      await testService.enterManualResult({ ...manualForm, test: manualModal.test.id });
      toast.success('Manual test result saved.');
      setManualModal({ open: false });
      loadTests();
    } catch (err: any) {
      const msg = err.response?.data?.details?.non_field_errors?.[0] || err.response?.data?.message || 'Validation failed.';
      setManualErr(msg);
      toast.error(msg);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Test Management</h1>
        </div>
        <button type="button" className="btn btn-primary btn-icon" onClick={openCreateTest} data-tooltip="Add Test" aria-label="Add Test">
          <Plus size={16} />
        </button>
      </div>

      <div className="glass-card p-card mb-16 flex-row">
        <select className="form-control" style={{ width: 'auto' }} value={filters.examination} onChange={(e) => setFilters({ ...filters, examination: e.target.value })}>
          <option value="">All Examinations</option>
          {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
        </select>
        <select className="form-control" style={{ width: 'auto' }} value={filters.test_type} onChange={(e) => setFilters({ ...filters, test_type: e.target.value })}>
          <option value="">All Test Types</option>
          {testTypes.map((tt) => <option key={tt.id} value={tt.id}>{tt.name}</option>)}
        </select>
        <select className="form-control" style={{ width: 'auto' }} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {tests.length === 0 ? (
        <EmptyState
          title="No Tests Created"
          description="Create an Online MCQ test or an Offline test. Make sure you have at least one active Test Type."
          action={<button type="button" className="btn btn-primary" onClick={openCreateTest}>Create Test</button>}
        />
      ) : (
        <>
          <div className="grid-2">
            {paginatedItems.map((t) => (
            <div key={t.id} className="glass-card p-card">
              <div className="flex-between mb-16">
                <span className="badge badge-violet">{t.test_type_name}</span>
                <div className="flex-row">
                  <span className="badge badge-info">{t.test_mode === 'online_mcq' ? 'Online MCQ' : 'Offline/Manual'}</span>
                  <StatusBadge status={t.status} />
                </div>
              </div>
              <h3 style={{ margin: '0 0 6px' }}>{t.name}</h3>
              <div className="text-muted text-sm" style={{ marginBottom: 14 }}>
                <div>{t.examination_name} {t.subject_name ? `• ${t.subject_name}` : ''}</div>
                <div>Date: <strong>{t.test_date || 'Unscheduled'}</strong> • Duration: <strong>{t.duration_minutes}m</strong></div>
                <div>Marks: <strong>{t.maximum_marks}</strong> • Questions Added: <strong>{t.question_count ?? 0}/{t.total_questions}</strong></div>
              </div>

              <div className="flex-row">
                {t.test_mode === 'online_mcq' && (
                  <>
                    <button
                      type="button"
                      className="btn btn-info btn-sm btn-icon"
                      data-tooltip="Manage Questions"
                      aria-label="Manage Questions"
                      onClick={() => {
                        setQMsg('');
                        setQForm((qf) => ({ ...qf, marks: t.marks_per_correct, negative_marks: t.negative_marks }));
                        setQuestionModal({ open: true, test: t });
                      }}
                    >
                      <HelpCircle size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-success btn-sm btn-icon"
                      data-tooltip="Start Online Test"
                      aria-label="Start Online Test"
                      disabled={(t.question_count ?? 0) === 0}
                      onClick={() => navigate(`/tests/${t.id}/attempt`)}
                    >
                      <Play size={14} />
                    </button>
                  </>
                )}
                {t.test_mode === 'manual_offline' && (
                  <button
                    type="button"
                    className="btn btn-purple btn-sm btn-icon"
                    data-tooltip="Enter Manual Result"
                    aria-label="Enter Manual Result"
                    onClick={() => {
                      setManualErr('');
                      setManualForm((mf) => ({ ...mf, total_questions: t.total_questions, maximum_marks: t.maximum_marks }));
                      setManualModal({ open: true, test: t });
                    }}
                  >
                    <FileCheck size={14} />
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-info btn-sm btn-icon"
                  data-tooltip="Duplicate Test"
                  aria-label="Duplicate Test"
                  onClick={async () => {
                    await testService.duplicateTest(t.id);
                    toast.success('Test duplicated.');
                    loadTests();
                  }}
                >
                  <Copy size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm btn-icon"
                  data-tooltip="Delete Test"
                  aria-label="Delete Test"
                  onClick={async () => {
                    const ok = await toast.confirm({
                      title: 'Delete Test',
                      message: `Delete "${t.name}"?`,
                      confirmText: 'Delete',
                      danger: true,
                    });
                    if (ok) {
                      await testService.deleteTest(t.id);
                      toast.success('Test deleted.');
                      loadTests();
                    }
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          </div>
          <PaginationBar
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </>
      )}

      {/* Create Test Modal */}
      <Modal open={createOpen} title="Add Test" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateTest}>
          <div className="form-group">
            <label className="form-label">Test Name *</label>
            <input className="form-control" required value={testForm.name} onChange={(e) => setTestForm({ ...testForm, name: e.target.value })} placeholder="e.g., Polity Full Mock #1" />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Test Type * (Dynamic)</label>
              <select
                className="form-control"
                required
                value={testForm.test_type}
                onChange={(e) => {
                  const tt = testTypes.find((x) => x.id === e.target.value);
                  setTestForm({
                    ...testForm,
                    test_type: e.target.value,
                    duration_minutes: tt ? tt.default_duration_minutes : testForm.duration_minutes,
                    maximum_marks: tt ? tt.default_total_marks : testForm.maximum_marks,
                    total_questions: tt ? tt.default_question_count : testForm.total_questions,
                    negative_marks: tt ? tt.default_negative_marking : testForm.negative_marks,
                    pass_percentage: tt ? tt.default_pass_percentage : testForm.pass_percentage,
                  });
                }}
              >
                <option value="">Select Test Type...</option>
                {testTypes.map((tt) => <option key={tt.id} value={tt.id}>{tt.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Test Mode *</label>
              <select className="form-control" value={testForm.test_mode} onChange={(e) => setTestForm({ ...testForm, test_mode: e.target.value })}>
                <option value="online_mcq">Online MCQ Test</option>
                <option value="manual_offline">Manual / Offline Test</option>
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Examination *</label>
              <select className="form-control" required value={testForm.examination} onChange={(e) => setTestForm({ ...testForm, examination: e.target.value })}>
                {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Subject</label>
              <select className="form-control" value={testForm.subject} onChange={(e) => setTestForm({ ...testForm, subject: e.target.value })}>
                <option value="">All / Full Syllabus</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Test Date</label>
              <input type="date" className="form-control" value={testForm.test_date} onChange={(e) => setTestForm({ ...testForm, test_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Duration (mins)</label>
              <input type="number" className="form-control" value={testForm.duration_minutes} onChange={(e) => setTestForm({ ...testForm, duration_minutes: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Total Questions</label>
              <input type="number" className="form-control" value={testForm.total_questions} onChange={(e) => setTestForm({ ...testForm, total_questions: Number(e.target.value) })} />
            </div>
          </div>

          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Max Marks</label>
              <input type="number" step="0.5" className="form-control" value={testForm.maximum_marks} onChange={(e) => setTestForm({ ...testForm, maximum_marks: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">+ Marks / Q</label>
              <input type="number" step="0.25" className="form-control" value={testForm.marks_per_correct} onChange={(e) => setTestForm({ ...testForm, marks_per_correct: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">- Negative / Q</label>
              <input type="number" step="0.01" className="form-control" value={testForm.negative_marks} onChange={(e) => setTestForm({ ...testForm, negative_marks: Number(e.target.value) })} />
            </div>
          </div>

          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Test</button>
          </div>
        </form>
      </Modal>

      {/* Question Bank Modal */}
      <Modal open={questionModal.open} title={`Questions: ${questionModal.test?.name || ''}`} onClose={() => setQuestionModal({ open: false })}>
        {qMsg && <div className="badge badge-success mb-16">{qMsg}</div>}
        <div className="glass-card p-card mb-16">
          <div className="form-label" style={{ marginBottom: 8 }}>Bulk Import Questions (.csv / .xlsx)</div>
          <div className="flex-row">
            <input type="file" accept=".csv,.xlsx" className="form-control" onChange={(e) => setQFile(e.target.files?.[0] || null)} />
            <button type="button" className="btn btn-secondary" onClick={handleImportQuestions} disabled={!qFile}>
              <Upload size={16} /> Import
            </button>
          </div>
        </div>

        <form onSubmit={handleAddQuestion}>
          <div className="form-group">
            <label className="form-label">Question Text *</label>
            <textarea className="form-control" required value={qForm.question_text} onChange={(e) => setQForm({ ...qForm, question_text: e.target.value })} />
          </div>
          <div className="grid-2">
            <div className="form-group"><label className="form-label">Option A *</label><input className="form-control" required value={qForm.option_a} onChange={(e) => setQForm({ ...qForm, option_a: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Option B *</label><input className="form-control" required value={qForm.option_b} onChange={(e) => setQForm({ ...qForm, option_b: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Option C *</label><input className="form-control" required value={qForm.option_c} onChange={(e) => setQForm({ ...qForm, option_c: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Option D *</label><input className="form-control" required value={qForm.option_d} onChange={(e) => setQForm({ ...qForm, option_d: e.target.value })} /></div>
          </div>
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Correct Answer</label>
              <select className="form-control" value={qForm.correct_answer} onChange={(e) => setQForm({ ...qForm, correct_answer: e.target.value })}>
                <option value="A">Option A</option>
                <option value="B">Option B</option>
                <option value="C">Option C</option>
                <option value="D">Option D</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Marks</label>
              <input type="number" step="0.25" className="form-control" value={qForm.marks} onChange={(e) => setQForm({ ...qForm, marks: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Negative Marks</label>
              <input type="number" step="0.01" className="form-control" value={qForm.negative_marks} onChange={(e) => setQForm({ ...qForm, negative_marks: Number(e.target.value) })} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Explanation</label>
            <textarea className="form-control" value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Add Question</button>
        </form>
      </Modal>

      {/* Manual Result Modal */}
      <Modal open={manualModal.open} title={`Enter Manual Result: ${manualModal.test?.name || ''}`} onClose={() => setManualModal({ open: false })}>
        <form onSubmit={handleManualSubmit}>
          {manualErr && <div className="badge badge-error mb-16">{manualErr}</div>}
          <div className="grid-3">
            <div className="form-group"><label className="form-label">Total Qs</label><input type="number" className="form-control" value={manualForm.total_questions} onChange={(e) => setManualForm({ ...manualForm, total_questions: Number(e.target.value) })} /></div>
            <div className="form-group"><label className="form-label">Attempted</label><input type="number" className="form-control" value={manualForm.attempted_count} onChange={(e) => setManualForm({ ...manualForm, attempted_count: Number(e.target.value) })} /></div>
            <div className="form-group"><label className="form-label">Unattempted</label><input type="number" className="form-control" value={manualForm.unattempted_count} onChange={(e) => setManualForm({ ...manualForm, unattempted_count: Number(e.target.value) })} /></div>
          </div>
          <div className="grid-2">
            <div className="form-group"><label className="form-label">Correct</label><input type="number" className="form-control" value={manualForm.correct_count} onChange={(e) => setManualForm({ ...manualForm, correct_count: Number(e.target.value) })} /></div>
            <div className="form-group"><label className="form-label">Incorrect</label><input type="number" className="form-control" value={manualForm.incorrect_count} onChange={(e) => setManualForm({ ...manualForm, incorrect_count: Number(e.target.value) })} /></div>
          </div>
          <div className="grid-3">
            <div className="form-group"><label className="form-label">Marks Obtained</label><input type="number" step="0.01" className="form-control" value={manualForm.marks_obtained} onChange={(e) => setManualForm({ ...manualForm, marks_obtained: Number(e.target.value) })} /></div>
            <div className="form-group"><label className="form-label">Maximum Marks</label><input type="number" step="0.01" className="form-control" value={manualForm.maximum_marks} onChange={(e) => setManualForm({ ...manualForm, maximum_marks: Number(e.target.value) })} /></div>
            <div className="form-group"><label className="form-label">Time Taken (m)</label><input type="number" className="form-control" value={manualForm.time_taken_minutes} onChange={(e) => setManualForm({ ...manualForm, time_taken_minutes: Number(e.target.value) })} /></div>
          </div>
          <div className="form-group"><label className="form-label">Weak Topics</label><input className="form-control" value={manualForm.weak_topics} onChange={(e) => setManualForm({ ...manualForm, weak_topics: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Performance Notes</label><textarea className="form-control" value={manualForm.performance_notes} onChange={(e) => setManualForm({ ...manualForm, performance_notes: e.target.value })} /></div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setManualModal({ open: false })}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Manual Result</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
