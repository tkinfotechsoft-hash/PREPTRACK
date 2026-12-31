import React, { useEffect, useState } from 'react';
import { Plus, Star, Edit2, Trash2 } from 'lucide-react';
import { syllabusService } from '../../services/syllabusService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';

export const ExaminationsPage: React.FC = () => {
  const { activeExaminationId, setActiveExaminationId, refreshProfile } = useAuth();
  const toast = useToast();
  const [exams, setExams] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(exams, 10);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({
    name: '',
    category: 'UPSC',
    description: '',
    exam_date: '',
    preparation_start_date: '',
    target_date: '',
    syllabus_description: '',
    status: 'preparing',
    notes: '',
  });

  const load = async () => {
    const data = await syllabusService.getExaminations();
    setExams(data);
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      category: 'UPSC',
      description: '',
      exam_date: '',
      preparation_start_date: '',
      target_date: '',
      syllabus_description: '',
      status: 'preparing',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (ex: any) => {
    setEditing(ex);
    setForm({
      name: ex.name || '',
      category: ex.category || '',
      description: ex.description || '',
      exam_date: ex.exam_date || '',
      preparation_start_date: ex.preparation_start_date || '',
      target_date: ex.target_date || '',
      syllabus_description: ex.syllabus_description || '',
      status: ex.status || 'preparing',
      notes: ex.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      exam_date: form.exam_date || null,
      preparation_start_date: form.preparation_start_date || null,
      target_date: form.target_date || null,
    };
    if (editing) {
      await syllabusService.updateExamination(editing.id, payload);
      toast.success('Examination updated.');
    } else {
      await syllabusService.createExamination(payload);
      toast.success('Examination created.');
    }
    setModalOpen(false);
    await load();
    await refreshProfile();
  };

  const handleSetActive = async (id: string) => {
    await syllabusService.setActiveExamination(id);
    setActiveExaminationId(id);
    await refreshProfile();
    toast.success('Active examination updated.');
  };

  const handleDelete = async (id: string) => {
    const ok = await toast.confirm({
      title: 'Delete Examination',
      message: 'Delete this examination and its associated records? This action cannot be undone.',
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await syllabusService.deleteExamination(id);
    toast.success('Examination deleted.');
    await load();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Examinations</h1>
        </div>
        <button type="button" className="btn btn-primary btn-icon" onClick={openCreate} data-tooltip="Add Examination" aria-label="Add Examination">
          <Plus size={18} />
        </button>
      </div>

      {exams.length === 0 ? (
        <EmptyState
          title="No Examinations Yet"
          description="Add your target competitive examination to organize subjects, syllabus, tests, and schedules."
          action={<button type="button" className="btn btn-primary" onClick={openCreate}>Add Examination</button>}
        />
      ) : (
        <>
          <div className="grid-3">
            {paginatedItems.map((ex) => {
            const isActive = activeExaminationId === ex.id;
            return (
              <div key={ex.id} className="glass-card p-card" style={{ borderColor: isActive ? 'var(--cyan)' : undefined }}>
                <div className="flex-between mb-16">
                  <span className="badge badge-violet">{ex.category || 'General'}</span>
                  <StatusBadge status={ex.status} />
                </div>
                <h3 style={{ margin: '0 0 6px' }}>{ex.name}</h3>
                <p className="text-muted text-sm" style={{ margin: '0 0 12px' }}>{ex.description || 'No description'}</p>
                <div className="text-sm text-muted" style={{ marginBottom: 14 }}>
                  <div>Exam Date: <strong>{ex.exam_date || 'Not set'}</strong></div>
                  <div>Target Date: <strong>{ex.target_date || 'Not set'}</strong></div>
                  <div>Subjects: <strong>{ex.subject_count ?? 0}</strong></div>
                </div>
                <div className="flex-row">
                  <button
                    type="button"
                    className={`btn btn-sm btn-icon ${isActive ? 'btn-primary' : 'btn-purple'}`}
                    onClick={() => handleSetActive(ex.id)}
                    data-tooltip={isActive ? 'Active Examination' : 'Set as Active'}
                    aria-label={isActive ? 'Active Examination' : 'Set as Active'}
                  >
                    <Star size={14} />
                  </button>
                  <button type="button" className="btn btn-warning btn-sm btn-icon" onClick={() => openEdit(ex)} data-tooltip="Edit Examination" aria-label="Edit Examination">
                    <Edit2 size={14} />
                  </button>
                  <button type="button" className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(ex.id)} data-tooltip="Delete Examination" aria-label="Delete Examination">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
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

      <Modal open={modalOpen} title={editing ? 'Edit Examination' : 'Create Examination'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Examination Name *</label>
            <input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., UPSC CSE 2027" />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Category</label>
              <input className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="UPSC / TNPSC / SSC / Banking" />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="planning">Planning</option>
                <option value="preparing">Preparing</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Prep Start Date</label>
              <input type="date" className="form-control" value={form.preparation_start_date} onChange={(e) => setForm({ ...form, preparation_start_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Target Date</label>
              <input type="date" className="form-control" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Exam Date</label>
              <input type="date" className="form-control" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Notes</label>
            <textarea className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Examination</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
