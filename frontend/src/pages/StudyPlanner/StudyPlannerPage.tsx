import React, { useEffect, useState } from 'react';
import { Plus, Copy, CalendarClock, CheckCircle, Trash2, AlarmClock } from 'lucide-react';
import { studyService } from '../../services/studyService';
import { syllabusService } from '../../services/syllabusService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';

export const StudyPlannerPage: React.FC = () => {
  const { activeExaminationId } = useAuth();
  const toast = useToast();
  const [rescheduleModal, setRescheduleModal] = useState<{ open: boolean; schedule?: any; date: string }>({
    open: false,
    date: new Date().toISOString().slice(0, 10),
  });
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [schedules, setSchedules] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(schedules, 10);
  const [exams, setExams] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [subtopics, setSubtopics] = useState<any[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [overlapWarning, setOverlapWarning] = useState<string>('');
  const [form, setForm] = useState({
    examination: activeExaminationId || '',
    subject: '',
    sub_topic: '',
    title: '',
    study_date: new Date().toISOString().slice(0, 10),
    start_time: '06:00',
    end_time: '07:30',
    priority: 'medium',
    session_type: 'new_learning',
    description: '',
    notes: '',
  });

  const loadSchedules = async () => {
    const params: Record<string, string> = {};
    if (viewMode === 'daily') {
      params.study_date = selectedDate;
    } else if (viewMode === 'weekly') {
      const d = new Date(selectedDate);
      const end = new Date(d);
      end.setDate(d.getDate() + 6);
      params.date_from = selectedDate;
      params.date_to = end.toISOString().slice(0, 10);
    } else {
      params.date_from = selectedDate.slice(0, 7) + '-01';
      params.date_to = selectedDate.slice(0, 7) + '-31';
    }
    const data = await studyService.getSchedules(params);
    setSchedules(data);
  };

  useEffect(() => {
    syllabusService.getExaminations().then((ex) => {
      setExams(ex);
      if (!form.examination && ex.length > 0) setForm((f) => ({ ...f, examination: ex[0].id }));
    });
  }, []);

  useEffect(() => {
    if (form.examination) {
      syllabusService.getSubjects(form.examination).then(setSubjects);
      syllabusService.getSubTopics({ main_topic__subject__examination: form.examination }).then(setSubtopics);
    }
  }, [form.examination]);

  useEffect(() => {
    loadSchedules();
  }, [viewMode, selectedDate]);

  const handleSave = async (e: React.FormEvent, allowOverlap = false) => {
    e.preventDefault();
    setOverlapWarning('');
    const payload: Record<string, unknown> = {
      ...form,
      subject: form.subject || null,
      sub_topic: form.sub_topic || null,
      allow_overlap: allowOverlap,
    };
    try {
      if (editing) {
        await studyService.updateSchedule(editing.id, payload);
        toast.success('Study session updated.');
      } else {
        await studyService.createSchedule(payload);
        toast.success('Study session scheduled.');
      }
      setModalOpen(false);
      window.dispatchEvent(new Event('preptrack:schedules-updated'));
      loadSchedules();
    } catch (err: any) {
      if (err.response?.status === 409) {
        const msg = err.response.data?.message || 'This session overlaps with an existing schedule.';
        setOverlapWarning(msg);
        toast.warning(msg);
      }
    }
  };

  const handleReschedule = (s: any) => {
    setRescheduleModal({ open: true, schedule: s, date: new Date().toISOString().slice(0, 10) });
  };

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleModal.schedule) return;
    await studyService.reschedule(rescheduleModal.schedule.id, { study_date: rescheduleModal.date });
    toast.success('Session rescheduled and synced with Calendar.');
    window.dispatchEvent(new Event('preptrack:schedules-updated'));
    setRescheduleModal({ open: false, date: new Date().toISOString().slice(0, 10) });
    loadSchedules();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Study Planner</h1>
        </div>
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-warning btn-icon"
            data-tooltip="Test Study Alarm"
            aria-label="Test Study Alarm"
            onClick={() => window.dispatchEvent(new CustomEvent('preptrack:test-alarm', { detail: schedules[0] }))}
          >
            <AlarmClock size={17} />
          </button>
          <button
            type="button"
            className="btn btn-primary btn-icon"
            data-tooltip="New Study Session"
            aria-label="New Study Session"
            onClick={() => {
              setEditing(null);
              setOverlapWarning('');
              setForm((f) => ({ ...f, title: '', study_date: selectedDate }));
              setModalOpen(true);
            }}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      <div className="glass-card p-card mb-16 flex-between">
        <div className="flex-row">
          {(['daily', 'weekly', 'monthly'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`btn btn-sm ${viewMode === m ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setViewMode(m)}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
        <input type="date" className="form-control" style={{ width: 'auto' }} value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
      </div>

      {schedules.length === 0 ? (
        <EmptyState
          title="No Scheduled Sessions"
          description="Create a study schedule for your topics. Overdue sessions are automatically highlighted."
          action={<button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>Schedule Session</button>}
        />
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {paginatedItems.map((s) => (
            <div key={s.id} className="glass-card p-card flex-between">
              <div>
                <div className="flex-row" style={{ marginBottom: 4 }}>
                  <strong style={{ fontSize: '1rem' }}>{s.title || s.sub_topic_title || 'Study Session'}</strong>
                  <StatusBadge status={s.status} />
                  <span className="badge badge-violet">{s.session_type.replace(/_/g, ' ')}</span>
                </div>
                <div className="text-muted text-sm">
                  {s.study_date} • {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)} ({s.planned_duration_minutes}m) •{' '}
                  {s.examination_name} {s.subject_name ? `• ${s.subject_name}` : ''}
                </div>
              </div>
              <div className="flex-row">
                {s.status !== 'completed' && (
                  <button
                    type="button"
                    className="btn btn-success btn-sm btn-icon"
                    data-tooltip="Mark Completed"
                    aria-label="Mark Completed"
                    onClick={async () => {
                      await studyService.markScheduleStatus(s.id, 'completed');
                      toast.success('Session marked completed.');
                      loadSchedules();
                    }}
                  >
                    <CheckCircle size={14} />
                  </button>
                )}
                <button type="button" className="btn btn-warning btn-sm btn-icon" data-tooltip="Reschedule" aria-label="Reschedule" onClick={() => handleReschedule(s)}>
                  <CalendarClock size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-info btn-sm btn-icon"
                  data-tooltip="Duplicate Session"
                  aria-label="Duplicate Session"
                  onClick={async () => {
                    await studyService.duplicateSchedule(s.id);
                    toast.success('Session duplicated.');
                    loadSchedules();
                  }}
                >
                  <Copy size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm btn-icon"
                  data-tooltip="Delete Session"
                  aria-label="Delete Session"
                  onClick={async () => {
                    await studyService.deleteSchedule(s.id);
                    toast.success('Session deleted.');
                    loadSchedules();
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

      <Modal open={modalOpen} title={editing ? 'Edit Study Session' : 'Create Study Session'} onClose={() => setModalOpen(false)}>
        <form onSubmit={(e) => handleSave(e, false)}>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Examination *</label>
              <select className="form-control" required value={form.examination} onChange={(e) => setForm({ ...form, examination: e.target.value })}>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>{ex.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Subject</label>
              <select className="form-control" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">Optional</option>
                {subjects.map((sb) => (
                  <option key={sb.id} value={sb.id}>{sb.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Subtopic</label>
            <select
              className="form-control"
              value={form.sub_topic}
              onChange={(e) => {
                const st = subtopics.find((x) => x.id === e.target.value);
                setForm({ ...form, sub_topic: e.target.value, title: st ? st.title : form.title });
              }}
            >
              <option value="">Optional / Custom Session</option>
              {subtopics.map((st) => (
                <option key={st.id} value={st.id}>{st.subject_name} → {st.title}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Session Title *</label>
            <input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Topic or session name" />
          </div>

          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Date *</label>
              <input type="date" className="form-control" required value={form.study_date} onChange={(e) => setForm({ ...form, study_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Start Time *</label>
              <input type="time" className="form-control" required value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">End Time *</label>
              <input type="time" className="form-control" required value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Session Type</label>
              <select className="form-control" value={form.session_type} onChange={(e) => setForm({ ...form, session_type: e.target.value })}>
                <option value="new_learning">New Learning</option>
                <option value="revision">Revision</option>
                <option value="practice">Practice</option>
                <option value="test_preparation">Test Preparation</option>
                <option value="reading">Reading</option>
                <option value="current_affairs">Current Affairs</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Priority</label>
              <select className="form-control" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          {overlapWarning && (
            <div className="glass-card p-card mb-16" style={{ borderColor: 'var(--warning)' }}>
              <div style={{ color: '#fbbf24', fontWeight: 600, marginBottom: 8 }}>{overlapWarning}</div>
              <button type="button" className="btn btn-primary btn-sm" onClick={(e) => handleSave(e as any, true)}>
                Save Anyway (Allow Overlap)
              </button>
            </div>
          )}

          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Schedule</button>
          </div>
        </form>
      </Modal>

      <Modal open={rescheduleModal.open} title="Reschedule Study Session" onClose={() => setRescheduleModal({ open: false, date: rescheduleModal.date })}>
        <form onSubmit={submitReschedule}>
          <div className="form-group">
            <label className="form-label">New Study Date *</label>
            <input
              type="date"
              required
              className="form-control"
              value={rescheduleModal.date}
              onChange={(e) => setRescheduleModal({ ...rescheduleModal, date: e.target.value })}
            />
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setRescheduleModal({ open: false, date: rescheduleModal.date })}>Cancel</button>
            <button type="submit" className="btn btn-primary">Reschedule</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
