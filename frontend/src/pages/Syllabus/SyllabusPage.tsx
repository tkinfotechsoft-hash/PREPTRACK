import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Upload,
  Edit2,
  Trash2,
  Search,
  Archive,
} from 'lucide-react';
import { syllabusService } from '../../services/syllabusService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';

export const SyllabusPage: React.FC = () => {
  const { activeExaminationId } = useAuth();
  const toast = useToast();
  const [exams, setExams] = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState(activeExaminationId || '');
  const [hierarchy, setHierarchy] = useState<any>({ overall_progress: { percentage: 0 }, subjects: [] });
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination<any>(hierarchy.subjects || [], 10);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [expandedMain, setExpandedMain] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);

  // Modals
  const [subjectModal, setSubjectModal] = useState<{ open: boolean; item?: any }>({ open: false });
  const [mainModal, setMainModal] = useState<{ open: boolean; subjectId?: string; item?: any }>({ open: false });
  const [subModal, setSubModal] = useState<{ open: boolean; mainTopicId?: string; item?: any }>({ open: false });
  const [importModal, setImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importMsg, setImportMsg] = useState('');

  // Form states
  const [subjForm, setSubjForm] = useState({ name: '', description: '', priority: 'medium', is_active: true });
  const [mainForm, setMainForm] = useState({ title: '', description: '', estimated_study_hours: 5, priority: 'medium', status: 'active' });
  const [subForm, setSubForm] = useState({
    title: '',
    description: '',
    estimated_duration_minutes: 60,
    difficulty: 'medium',
    priority: 'medium',
    status: 'not_started',
  });

  const loadExams = async () => {
    const list = await syllabusService.getExaminations();
    setExams(list);
    if (!selectedExam && list.length > 0) {
      setSelectedExam(list[0].id);
    }
  };

  const loadHierarchy = async () => {
    if (!selectedExam) return;
    const data = await syllabusService.getHierarchy(selectedExam, includeArchived);
    setHierarchy(data);
  };

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    loadHierarchy();
  }, [selectedExam, includeArchived]);

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subjectModal.item) {
      await syllabusService.updateSubject(subjectModal.item.id, { ...subjForm, examination: selectedExam });
      toast.success('Subject updated.');
    } else {
      await syllabusService.createSubject({ ...subjForm, examination: selectedExam });
      toast.success('Subject added.');
    }
    setSubjectModal({ open: false });
    loadHierarchy();
  };

  const handleSaveMain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mainModal.item) {
      await syllabusService.updateMainTopic(mainModal.item.id, { ...mainForm, subject: mainModal.item.subject });
      toast.success('Main heading updated.');
    } else {
      await syllabusService.createMainTopic({ ...mainForm, subject: mainModal.subjectId });
      toast.success('Main heading added.');
    }
    setMainModal({ open: false });
    loadHierarchy();
  };

  const handleSaveSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subModal.item) {
      await syllabusService.updateSubTopic(subModal.item.id, { ...subForm, main_topic: subModal.item.main_topic });
      toast.success('Subtopic updated.');
    } else {
      await syllabusService.createSubTopic({ ...subForm, main_topic: subModal.mainTopicId });
      toast.success('Subtopic added.');
    }
    setSubModal({ open: false });
    loadHierarchy();
  };

  const handleDelete = async (type: 'subject' | 'main' | 'sub', id: string) => {
    const ok = await toast.confirm({
      title: 'Remove Syllabus Item',
      message: 'Remove this item? Items with existing study logs will be safely archived instead of deleted.',
      confirmText: 'Remove',
      danger: true,
    });
    if (!ok) return;
    if (type === 'subject') await syllabusService.deleteSubject(id);
    else if (type === 'main') await syllabusService.deleteMainTopic(id);
    else await syllabusService.deleteSubTopic(id);
    toast.info('Syllabus updated.');
    loadHierarchy();
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile || !selectedExam) return;
    const res = await syllabusService.importSyllabus(selectedExam, importFile);
    const summary = `Imported ${res.created_subjects} subjects, ${res.created_main_topics} headings, ${res.created_subtopics} subtopics.`;
    setImportMsg(summary);
    toast.success(summary);
    setImportFile(null);
    loadHierarchy();
  };

  const matchesSearch = (text: string) => !search || text.toLowerCase().includes(search.toLowerCase());

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Syllabus Management</h1>
        </div>

        <div className="flex-row">
          <select className="form-control" style={{ width: 'auto', minWidth: 180 }} value={selectedExam} onChange={(e) => setSelectedExam(e.target.value)}>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.name}</option>
            ))}
          </select>
          <button type="button" className="btn btn-info btn-icon" onClick={() => { setImportMsg(''); setImportModal(true); }} data-tooltip="Bulk Import CSV/Excel" aria-label="Bulk Import CSV/Excel">
            <Upload size={16} />
          </button>
          <button
            type="button"
            className="btn btn-primary btn-icon"
            disabled={!selectedExam}
            data-tooltip="Add Subject"
            aria-label="Add Subject"
            onClick={() => {
              setSubjForm({ name: '', description: '', priority: 'medium', is_active: true });
              setSubjectModal({ open: true });
            }}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      <div className="glass-card p-card mb-16 flex-between">
        <div className="flex-row" style={{ flex: 1 }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: 320 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 14, color: 'var(--text-muted)' }} />
            <input
              className="form-control"
              style={{ paddingLeft: 36 }}
              placeholder="Search subjects, headings, subtopics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="form-control" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="needs_revision">Needs Revision</option>
          </select>
        </div>
        <label className="flex-row text-sm" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} />
          <Archive size={15} /> Show Archived
        </label>
      </div>

      {hierarchy.subjects.length === 0 ? (
        <EmptyState
          title="No Syllabus Items Yet"
          description="Add your first subject or bulk import a CSV/Excel syllabus file."
          action={
            <button
              type="button"
              className="btn btn-primary"
              disabled={!selectedExam}
              onClick={() => {
                setSubjForm({ name: '', description: '', priority: 'medium', is_active: true });
                setSubjectModal({ open: true });
              }}
            >
              Add Subject
            </button>
          }
        />
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {paginatedItems.map((subj: any) => {
            const isSubjOpen = expandedSubjects[subj.id] ?? true;
            const subjPct = subj.progress_summary?.percentage ?? 0;
            return (
              <div key={subj.id} className="glass-card p-card">
                <div className="flex-between">
                  <button
                    type="button"
                    onClick={() => setExpandedSubjects((p) => ({ ...p, [subj.id]: !isSubjOpen }))}
                    style={{ background: 'none', border: 'none', color: 'inherit', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: 0, textAlign: 'left' }}
                  >
                    {isSubjOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{subj.name}</div>
                      <div className="text-muted text-sm">
                        {subj.progress_summary?.completed_subtopics ?? 0}/{subj.progress_summary?.total_subtopics ?? 0} topics • {subjPct}%
                      </div>
                    </div>
                  </button>

                  <div className="flex-row">
                    <span className="badge badge-violet">{subj.priority}</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm btn-icon"
                      data-tooltip="Add Main Heading"
                      aria-label="Add Main Heading"
                      onClick={() => {
                        setMainForm({ title: '', description: '', estimated_study_hours: 5, priority: 'medium', status: 'active' });
                        setMainModal({ open: true, subjectId: subj.id });
                      }}
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-warning btn-sm btn-icon"
                      data-tooltip="Edit Subject"
                      aria-label="Edit Subject"
                      onClick={() => {
                        setSubjForm({ name: subj.name, description: subj.description, priority: subj.priority, is_active: subj.is_active });
                        setSubjectModal({ open: true, item: subj });
                      }}
                    >
                      <Edit2 size={14} />
                    </button>
                    <button type="button" className="btn btn-danger btn-sm btn-icon" data-tooltip="Delete Subject" aria-label="Delete Subject" onClick={() => handleDelete('subject', subj.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="progress-track mt-16" style={{ marginBottom: isSubjOpen ? 14 : 0 }}>
                  <div className="progress-fill" style={{ width: `${subjPct}%` }} />
                </div>

                {isSubjOpen && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingLeft: 12 }}>
                    {(subj.main_topics || []).map((mt: any) => {
                      const isMtOpen = expandedMain[mt.id] ?? true;
                      const subs = (mt.sub_topics || []).filter(
                        (st: any) =>
                          (!statusFilter || st.status === statusFilter) &&
                          (matchesSearch(st.title) || matchesSearch(mt.title) || matchesSearch(subj.name))
                      );
                      if (search && subs.length === 0 && !matchesSearch(mt.title)) return null;

                      return (
                        <div key={mt.id} style={{ borderLeft: '2px solid var(--glass-border-strong)', paddingLeft: 12 }}>
                          <div className="flex-between" style={{ padding: '6px 0' }}>
                            <button
                              type="button"
                              onClick={() => setExpandedMain((p) => ({ ...p, [mt.id]: !isMtOpen }))}
                              style={{ background: 'none', border: 'none', color: 'inherit', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: 0, textAlign: 'left' }}
                            >
                              {isMtOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              <span style={{ fontWeight: 600 }}>{mt.title}</span>
                              <span className="text-muted text-sm">({mt.progress_summary?.percentage ?? 0}%)</span>
                            </button>

                            <div className="flex-row">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm btn-icon"
                                data-tooltip="Add Subtopic"
                                aria-label="Add Subtopic"
                                onClick={() => {
                                  setSubForm({ title: '', description: '', estimated_duration_minutes: 60, difficulty: 'medium', priority: 'medium', status: 'not_started' });
                                  setSubModal({ open: true, mainTopicId: mt.id });
                                }}
                              >
                                <Plus size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-warning btn-sm btn-icon"
                                data-tooltip="Edit Heading"
                                aria-label="Edit Heading"
                                onClick={() => {
                                  setMainForm({
                                    title: mt.title,
                                    description: mt.description,
                                    estimated_study_hours: mt.estimated_study_hours,
                                    priority: mt.priority,
                                    status: mt.status,
                                  });
                                  setMainModal({ open: true, item: mt });
                                }}
                              >
                                <Edit2 size={13} />
                              </button>
                              <button type="button" className="btn btn-danger btn-sm btn-icon" data-tooltip="Delete Heading" aria-label="Delete Heading" onClick={() => handleDelete('main', mt.id)}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          {isMtOpen && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                              {subs.map((st: any) => (
                                <div key={st.id} className="glass-card flex-between" style={{ padding: '8px 12px' }}>
                                  <div>
                                    <div style={{ fontWeight: 500 }}>{st.title}</div>
                                    <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                                      {st.estimated_duration_minutes}m • {st.difficulty} • {st.completion_percentage}%
                                    </div>
                                  </div>
                                  <div className="flex-row">
                                    <StatusBadge status={st.status} />
                                    <button
                                      type="button"
                                      className="btn btn-warning btn-sm btn-icon"
                                      data-tooltip="Edit Subtopic"
                                      aria-label="Edit Subtopic"
                                      onClick={() => {
                                        setSubForm({
                                          title: st.title,
                                          description: st.description,
                                          estimated_duration_minutes: st.estimated_duration_minutes,
                                          difficulty: st.difficulty,
                                          priority: st.priority,
                                          status: st.status,
                                        });
                                        setSubModal({ open: true, item: st });
                                      }}
                                    >
                                      <Edit2 size={13} />
                                    </button>
                                    <button type="button" className="btn btn-danger btn-sm btn-icon" data-tooltip="Delete Subtopic" aria-label="Delete Subtopic" onClick={() => handleDelete('sub', st.id)}>
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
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

      {/* Subject Modal */}
      <Modal open={subjectModal.open} title={subjectModal.item ? 'Edit Subject' : 'Add Subject'} onClose={() => setSubjectModal({ open: false })}>
        <form onSubmit={handleSaveSubject}>
          <div className="form-group">
            <label className="form-label">Subject Name *</label>
            <input className="form-control" required value={subjForm.name} onChange={(e) => setSubjForm({ ...subjForm, name: e.target.value })} placeholder="e.g., Indian Polity" />
          </div>
          <div className="form-group">
            <label className="form-label">Priority</label>
            <select className="form-control" value={subjForm.priority} onChange={(e) => setSubjForm({ ...subjForm, priority: e.target.value })}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-control" value={subjForm.description} onChange={(e) => setSubjForm({ ...subjForm, description: e.target.value })} />
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSubjectModal({ open: false })}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Subject</button>
          </div>
        </form>
      </Modal>

      {/* Main Heading Modal */}
      <Modal open={mainModal.open} title={mainModal.item ? 'Edit Main Heading' : 'Add Main Heading'} onClose={() => setMainModal({ open: false })}>
        <form onSubmit={handleSaveMain}>
          <div className="form-group">
            <label className="form-label">Heading Title *</label>
            <input className="form-control" required value={mainForm.title} onChange={(e) => setMainForm({ ...mainForm, title: e.target.value })} placeholder="e.g., Fundamental Rights" />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Estimated Hours</label>
              <input type="number" step="0.5" className="form-control" value={mainForm.estimated_study_hours} onChange={(e) => setMainForm({ ...mainForm, estimated_study_hours: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Priority</label>
              <select className="form-control" value={mainForm.priority} onChange={(e) => setMainForm({ ...mainForm, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setMainModal({ open: false })}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Heading</button>
          </div>
        </form>
      </Modal>

      {/* Subtopic Modal */}
      <Modal open={subModal.open} title={subModal.item ? 'Edit Subtopic' : 'Add Subtopic'} onClose={() => setSubModal({ open: false })}>
        <form onSubmit={handleSaveSub}>
          <div className="form-group">
            <label className="form-label">Topic Title *</label>
            <input className="form-control" required value={subForm.title} onChange={(e) => setSubForm({ ...subForm, title: e.target.value })} placeholder="e.g., Right to Equality" />
          </div>
          <div className="grid-3">
            <div className="form-group">
              <label className="form-label">Est. Minutes</label>
              <input type="number" className="form-control" value={subForm.estimated_duration_minutes} onChange={(e) => setSubForm({ ...subForm, estimated_duration_minutes: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Difficulty</label>
              <select className="form-control" value={subForm.difficulty} onChange={(e) => setSubForm({ ...subForm, difficulty: e.target.value })}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="very_hard">Very Hard</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-control" value={subForm.status} onChange={(e) => setSubForm({ ...subForm, status: e.target.value })}>
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="needs_revision">Needs Revision</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSubModal({ open: false })}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Subtopic</button>
          </div>
        </form>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal open={importModal} title="Bulk Import Syllabus (CSV / Excel)" onClose={() => setImportModal(false)}>
        <form onSubmit={handleImport}>
          <p className="text-muted text-sm">
            Upload a <code>.csv</code> or <code>.xlsx</code> file with columns:{' '}
            <code>subject, main_heading, subtopic, estimated_minutes, difficulty, priority</code>
          </p>
          <div className="form-group">
            <input type="file" accept=".csv,.xlsx" className="form-control" onChange={(e) => setImportFile(e.target.files?.[0] || null)} required />
          </div>
          {importMsg && <div className="badge badge-success mb-16">{importMsg}</div>}
          <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setImportModal(false)}>Close</button>
            <button type="submit" className="btn btn-primary">Upload & Import</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
