import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { UserPlus, Power, Shield } from 'lucide-react';
import { authService } from '../../services/authService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';

export const UserManagementPage: React.FC = () => {
  const { profile } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ username: '', email: '', full_name: '', password: '' });
  const [errMsg, setErrMsg] = useState('');

  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(users, 10);

  const loadUsers = async () => {
    try {
      const list = await authService.getUsers();
      setUsers(Array.isArray(list) ? list : []);
    } catch {
      toast.error('Failed to load users.');
    }
  };

  useEffect(() => {
    if (profile?.is_superuser) {
      loadUsers();
    }
  }, [profile?.is_superuser]);

  if (profile && !profile.is_superuser) {
    return <Navigate to="/" replace />;
  }

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    try {
      await authService.createUser(form);
      toast.success(`User "${form.username}" created.`);
      setForm({ username: '', email: '', full_name: '', password: '' });
      setModalOpen(false);
      loadUsers();
    } catch (err: any) {
      const details = err.response?.data?.details;
      const msg =
        details?.username?.[0] ||
        details?.email?.[0] ||
        details?.password?.[0] ||
        err.response?.data?.message ||
        'Failed to create user.';
      setErrMsg(msg);
      toast.error(msg);
    }
  };

  const handleToggleActive = async (u: any) => {
    try {
      await authService.toggleUserActive(u.id);
      toast.info(`User "${u.username}" ${u.is_active ? 'disabled' : 'enabled'}.`);
      loadUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Action failed.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="flex-row">
          <h1 className="page-title">User Management</h1>
          <span className="badge badge-info">
            <Shield size={12} /> Superadmin Only
          </span>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-icon"
          onClick={() => {
            setErrMsg('');
            setModalOpen(true);
          }}
          data-tooltip="Add User"
          aria-label="Add User"
        >
          <UserPlus size={18} />
        </button>
      </div>

      <div className="erp-card p-card">
        <div className="table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Full Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.username}</strong></td>
                  <td>{u.full_name || '—'}</td>
                  <td>{u.email || '—'}</td>
                  <td>
                    <span className={`badge ${u.is_superuser ? 'badge-violet' : 'badge-muted'}`}>
                      {u.is_superuser ? 'Superadmin' : 'User'}
                    </span>
                  </td>
                  <td>
                    <StatusBadge status={u.is_active ? 'active' : 'cancelled'} />
                  </td>
                  <td>
                    {!u.is_superuser && (
                      <button
                        type="button"
                        className={`btn btn-sm btn-icon ${u.is_active ? 'btn-purple' : 'btn-success'}`}
                        onClick={() => handleToggleActive(u)}
                        data-tooltip={u.is_active ? 'Disable User' : 'Enable User'}
                        aria-label={u.is_active ? 'Disable User' : 'Enable User'}
                      >
                        <Power size={14} />
                      </button>
                    )}
                  </td>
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

      <Modal open={modalOpen} title="Add New User" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreateUser}>
          {errMsg && <div className="badge badge-error mb-16">{errMsg}</div>}
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Username *</label>
              <input
                className="form-control"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="e.g., student1"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="form-control"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g., Rahul Sharma"
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              type="email"
              className="form-control"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="user@example.com"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password (min 8 chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              className="form-control"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create User
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
