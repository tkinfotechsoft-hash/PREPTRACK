import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { productivityService } from '../../services/productivityService';
import { syllabusService } from '../../services/syllabusService';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';

export const GoalsPage: React.FC = () => {
  const toast = useToast();
  const [goals, setGoals] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(goals, 10);
  const [exams, setExams] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    goal_type: 'daily_study_hours',
    examination: '',
    target_value: 6,
    unit: 'hours',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const load = async () => setGoals(await productivityService.getGoals());

  useEffect(() => {
    load();
    syllabusService.getExaminations().then(setExams);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await productivityService.createGoal({ ...form, examination: form.examination || null });
    toast.success('Goal created.');
    setModalOpen(false);
    load();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Goals & Targets</h1>
        </div>
        <button type="button" className="btn btn-primary btn-icon" onClick={() => setModalOpen(true)} data-tooltip="Create Goal" aria-label="Create Goal">
          <Plus size={18} />
        </button>
      </div>

      {goals.length === 0 ? (
        <EmptyState
          title="No Goals Created"
          description="Set daily, weekly, or monthly study hour, topic completion, test, or revision targets."
          action={<button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>Create Goal</button>}
        />
      ) : (
        <>
          <div className="grid-2">
            {paginatedItems.map((g) => (
            <div key={g.id} className="glass-card p-card">
              <div className="flex-between mb-16">
                <span className="badge badge-violet">{g.goal_type.replace(/_/g, ' ')}</span>
                <button
                  type="button"
                  className="btn btn-danger btn-sm btn-icon"
                  data-tooltip="Delete Goal"
                  aria-label="Delete Goal"
                  onClick={async () => {
                    await productivityService.deleteGoal(g.id);
                    toast.success('Goal deleted.');
                    load();
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <h3 style={{ margin: '0 0 6px' }}>{g.title}</h3>
              <div className="text-muted text-sm" style={{ marginBottom: 10 }}>
                {g.start_date} to {g.end_date} • Actual: <strong>{g.actual_value}</strong> / {g.target_value} {g.unit}
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${g.progress_percentage}%` }} />
              </div>
              <div className="text-sm text-muted" style={{ marginTop: 6 }}>{g.progress_percentage}% achieved</div>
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

      <Modal open={modalOpen} title="Create Goal" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave}>
          <div className="form-group"><label className="form-label">Goal Title *</label><input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Study 6 hours today" /></div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Goal Type</label>
              <select className="form-control" value={form.goal_type} onChange={(e) => setForm({ ...form, goal_type: e.target.value })}>
                <option value="daily_study_hours">Daily Study-Hour Target</option>
                <option value="weekly_study_hours">Weekly Study-Hour Target</option>
                <option value="monthly_study_hours">Monthly Study-Hour Target</option>
                <option value="daily_topic_completion">Daily Topic-Completion Target</option>
                <option value="weekly_syllabus">Weekly Syllabus Target</option>
                <option value="monthly_test">Monthly Test Target</option>
                <option value="revision_target">Revision Target</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Examination</label>
              <select className="form-control" value={form.examination} onChange={(e) => setForm({ ...form, examination: e.target.value })}>
                <option value="">All Examinations</option>
                {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid-2">
            <div className="form-group"><label className="form-label">Target Value *</label><input type="number" step="0.5" required className="form-control" value={form.target_value} onChange={(e) => setForm({ ...form, target_value: Number(e.target.value) })} /></div>
            <div className="form-group"><label className="form-label">Unit</label><input className="form-control" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
          </div>
          <div className="grid-2">
            <div className="form-group"><label className="form-label">Start Date</label><input type="date" className="form-control" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">End Date</label><input type="date" className="form-control" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Goal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
