import React, { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';
import { testService } from '../../services/testService';
import { syllabusService } from '../../services/syllabusService';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';

export const TestHistoryPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [results, setResults] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(results, 10);
  const [exams, setExams] = useState<any[]>([]);
  const [examFilter, setExamFilter] = useState('');

  const load = async () => {
    const params = examFilter ? { examination: examFilter } : undefined;
    const resParams = examFilter ? { test__examination: examFilter } : undefined;
    const [an, res] = await Promise.all([testService.getAnalytics(params), testService.getTestResults(resParams)]);
    setAnalytics(an);
    setResults(res);
  };

  useEffect(() => {
    syllabusService.getExaminations().then(setExams);
  }, []);

  useEffect(() => {
    load();
  }, [examFilter]);

  const s = analytics?.summary || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Test History & Analytics</h1>
        </div>
        <select className="form-control" style={{ width: 'auto', minWidth: 180 }} value={examFilter} onChange={(e) => setExamFilter(e.target.value)}>
          <option value="">All Examinations</option>
          {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
        </select>
      </div>

      <div className="grid-kpi mb-16">
        <div className="glass-card p-card"><div className="text-muted text-sm">Completed Tests</div><strong style={{ fontSize: '1.4rem' }}>{s.total_tests_completed ?? 0}</strong></div>
        <div className="glass-card p-card"><div className="text-muted text-sm">Average Score</div><strong style={{ fontSize: '1.4rem' }}>{s.average_score ?? 0}%</strong></div>
        <div className="glass-card p-card"><div className="text-muted text-sm">Highest / Lowest</div><strong style={{ fontSize: '1.4rem' }}>{s.highest_score ?? 0}% / {s.lowest_score ?? 0}%</strong></div>
        <div className="glass-card p-card"><div className="text-muted text-sm">Average Accuracy</div><strong style={{ fontSize: '1.4rem' }}>{s.average_accuracy ?? 0}%</strong></div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="No Test Results Yet"
          description="Complete an online MCQ test or enter a manual offline test result to view analytics."
        />
      ) : (
        <>
          <div className="grid-2 mb-16">
            <div className="glass-card p-card">
              <h3 style={{ margin: '0 0 12px' }}>Score & Accuracy Trend (%)</h3>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer>
                  <LineChart data={analytics?.score_trend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={12} />
                    <Tooltip contentStyle={{ background: 'var(--glass-bg-elevated)', border: '1px solid var(--glass-border)' }} />
                    <Line type="monotone" dataKey="score_percentage" name="Score %" stroke="#7c3aed" strokeWidth={3} />
                    <Line type="monotone" dataKey="accuracy_percentage" name="Accuracy %" stroke="#06b6d4" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-card">
              <h3 style={{ margin: '0 0 12px' }}>Subject-wise Average (%)</h3>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={analytics?.subject_performance || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="subject" stroke="var(--text-muted)" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={12} />
                    <Tooltip contentStyle={{ background: 'var(--glass-bg-elevated)', border: '1px solid var(--glass-border)' }} />
                    <Bar dataKey="average_score" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="glass-card p-card">
            <h3 style={{ margin: '0 0 12px' }}>Completed Test Results</h3>
            <div className="table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Type</th>
                    <th>Mode</th>
                    <th>Marks</th>
                    <th>Score %</th>
                    <th>Accuracy</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedItems.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.test_name}</strong><div className="text-muted text-sm">{r.examination_name}</div></td>
                      <td>{r.test_type_name}</td>
                      <td>
                        <span className={`badge ${r.source_mode === 'online_mcq' ? 'badge-info' : 'badge-violet'}`}>
                          {r.source_mode === 'online_mcq' ? 'Online MCQ' : 'Manual / Offline'}
                        </span>
                      </td>
                      <td>{r.marks_obtained} / {r.maximum_marks}</td>
                      <td><strong>{r.score_percentage}%</strong></td>
                      <td>{r.accuracy_percentage}%</td>
                      <td><StatusBadge status={r.passed ? 'passed' : 'failed'} /></td>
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
        </>
      )}
    </div>
  );
};
