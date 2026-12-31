import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Power } from 'lucide-react';
import { testService } from '../../services/testService';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';

export const TestTypesPage: React.FC = () => {
  const toast = useToast();
  const [types, setTypes] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(types, 10);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState({
    name: '',
    description: '',
    default_duration_minutes: 60,
    default_total_marks: 100,
    default_question_count: 50,
    default_negative_marking: 0.33,
    default_pass_percentage: 40,
    is_active: true,
  });

  const load = async () => {
    const data = await testService.getTestTypes(search ? { search } : undefined);
    setTypes(data);
  };

  useEffect(() => {
    load();
  }, [search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      if (editing) {
        await testService.updateTestType(editing.id, form);
        toast.success('Test type updated.');
      } else {
        await testService.createTestType(form);
        toast.success('Test type created.');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to save test type.';
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  const handleToggleActive = async (tt: any) => {
    await testService.updateTestType(tt.id, { ...tt, is_active: !tt.is_active });
    toast.info(`Test type ${tt.is_active ? 'deactivated' : 'activated'}.`);
    load();
  };

  const handleDelete = async (tt: any) => {
    setErrorMsg('');
    const ok = await toast.confirm({
      title: 'Delete Test Type',
      message: `Delete "${tt.name}"?`,
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await testService.deleteTestType(tt.id);
      toast.success('Test type deleted.');
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.details?.detail || err.response?.data?.message || 'Cannot delete used test type.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Test Type Master</h1>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-icon"
          data-tooltip="Add Test Type"
          aria-label="Add Test Type"
          onClick={() => {
            setEditing(null);
            setForm({
              name: '',
              description: '',
              default_duration_minutes: 60,
              default_total_marks: 100,
              default_question_count: 50,
              default_negative_marking: 0.33,
              default_pass_percentage: 40,
              is_active: true,
            });
            setModalOpen(true);
          }}
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="glass-card p-card mb-16">
        <input
          className="form-control"
          style={{ maxWidth: 340 }}
          placeholder="Search test types (e.g., Mock Test, PYQ)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {types.length === 0 ? (
        <EmptyState
          title="No Test Types Configured"
          description="Create test types like Mock Test, Subject-wise Test, PYQ, or Daily Practice Test."
          action={<button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>Create Test Type</button>}
        />
      ) : (
        <>
          <div className="grid-3">
            {paginatedItems.map((tt) => (
            <div key={tt.id} className="glass-card p-card">
              <div className="flex-between mb-16">
                <h3 style={{ margin: 0 }}>{tt.name}</h3>
                <span className={`badge ${tt.is_active ? 'badge-success' : 'badge-muted'}`}>
                  {tt.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-muted text-sm" style={{ margin: '0 0 12px' }}>{tt.description || 'No description'}</p>
              <div className="text-sm text-muted" style={{ marginBottom: 14 }}>
                <div>Duration: <strong>{tt.default_duration_minutes}m</strong> • Qs: <strong>{tt.default_question_count}</strong></div>
                <div>Marks: <strong>{tt.default_total_marks}</strong> • Neg: <strong>-{tt.default_negative_marking}</strong></div>
                <div>Pass: <strong>{tt.default_pass_percentage}%</strong> • Used in <strong>{tt.usage_count ?? 0}</strong> tests</div>
              </div>
              <div className="flex-row">
                <button
                  type="button"
                  className="btn btn-warning btn-sm btn-icon"
                  data-tooltip="Edit Test Type"
                  aria-label="Edit Test Type"
                  onClick={() => {
                    setEditing(tt);
                    setForm({
                      name: tt.name,
                      description: tt.description,
                      default_duration_minutes: tt.default_duration_minutes,
                      default_total_marks: tt.default_total_marks,
                      default_question_count: tt.default_question_count,
                      default_negative_marking: tt.default_negative_marking,
                      default_pass_percentage: tt.default_pass_percentage,
                      is_active: tt.is_active,
                    });
                    setModalOpen(true);
                  }}
                >
                  <Edit2 size={14} />
                </button>
                <button
                  type="button"
                  className={`btn btn-sm btn-icon ${tt.is_active ? 'btn-purple' : 'btn-success'}`}
                  data-tooltip={tt.is_active ? 'Deactivate' : 'Activate'}
                  aria-label={tt.is_active ? 'Deactivate' : 'Activate'}
                  onClick={() => handleToggleActive(tt)}
                >
                  <Power size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm btn-icon"
                  data-tooltip="Delete Test Type"
                  aria-label="Delete Test Type"
                  onClick={() => handleDelete(tt)}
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

      <Modal open={modalOpen} title={editing ? 'Edit Test Type' : 'Create Test Type'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave}>
          {errorMsg && <div className="badge badge-error mb-16">{errorMsg}</div>}
          <div className="form-group">
            <label className="form-label">Test Type Name *</label>
            <input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Full-Length Mock Test" />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Default Duration (mins)</label>
              <input type="number" className="form-control" value={form.default_duration_minutes} onChange={(e) => setForm({ ...form, default_duration_minutes: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Default Question Count</label>
              <input type="number" className="form-control" value={form.default_question_count} onChange={(e) => setForm({ ...form, default_question_count: Number(e.target.value) })} />
            </div>
          </div>
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Total Marks</label>
              <input type="number" step="0.5" className="form-control" value={form.default_total_marks} onChange={(e) => setForm({ ...form, default_total_marks: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Negative Marking</label>
              <input type="number" step="0.01" className="form-control" value={form.default_negative_marking} onChange={(e) => setForm({ ...form, default_negative_marking: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Pass %</label>
              <input type="number" step="0.5" className="form-control" value={form.default_pass_percentage} onChange={(e) => setForm({ ...form, default_pass_percentage: Number(e.target.value) })} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Test Type</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
