import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle2, Trash2 } from 'lucide-react';
import { productivityService } from '../../services/productivityService';
import { syllabusService } from '../../services/syllabusService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';

export const RevisionPage: React.FC = () => {
  const { activeExaminationId } = useAuth();
  const toast = useToast();
  const [completeModal, setCompleteModal] = useState<{ open: boolean; rev?: any; minutes: number }>({ open: false, minutes: 30 });
  const [revisions, setRevisions] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [exams, setExams] = useState<any[]>([]);
  const [subtopics, setSubtopics] = useState<any[]>([]);
  const [tab, setTab] = useState<'all' | 'due' | 'overdue' | 'completed'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    examination: activeExaminationId || '',
    sub_topic: '',
    revision_number: 1,
    scheduled_date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const load = async () => {
    const [list, sum] = await Promise.all([
      productivityService.getRevisions(),
      productivityService.getRevisionSummary(),
    ]);
    setRevisions(list);
    setSummary(sum);
  };

  useEffect(() => {
    load();
    syllabusService.getExaminations().then((ex) => {
      setExams(ex);
      if (!form.examination && ex.length > 0) setForm((f) => ({ ...f, examination: ex[0].id }));
    });
  }, []);

  useEffect(() => {
    if (form.examination) {
      syllabusService.getSubTopics({ main_topic__subject__examination: form.examination }).then((subs) => {
        setSubtopics(subs);
        if (subs.length > 0 && !form.sub_topic) setForm((f) => ({ ...f, sub_topic: subs[0].id }));
      });
    }
  }, [form.examination]);

  const today = new Date().toISOString().slice(0, 10);
  const filtered = revisions.filter((r) => {
    if (tab === 'due') return r.scheduled_date === today && r.status !== 'completed';
    if (tab === 'overdue') return r.status === 'overdue';
    if (tab === 'completed') return r.status === 'completed';
    return true;
  });
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(filtered, 10);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await productivityService.createRevision({ ...form, status: 'scheduled' });
    toast.success('Revision scheduled.');
    setModalOpen(false);
    load();
  };

  const handleComplete = (rev: any) => {
    setCompleteModal({ open: true, rev, minutes: 30 });
  };

  const submitComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModal.rev) return;
    await productivityService.completeRevision(completeModal.rev.id, { actual_duration_minutes: completeModal.minutes });
    toast.success('Revision marked as completed!');
    setCompleteModal({ open: false, minutes: 30 });
    load();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Revision Management</h1>
        </div>
        <button type="button" className="btn btn-primary btn-icon" onClick={() => setModalOpen(true)} data-tooltip="Schedule Revision" aria-label="Schedule Revision">
          <Plus size={18} />
        </button>
      </div>

      <div className="grid-kpi mb-16">
        <div className="glass-card p-card"><div className="text-muted text-sm">Due Today</div><strong style={{ fontSize: '1.4rem' }}>{summary.due_today ?? 0}</strong></div>
        <div className="glass-card p-card"><div className="text-muted text-sm">Overdue</div><strong style={{ fontSize: '1.4rem', color: '#f87171' }}>{summary.overdue ?? 0}</strong></div>
        <div className="glass-card p-card"><div className="text-muted text-sm">Upcoming</div><strong style={{ fontSize: '1.4rem' }}>{summary.upcoming ?? 0}</strong></div>
        <div className="glass-card p-card"><div className="text-muted text-sm">Completion %</div><strong style={{ fontSize: '1.4rem' }}>{summary.completion_percentage ?? 0}%</strong></div>
      </div>

      <div className="glass-card p-card mb-16 flex-row">
        {(['all', 'due', 'overdue', 'completed'] as const).map((t) => (
          <button key={t} type="button" className={`btn btn-sm ${tab === t ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Revisions in This View"
          description="Complete a topic in Daily Progress to auto-generate 1/7/15/30 day revision reminders, or schedule one manually."
        />
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {paginatedItems.map((r) => (
            <div key={r.id} className="glass-card p-card flex-between">
              <div>
                <div className="flex-row" style={{ marginBottom: 4 }}>
                  <span className="badge badge-violet">Rev #{r.revision_number}</span>
                  <strong>{r.sub_topic_title}</strong>
                  <StatusBadge status={r.status} />
                </div>
                <div className="text-muted text-sm">
                  {r.subject_name} • Scheduled: {r.scheduled_date} {r.completion_date ? `• Completed: ${r.completion_date} (${r.actual_duration_minutes}m)` : ''}
                </div>
              </div>
              <div className="flex-row">
                {r.status !== 'completed' && (
                  <button type="button" className="btn btn-success btn-sm btn-icon" onClick={() => handleComplete(r)} data-tooltip="Mark Revision Completed" aria-label="Mark Revision Completed">
                    <CheckCircle2 size={14} />
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-danger btn-sm btn-icon"
                  data-tooltip="Delete Revision"
                  aria-label="Delete Revision"
                  onClick={async () => {
                    await productivityService.deleteRevision(r.id);
                    toast.success('Revision deleted.');
                    load();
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

      <Modal open={modalOpen} title="Schedule Manual Revision" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label className="form-label">Examination</label>
            <select className="form-control" value={form.examination} onChange={(e) => setForm({ ...form, examination: e.target.value })}>
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Subtopic *</label>
            <select className="form-control" required value={form.sub_topic} onChange={(e) => setForm({ ...form, sub_topic: e.target.value })}>
              {subtopics.map((st) => <option key={st.id} value={st.id}>{st.subject_name} → {st.title}</option>)}
            </select>
          </div>
          <div className="grid-2">
            <div className="form-group"><label className="form-label">Revision #</label><input type="number" min={1} className="form-control" value={form.revision_number} onChange={(e) => setForm({ ...form, revision_number: Number(e.target.value) })} /></div>
            <div className="form-group"><label className="form-label">Scheduled Date *</label><input type="date" required className="form-control" value={form.scheduled_date} onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })} /></div>
          </div>
          <div className="form-group"><label className="form-label">Notes</label><textarea className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Schedule</button>
          </div>
        </form>
      </Modal>

      <Modal open={completeModal.open} title="Complete Revision" onClose={() => setCompleteModal({ open: false, minutes: 30 })}>
        <form onSubmit={submitComplete}>
          <div className="form-group">
            <label className="form-label">Actual Revision Duration (minutes) *</label>
            <input
              type="number"
              min={1}
              required
              className="form-control"
              value={completeModal.minutes}
              onChange={(e) => setCompleteModal({ ...completeModal, minutes: Number(e.target.value) })}
            />
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCompleteModal({ open: false, minutes: 30 })}>Cancel</button>
            <button type="submit" className="btn btn-primary">Mark Completed</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
