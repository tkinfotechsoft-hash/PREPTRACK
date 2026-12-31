import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { studyService } from '../../services/studyService';
import { syllabusService } from '../../services/syllabusService';
import { useAuth } from '../../contexts/AuthContext';
import { useOffline } from '../../contexts/OfflineContext';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';
import { StatusBadge } from '../../components/common/StatusBadge';

export const DailyProgressPage: React.FC = () => {
  const { activeExaminationId } = useAuth();
  const { isOnline, queueProgressUpdate } = useOffline();
  const toast = useToast();

  const [subtopics, setSubtopics] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(logs, 10);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({
    sub_topic: '',
    completion_percentage: 50,
    actual_duration_minutes: 60,
    status: 'in_progress',
    difficulty_experienced: 'medium',
    study_date: new Date().toISOString().slice(0, 10),
    notes: '',
    is_manual_correction: false,
    correction_reason: '',
  });

  const loadData = async () => {
    const [subs, logList] = await Promise.all([
      syllabusService.getSubTopics(activeExaminationId ? { main_topic__subject__examination: activeExaminationId } : undefined),
      studyService.getStudyLogs(),
    ]);
    setSubtopics(subs);
    setLogs(logList);
    if (!form.sub_topic && subs.length > 0) {
      setForm((f) => ({ ...f, sub_topic: subs[0].id }));
    }
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, [activeExaminationId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    if (!isOnline) {
      queueProgressUpdate(form);
      const offlineMsg = 'Offline: Progress update queued safely and will sync when online.';
      setMessage(offlineMsg);
      toast.warning(offlineMsg);
      return;
    }
    const res = await studyService.updateProgress(form);
    const okMsg =
      `Saved! Overall Exam Progress: ${res.overall_progress?.percentage ?? 0}%` +
      (res.revisions_generated > 0 ? ` • ${res.revisions_generated} revision reminders scheduled.` : '');
    setMessage(okMsg);
    toast.success(okMsg);
    loadData();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Daily Progress Monitoring</h1>
        </div>
      </div>

      <div className="grid-2">
        <div className="glass-card p-card">
          <h3 style={{ margin: '0 0 14px' }}>Log Study Session & Progress</h3>
          {message && <div className="badge badge-success mb-16" style={{ padding: 10, width: '100%' }}>{message}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Topic (Subtopic) *</label>
              <select className="form-control" required value={form.sub_topic} onChange={(e) => setForm({ ...form, sub_topic: e.target.value })}>
                <option value="">Select subtopic...</option>
                {subtopics.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.subject_name} → {st.title} ({st.completion_percentage}%)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Study Status</label>
                <select
                  className="form-control"
                  value={form.status}
                  onChange={(e) => {
                    const st = e.target.value;
                    setForm({
                      ...form,
                      status: st,
                      completion_percentage: st === 'completed' || st === 'needs_revision' ? 100 : st === 'not_started' ? 0 : form.completion_percentage,
                    });
                  }}
                >
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="needs_revision">Needs Revision</option>
                  <option value="skipped">Skipped</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Completion %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="form-control"
                  value={form.completion_percentage}
                  onChange={(e) => setForm({ ...form, completion_percentage: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="grid-3">
              <div className="form-group">
                <label className="form-label">Actual Minutes *</label>
                <input
                  type="number"
                  min={0}
                  className="form-control"
                  required
                  value={form.actual_duration_minutes}
                  onChange={(e) => setForm({ ...form, actual_duration_minutes: Number(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Difficulty</label>
                <select className="form-control" value={form.difficulty_experienced} onChange={(e) => setForm({ ...form, difficulty_experienced: e.target.value })}>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                  <option value="very_hard">Very Hard</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Study Date</label>
                <input type="date" className="form-control" value={form.study_date} onChange={(e) => setForm({ ...form, study_date: e.target.value })} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Session Notes</label>
              <textarea className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Key takeaways, doubts, or references..." />
            </div>

            <label className="flex-row text-sm mb-16" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.is_manual_correction}
                onChange={(e) => setForm({ ...form, is_manual_correction: e.target.checked })}
              />
              Mark as Manual Correction (Audit Log)
            </label>
            {form.is_manual_correction && (
              <div className="form-group">
                <label className="form-label">Correction Reason</label>
                <input className="form-control" value={form.correction_reason} onChange={(e) => setForm({ ...form, correction_reason: e.target.value })} required />
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              <CheckCircle2 size={18} /> Save Study Log & Update Progress
            </button>
          </form>
        </div>

        <div className="glass-card p-card">
          <h3 style={{ margin: '0 0 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={18} /> Study Log History (Immutable Audit)
          </h3>
          <div className="table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Topic</th>
                  <th>Duration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {paginatedItems.map((l) => (
                  <tr key={l.id}>
                    <td>{l.study_date}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{l.sub_topic_title || l.examination_name}</div>
                      {l.is_manual_correction && <span className="badge badge-warning">Corrected</span>}
                    </td>
                    <td>{l.actual_duration_minutes}m ({l.completion_percentage_after}%)</td>
                    <td><StatusBadge status={l.status_after} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      </div>
    </div>
  );
};
