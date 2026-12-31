import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlarmClock, BellRing, Clock, X } from 'lucide-react';
import { studyService } from '../../services/studyService';
import { useToast } from '../../contexts/ToastContext';

const TRIGGERED_KEY = 'preptrack_triggered_alarms';

export function playAlarmChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 783.99, 987.77]; // D5, G5, B5 pleasant chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.18);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + idx * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.18);
      osc.stop(ctx.currentTime + idx * 0.18 + 0.46);
    });
  } catch {
    // Ignore autoplay restrictions before user interaction
  }
}

function getTriggeredMap(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(TRIGGERED_KEY) || '{}');
  } catch {
    return {};
  }
}

function markTriggered(key: string, untilMs = 0) {
  const map = getTriggeredMap();
  map[key] = untilMs || Date.now();
  localStorage.setItem(TRIGGERED_KEY, JSON.stringify(map));
}

export const StudyAlarmMonitor: React.FC = () => {
  const toast = useToast();
  const [activeAlarm, setActiveAlarm] = useState<any>(null);
  const schedulesRef = useRef<any[]>([]);

  const fetchTodaySchedules = async () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const list = await studyService.getSchedules({ study_date: today });
      schedulesRef.current = Array.isArray(list) ? list : [];
    } catch {
      // Ignore network errors during background poll
    }
  };

  const triggerAlarmForSession = (session: any) => {
    playAlarmChime();
    setActiveAlarm(session);
    const title = session.title || session.sub_topic_title || 'Study Session';
    const timeRange = `${session.start_time?.slice(0, 5) || ''} – ${session.end_time?.slice(0, 5) || ''}`;
    toast.warning(`Study Alarm: "${title}" (${timeRange}) is starting now!`);

    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('PrepTrack Study Alarm', {
        body: `${title} (${timeRange})`,
        icon: '/favicon.svg',
      });
    }
  };

  useEffect(() => {
    fetchTodaySchedules();
    const onUpdated = () => fetchTodaySchedules();
    const onTestAlarm = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      triggerAlarmForSession(
        detail || {
          id: 'test-alarm',
          title: 'Scheduled Study Session',
          subject_name: 'PrepTrack Reminder',
          start_time: new Date().toTimeString().slice(0, 5),
          end_time: new Date(Date.now() + 3600000).toTimeString().slice(0, 5),
          session_type: 'new_learning',
        }
      );
    };

    window.addEventListener('preptrack:schedules-updated', onUpdated);
    window.addEventListener('preptrack:test-alarm', onTestAlarm);

    const refreshInterval = setInterval(fetchTodaySchedules, 60000);
    const checkInterval = setInterval(() => {
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const triggered = getTriggeredMap();

      for (const s of schedulesRef.current) {
        if (!['planned', 'partial'].includes(s.status) || s.study_date !== today) continue;
        const [hh, mm] = (s.start_time || '').split(':').map(Number);
        if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
        const schedMins = hh * 60 + mm;

        // Trigger when current time matches scheduled start time (within 0–2 minutes)
        if (nowMins >= schedMins && nowMins <= schedMins + 2) {
          const key = `${s.id}:${today}`;
          const prev = triggered[key];
          if (!prev || (prev > 1e12 && Date.now() >= prev && prev !== Date.now())) {
            // If snoozed until a future timestamp, only fire once Date.now() >= prev
            if (prev && Date.now() < prev) continue;
            if (prev && Date.now() - prev > 10 * 60 * 1000) continue;
            markTriggered(key, Date.now() + 24 * 60 * 60 * 1000);
            triggerAlarmForSession(s);
            break;
          }
        }
      }
    }, 10000);

    return () => {
      window.removeEventListener('preptrack:schedules-updated', onUpdated);
      window.removeEventListener('preptrack:test-alarm', onTestAlarm);
      clearInterval(refreshInterval);
      clearInterval(checkInterval);
    };
  }, []);

  if (!activeAlarm) return null;

  const handleSnooze = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (activeAlarm.id !== 'test-alarm') {
      markTriggered(`${activeAlarm.id}:${today}`, Date.now() + 5 * 60 * 1000);
    }
    toast.info('Alarm snoozed for 5 minutes.');
    setActiveAlarm(null);
  };

  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: 1800 }} role="dialog" aria-modal="true">
      <div
        className="glass-card-elevated"
        style={{
          width: '100%',
          maxWidth: 420,
          padding: 22,
          borderTop: '4px solid var(--primary)',
        }}
      >
        <div className="flex-between" style={{ marginBottom: 12 }}>
          <div className="flex-row">
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'var(--accent)',
                color: 'var(--accent-text)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlarmClock size={20} />
            </span>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Study Schedule Alarm</h3>
              <span className="text-muted" style={{ fontSize: 12 }}>Time to start your session</span>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => setActiveAlarm(null)}
            aria-label="Close alarm"
          >
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 8,
            background: 'var(--card-bg-subtle)',
            border: '1px solid var(--border-color)',
            marginBottom: 16,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>
            {activeAlarm.title || activeAlarm.sub_topic_title || 'Study Session'}
          </div>
          <div className="text-muted text-sm" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={13} />
            <span>
              {activeAlarm.start_time?.slice(0, 5)} – {activeAlarm.end_time?.slice(0, 5)}
              {activeAlarm.subject_name ? ` • ${activeAlarm.subject_name}` : ''}
            </span>
          </div>
        </div>

        <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSnooze}>
            Snooze 5m
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveAlarm(null)}>
            <BellRing size={14} /> Start Studying
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
