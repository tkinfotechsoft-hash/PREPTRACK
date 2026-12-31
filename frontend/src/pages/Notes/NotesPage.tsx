import React, { useEffect, useState } from 'react';
import { Plus, Pin, Archive, Trash2, Edit2 } from 'lucide-react';
import { productivityService } from '../../services/productivityService';
import { syllabusService } from '../../services/syllabusService';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';

export const NotesPage: React.FC = () => {
  const toast = useToast();
  const [notes, setNotes] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(notes, 10);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ title: '', content: '', subject: '', tags: '' });

  const load = async () => {
    const data = await productivityService.getNotes({
      search,
      is_archived: showArchived,
    });
    setNotes(data);
  };

  useEffect(() => {
    syllabusService.getSubjects().then(setSubjects);
  }, []);

  useEffect(() => {
    load();
  }, [search, showArchived]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: form.title,
      content: form.content,
      subject: form.subject || null,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
    };
    if (editing) {
      await productivityService.updateNote(editing.id, payload);
      toast.success('Note updated.');
    } else {
      await productivityService.createNote(payload);
      toast.success('Note saved.');
    }
    setModalOpen(false);
    load();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Personal Notes</h1>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-icon"
          data-tooltip="Add Note"
          aria-label="Add Note"
          onClick={() => {
            setEditing(null);
            setForm({ title: '', content: '', subject: '', tags: '' });
            setModalOpen(true);
          }}
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="glass-card p-card mb-16 flex-between">
        <input className="form-control" style={{ maxWidth: 320 }} placeholder="Search notes..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="flex-row text-sm" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show Archived
        </label>
      </div>

      {notes.length === 0 ? (
        <EmptyState title="No Notes Found" description="Create revision notes, mnemonics, or current affairs summaries." />
      ) : (
        <>
          <div className="grid-3">
            {paginatedItems.map((n) => (
            <div key={n.id} className="glass-card p-card" style={{ borderColor: n.is_pinned ? 'var(--violet)' : undefined }}>
              <div className="flex-between mb-16">
                <span className="badge badge-info">{n.subject_name || 'General'}</span>
                <div className="flex-row">
                  <button
                    type="button"
                    className="btn btn-warning btn-sm btn-icon"
                    data-tooltip={n.is_pinned ? 'Unpin Note' : 'Pin Note'}
                    aria-label={n.is_pinned ? 'Unpin Note' : 'Pin Note'}
                    onClick={async () => {
                      await productivityService.togglePinNote(n.id);
                      load();
                    }}
                  >
                    <Pin size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-info btn-sm btn-icon"
                    data-tooltip={n.is_archived ? 'Unarchive Note' : 'Archive Note'}
                    aria-label={n.is_archived ? 'Unarchive Note' : 'Archive Note'}
                    onClick={async () => {
                      await productivityService.toggleArchiveNote(n.id);
                      load();
                    }}
                  >
                    <Archive size={14} />
                  </button>
                </div>
              </div>
              <h3 style={{ margin: '0 0 8px' }}>{n.title}</h3>
              <p className="text-muted text-sm" style={{ whiteSpace: 'pre-wrap', maxHeight: 110, overflow: 'hidden' }}>{n.content}</p>
              <div className="flex-row mt-16">
                {(n.tags || []).map((t: string) => <span key={t} className="badge badge-violet">#{t}</span>)}
              </div>
              <div className="flex-row mt-16">
                <button
                  type="button"
                  className="btn btn-warning btn-sm btn-icon"
                  data-tooltip="Edit Note"
                  aria-label="Edit Note"
                  onClick={() => {
                    setEditing(n);
                    setForm({ title: n.title, content: n.content, subject: n.subject || '', tags: (n.tags || []).join(', ') });
                    setModalOpen(true);
                  }}
                >
                  <Edit2 size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm btn-icon"
                  data-tooltip="Delete Note"
                  aria-label="Delete Note"
                  onClick={async () => {
                    await productivityService.deleteNote(n.id);
                    toast.success('Note deleted.');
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

      <Modal open={modalOpen} title={editing ? 'Edit Note' : 'New Note'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave}>
          <div className="form-group"><label className="form-label">Title *</label><input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Subject</label>
              <select className="form-control" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">General</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="form-group"><label className="form-label">Tags (comma separated)</label><input className="form-control" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="polity, article21" /></div>
          </div>
          <div className="form-group"><label className="form-label">Content (Markdown supported) *</label><textarea className="form-control" required style={{ minHeight: 160 }} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Note</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
