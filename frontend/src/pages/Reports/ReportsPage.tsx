import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { reportService } from '../../services/reportService';
import { syllabusService } from '../../services/syllabusService';
import { BackButton } from '../../components/common/BackButton';

export const ReportsPage: React.FC = () => {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [exams, setExams] = useState<any[]>([]);
  const [examId, setExamId] = useState('');
  const [report, setReport] = useState<any>(null);

  useEffect(() => {
    syllabusService.getExaminations().then(setExams);
  }, []);

  useEffect(() => {
    reportService.getReport(period, examId || undefined).then(setReport);
  }, [period, examId]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
        </div>
        <div className="flex-row">
          <button type="button" className="btn btn-danger btn-sm" onClick={() => reportService.exportReport(period, 'pdf', examId || undefined)}>
            <Download size={15} /> PDF
          </button>
          <button type="button" className="btn btn-success btn-sm" onClick={() => reportService.exportReport(period, 'xlsx', examId || undefined)}>
            <Download size={15} /> Excel
          </button>
          <button type="button" className="btn btn-info btn-sm" onClick={() => reportService.exportReport(period, 'csv', examId || undefined)}>
            <Download size={15} /> CSV
          </button>
        </div>
      </div>

      <div className="glass-card p-card mb-16 flex-between">
        <div className="flex-row">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button key={p} type="button" className={`btn btn-sm ${period === p ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setPeriod(p)}>
              {p.charAt(0).toUpperCase() + p.slice(1)} Report
            </button>
          ))}
        </div>
        <select className="form-control" style={{ width: 'auto' }} value={examId} onChange={(e) => setExamId(e.target.value)}>
          <option value="">All Examinations</option>
          {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
        </select>
      </div>

      {report && (
        <>
          <div className="grid-kpi mb-16">
            <div className="glass-card p-card"><div className="text-muted text-sm">Planned / Completed Topics</div><strong>{report.planned_topics} / {report.completed_topics}</strong></div>
            <div className="glass-card p-card"><div className="text-muted text-sm">Actual Study Hours</div><strong>{report.actual_study_hours} hrs (Planned {report.planned_study_hours}h)</strong></div>
            <div className="glass-card p-card"><div className="text-muted text-sm">Tests / Avg Score</div><strong>{report.tests_completed} / {report.average_test_score}%</strong></div>
            <div className="glass-card p-card"><div className="text-muted text-sm">Revisions / Streak</div><strong>{report.revisions_completed} / {report.study_streak}d</strong></div>
          </div>

          <div className="grid-2">
            <div className="glass-card p-card">
              <h3 style={{ margin: '0 0 12px' }}>Study Hours Breakdown</h3>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={report.daily_breakdown || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="day" stroke="var(--text-muted)" fontSize={12} />
                    <YAxis stroke="var(--text-muted)" fontSize={12} />
                    <Tooltip contentStyle={{ background: 'var(--glass-bg-elevated)', border: '1px solid var(--glass-border)' }} />
                    <Bar dataKey="hours" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-card">
              <h3 style={{ margin: '0 0 12px' }}>Subject Completion</h3>
              <div className="table-wrap">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Completed</th>
                      <th>Progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.subject_breakdown || []).map((s: any, idx: number) => (
                      <tr key={idx}>
                        <td>{s.subject}</td>
                        <td>{s.completed_subtopics} / {s.total_subtopics}</td>
                        <td><strong>{s.percentage}%</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
