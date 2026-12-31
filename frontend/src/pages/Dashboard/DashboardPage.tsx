import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Award,
  Flame,
  Play,
  ListTodo,
  ClipboardList,
} from 'lucide-react';
import { reportService } from '../../services/reportService';
import { syllabusService } from '../../services/syllabusService';
import { studyService } from '../../services/studyService';
import { testService } from '../../services/testService';
import { useAuth } from '../../contexts/AuthContext';
import { CircularProgress } from '../../components/common/CircularProgress';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';

export const DashboardPage: React.FC = () => {
  const { profile, activeExaminationId, setActiveExaminationId } = useAuth();
  const navigate = useNavigate();

  const [exams, setExams] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedExam, setSelectedExam] = useState(activeExaminationId || '');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  const [summary, setSummary] = useState<any>(null);
  const [weeklyData, setWeeklyData] = useState<any[]>([]);
  const [subjectProgress, setSubjectProgress] = useState<any[]>([]);
  const [testStats, setTestStats] = useState<any>({});
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [sumRes, weekRes, subjRes, testAn] = await Promise.all([
        reportService.getDashboardSummary(selectedExam || undefined, selectedDate),
        reportService.getWeeklyAnalytics(selectedExam || undefined, selectedDate),
        reportService.getSubjectProgress(selectedExam || undefined),
        testService.getAnalytics(selectedExam ? { examination: selectedExam } : undefined),
      ]);
      setSummary(sumRes);
      setWeeklyData(weekRes);
      setSubjectProgress(subjRes);
      setTestStats(testAn?.summary || {});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    syllabusService.getExaminations().then(setExams).catch(() => {});
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [selectedExam, selectedDate]);

  const handleQuickCompleteSession = async (session: any) => {
    if (session.sub_topic_id) {
      await studyService.updateProgress({
        sub_topic: session.sub_topic_id,
        schedule: session.id,
        completion_percentage: 100,
        actual_duration_minutes: session.planned_duration_minutes,
        status: 'completed',
        study_date: selectedDate,
      });
    } else {
      await studyService.markScheduleStatus(session.id, 'completed');
    }
    loadDashboard();
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const userName = profile?.full_name || profile?.username || 'Aspirant';

  const kpis = summary?.kpis || {};
  const weeklyHoursTotal = weeklyData.reduce((acc, d) => acc + (Number(d.hours) || 0), 0).toFixed(1);
  const hasAnyData = (kpis.total_examinations || 0) > 0;

  return (
    <div>
      {/* 3. Compact Dashboard Header */}
      <div className="erp-card p-card mb-16">
        <div className="flex-between" style={{ gap: 12 }}>
          <div>
            <h1 className="page-title">
              {greeting}, {userName}
            </h1>
          </div>

          <div className="flex-row">
            <select
              className="form-control"
              style={{ width: 'auto', minWidth: 165 }}
              value={selectedExam}
              onChange={(e) => {
                setSelectedExam(e.target.value);
                setActiveExaminationId(e.target.value);
              }}
              aria-label="Filter by examination"
            >
              <option value="">All Examinations</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </select>
            <input
              type="date"
              className="form-control"
              style={{ width: 'auto' }}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter by date"
            />
          </div>
        </div>

        {/* Compact Overview Strip */}
        <div
          className="flex-row"
          style={{
            marginTop: 12,
            paddingTop: 10,
            borderTop: '1px solid var(--border-color)',
            gap: 20,
            fontSize: 12.5,
          }}
        >
          <span>Weekly Study: <strong>{weeklyHoursTotal} hrs</strong></span>
          <span>Topics Completed: <strong>{kpis.completed_topics ?? 0}</strong></span>
          <span>Upcoming Tests: <strong>{kpis.upcoming_tests ?? 0}</strong></span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Flame size={14} color="var(--warning)" /> Streak: <strong>{kpis.study_streak ?? 0} days</strong>
          </span>
        </div>
      </div>

      {/* 4. 6 Compact KPI Cards */}
      <div className="grid-kpi mb-16">
        <div className="erp-card p-card" style={{ minHeight: 106 }}>
          <div className="flex-between">
            <span className="text-muted" style={{ fontSize: 12, fontWeight: 600 }}>Overall Progress</span>
            <BookOpen size={16} color="var(--primary)" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, margin: '6px 0' }}>{kpis.overall_percentage ?? 0}%</div>
          <div className="progress-track" style={{ height: 5 }}>
            <div className="progress-fill" style={{ width: `${kpis.overall_percentage ?? 0}%` }} />
          </div>
        </div>

        <div className="erp-card p-card" style={{ minHeight: 106 }}>
          <div className="flex-between">
            <span className="text-muted" style={{ fontSize: 12, fontWeight: 600 }}>Completed Topics</span>
            <CheckCircle2 size={16} color="var(--success)" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, margin: '6px 0 2px' }}>{kpis.completed_topics ?? 0}</div>
          <div className="text-muted" style={{ fontSize: 11.5 }}>of {kpis.total_subtopics ?? 0} subtopics</div>
        </div>

        <div className="erp-card p-card" style={{ minHeight: 106 }}>
          <div className="flex-between">
            <span className="text-muted" style={{ fontSize: 12, fontWeight: 600 }}>Pending Topics</span>
            <ListTodo size={16} color="var(--warning)" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, margin: '6px 0 2px' }}>{kpis.pending_topics ?? 0}</div>
          <div className="text-muted" style={{ fontSize: 11.5 }}>{kpis.revision_pending ?? 0} revisions due</div>
        </div>

        <div className="erp-card p-card" style={{ minHeight: 106 }}>
          <div className="flex-between">
            <span className="text-muted" style={{ fontSize: 12, fontWeight: 600 }}>Study Hours</span>
            <Clock size={16} color="var(--primary)" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, margin: '6px 0 2px' }}>{kpis.today_actual_hours ?? 0}h</div>
          <div className="text-muted" style={{ fontSize: 11.5 }}>Planned: {kpis.today_planned_hours ?? 0}h today</div>
        </div>

        <div className="erp-card p-card" style={{ minHeight: 106 }}>
          <div className="flex-between">
            <span className="text-muted" style={{ fontSize: 12, fontWeight: 600 }}>Tests Completed</span>
            <ClipboardList size={16} color="var(--primary)" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, margin: '6px 0 2px' }}>{testStats.total_tests_completed ?? 0}</div>
          <div className="text-muted" style={{ fontSize: 11.5 }}>{kpis.upcoming_tests ?? 0} upcoming</div>
        </div>

        <div className="erp-card p-card" style={{ minHeight: 106 }}>
          <div className="flex-between">
            <span className="text-muted" style={{ fontSize: 12, fontWeight: 600 }}>Avg Test Score</span>
            <Award size={16} color="var(--success)" />
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, margin: '6px 0 2px' }}>{kpis.average_test_score ?? 0}%</div>
          <div className="text-muted" style={{ fontSize: 11.5 }}>Accuracy: {testStats.average_accuracy ?? 0}%</div>
        </div>
      </div>

      {!loading && !hasAnyData ? (
        <EmptyState
          title="Get Started with PrepTrack ERP"
          description="Create your first competitive examination profile (UPSC, TNPSC, SSC, Banking, etc.) to unlock syllabus tracking, schedules, and analytics."
          action={
            <button type="button" className="btn btn-primary" onClick={() => navigate('/examinations')}>
              Add First Examination
            </button>
          }
        />
      ) : (
        /* 6. Balanced Multi-Column Analytics Layout */
        <div className="dashboard-columns">
          {/* Main Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Overall & Subject-wise Progress */}
            <div className="erp-card p-card">
              <div className="flex-between mb-16">
                <h2 className="section-title">Syllabus &amp; Subject Progress</h2>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/syllabus')}>
                  Open Syllabus
                </button>
              </div>
              <div className="flex-row" style={{ gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
                <CircularProgress percentage={kpis.overall_percentage ?? 0} label="Coverage" />
                <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {subjectProgress.length === 0 ? (
                    <p className="text-muted text-sm">No subjects added yet.</p>
                  ) : (
                    subjectProgress.slice(0, 5).map((s) => (
                      <div key={s.subject_id}>
                        <div className="flex-between" style={{ fontSize: 12.5, marginBottom: 3 }}>
                          <span style={{ fontWeight: 600 }}>{s.subject_name}</span>
                          <span className="text-muted">{s.completed_subtopics}/{s.total_subtopics} ({s.percentage}%)</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${s.percentage}%` }} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Weekly Study Hours Chart */}
            <div className="erp-card p-card">
              <div className="flex-between mb-16">
                <h2 className="section-title">Weekly Study Hours (Actual)</h2>
                <span className="badge badge-info">{weeklyHoursTotal} hrs total</span>
              </div>
              <div style={{ width: '100%', height: 210 }}>
                <ResponsiveContainer>
                  <BarChart data={weeklyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                    <XAxis dataKey="day" stroke="var(--text-muted)" fontSize={12} />
                    <YAxis stroke="var(--text-muted)" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--card-bg)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="hours" fill="#26C6C9" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Recent Activity & Overdue Schedule */}
            <div className="grid-2">
              <div className="erp-card p-card">
                <h2 className="section-title mb-16">Recent Study Activity</h2>
                {(summary?.recent_activity || []).length === 0 ? (
                  <p className="text-muted text-sm">No study logs recorded yet.</p>
                ) : (
                  summary.recent_activity.slice(0, 5).map((r: any) => (
                    <div key={r.id} className="flex-between text-sm" style={{ padding: '7px 0', borderBottom: '1px solid var(--border-color)' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>{r.title}</div>
                        <div className="text-muted" style={{ fontSize: 11.5 }}>{r.detail}</div>
                      </div>
                      <span className="text-muted" style={{ fontSize: 11.5 }}>{r.date}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="erp-card p-card">
                <div className="flex-between mb-16">
                  <h2 className="section-title">Pending / Overdue</h2>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/study-planner')}>
                    Planner
                  </button>
                </div>
                {(summary?.overdue_activities || []).length === 0 ? (
                  <p className="text-muted text-sm">No overdue sessions.</p>
                ) : (
                  summary.overdue_activities.slice(0, 5).map((o: any) => (
                    <div key={o.id} className="flex-between text-sm" style={{ padding: '7px 0', borderBottom: '1px solid var(--border-color)' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>{o.title}</div>
                        <div className="text-muted" style={{ fontSize: 11.5 }}>{o.subject_name} • {o.study_date}</div>
                      </div>
                      <StatusBadge status="overdue" />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Secondary Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Today's Study Plan */}
            <div className="erp-card p-card">
              <div className="flex-between mb-16">
                <h2 className="section-title">Today's Study Plan</h2>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/study-planner')}>
                  Manage
                </button>
              </div>
              {(summary?.today_study_plan || []).length === 0 ? (
                <p className="text-muted text-sm">No sessions planned for {selectedDate}.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {summary.today_study_plan.map((item: any) => (
                    <div key={item.id} style={{ padding: '9px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--card-bg-subtle)' }} className="flex-between">
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{item.title}</div>
                        <div className="text-muted" style={{ fontSize: 11.5 }}>
                          {item.subject_name} • {item.start_time}–{item.end_time}
                        </div>
                      </div>
                      {item.status !== 'completed' ? (
                        <button type="button" className="btn btn-primary btn-sm btn-icon" onClick={() => handleQuickCompleteSession(item)} data-tooltip="Mark Completed" aria-label="Mark Completed">
                          <Play size={12} />
                        </button>
                      ) : (
                        <StatusBadge status="completed" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Daily Goal Progress */}
            <div className="erp-card p-card">
              <div className="flex-between mb-16">
                <h2 className="section-title">Daily Goal Progress</h2>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/goals')}>
                  Goals
                </button>
              </div>
              <div className="flex-between text-sm" style={{ marginBottom: 6 }}>
                <span>Actual: <strong>{kpis.today_actual_hours ?? 0}h</strong></span>
                <span className="text-muted">Planned: {kpis.today_planned_hours ?? 0}h</span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      kpis.today_planned_hours > 0
                        ? (kpis.today_actual_hours / kpis.today_planned_hours) * 100
                        : kpis.today_actual_hours > 0
                        ? 100
                        : 0
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Upcoming Tests & Pending Revisions */}
            <div className="erp-card p-card">
              <div className="flex-between mb-16">
                <h2 className="section-title">Upcoming Activities</h2>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/revisions')}>
                  Revisions
                </button>
              </div>
              {(summary?.upcoming_activities || []).length === 0 ? (
                <p className="text-muted text-sm">No upcoming tests or revisions.</p>
              ) : (
                summary.upcoming_activities.slice(0, 6).map((a: any, i: number) => (
                  <div key={i} className="flex-between text-sm" style={{ padding: '7px 0', borderBottom: '1px solid var(--border-color)' }}>
                    <span>
                      <span className="badge badge-info" style={{ marginRight: 6 }}>{a.type}</span>
                      {a.title}
                    </span>
                    <span className="text-muted" style={{ fontSize: 11.5 }}>{a.date}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
