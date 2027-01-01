import React, { useEffect, useState } from 'react';
import { Save, Download, KeyRound, Camera } from 'lucide-react';
import { authService } from '../../services/authService';
import { reportService } from '../../services/reportService';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { getApiErrorMessage } from '../../utils/apiError';

export const SettingsPage: React.FC = () => {
  const { profile, settings, refreshProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();

  const [profForm, setProfForm] = useState({ full_name: '', email: '', bio: '' });
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [settForm, setSettForm] = useState({
    daily_study_target_hours: 6,
    preferred_start_time: '06:00',
    preferred_end_time: '22:00',
    default_session_duration_minutes: 60,
    revision_intervals: '1, 7, 15, 30',
    auto_revision_suggestions: true,
    timezone: 'Asia/Kolkata',
    date_format: 'DD/MM/YYYY',
    week_start_day: 'Monday',
  });
  const [pwForm, setPwForm] = useState({ old_password: '', new_password: '' });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (profile) {
      setProfForm({ full_name: profile.full_name || '', email: profile.email || '', bio: profile.bio || '' });
      setPreviewUrl(profile.profile_image || null);
    }
    if (settings) {
      setSettForm({
        daily_study_target_hours: Number(settings.daily_study_target_hours),
        preferred_start_time: settings.preferred_start_time?.slice(0, 5) || '06:00',
        preferred_end_time: settings.preferred_end_time?.slice(0, 5) || '22:00',
        default_session_duration_minutes: settings.default_session_duration_minutes,
        revision_intervals: (settings.revision_intervals || [1, 7, 15, 30]).join(', '),
        auto_revision_suggestions: settings.auto_revision_suggestions,
        timezone: settings.timezone || 'Asia/Kolkata',
        date_format: settings.date_format || 'DD/MM/YYYY',
        week_start_day: settings.week_start_day || 'Monday',
      });
    }
  }, [profile, settings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileFile) {
      const formData = new FormData();
      formData.append('full_name', profForm.full_name);
      formData.append('email', profForm.email);
      formData.append('bio', profForm.bio);
      formData.append('profile_image', profileFile);
      await authService.updateProfile(formData);
      setProfileFile(null);
    } else {
      await authService.updateProfile(profForm);
    }
    await refreshProfile();
    setMsg('Profile updated!');
    toast.success('Profile updated!');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const intervals = settForm.revision_intervals
      .split(',')
      .map((x) => parseInt(x.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n > 0);
    await authService.updateSettings({
      ...settForm,
      revision_intervals: intervals.length ? intervals : [1, 7, 15, 30],
      theme_mode: theme,
      week_start_day: settForm.week_start_day as 'Monday' | 'Sunday',
    });
    await refreshProfile();
    setMsg('Preferences saved!');
    toast.success('Preferences saved!');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authService.changePassword(pwForm.old_password, pwForm.new_password);
      setPwForm({ old_password: '', new_password: '' });
      setMsg('Password changed successfully!');
      toast.success('Password changed successfully!');
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, 'Failed to update password.'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => reportService.downloadBackup()}>
          <Download size={16} /> Export JSON Backup
        </button>
      </div>

      {msg && <div className="badge badge-success mb-16" style={{ padding: 10 }}>{msg}</div>}

      <div className="grid-2 mb-16">
        <div className="glass-card p-card">
          <h3 style={{ margin: '0 0 14px' }}>Profile</h3>
          <form onSubmit={handleSaveProfile}>
            <div className="flex-row mb-16" style={{ gap: 14 }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  background: 'var(--accent)',
                  color: 'var(--accent-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 22,
                  border: '2px solid var(--primary)',
                  flexShrink: 0,
                }}
              >
                {previewUrl ? (
                  <img src={previewUrl} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (profForm.full_name || profile?.username || 'A')[0].toUpperCase()
                )}
              </div>
              <div>
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Camera size={14} /> Upload Photo
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setProfileFile(f);
                        setPreviewUrl(URL.createObjectURL(f));
                      }
                    }}
                  />
                </label>
                <div className="text-muted" style={{ fontSize: 11.5, marginTop: 4 }}>PNG, JPG up to 5MB</div>
              </div>
            </div>
            <div className="form-group"><label className="form-label">Full Name</label><input className="form-control" value={profForm.full_name} onChange={(e) => setProfForm({ ...profForm, full_name: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Email</label><input type="email" className="form-control" value={profForm.email} onChange={(e) => setProfForm({ ...profForm, email: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Bio / Goal Statement</label><textarea className="form-control" value={profForm.bio} onChange={(e) => setProfForm({ ...profForm, bio: e.target.value })} /></div>
            <button type="submit" className="btn btn-primary"><Save size={16} /> Save Profile</button>
          </form>
        </div>

        <div className="glass-card p-card">
          <h3 style={{ margin: '0 0 14px' }}>Study, Revision & Localization</h3>
          <form onSubmit={handleSaveSettings}>
            <div className="grid-2">
              <div className="form-group"><label className="form-label">Daily Target (Hours)</label><input type="number" step="0.5" className="form-control" value={settForm.daily_study_target_hours} onChange={(e) => setSettForm({ ...settForm, daily_study_target_hours: Number(e.target.value) })} /></div>
              <div className="form-group"><label className="form-label">Default Session (Mins)</label><input type="number" className="form-control" value={settForm.default_session_duration_minutes} onChange={(e) => setSettForm({ ...settForm, default_session_duration_minutes: Number(e.target.value) })} /></div>
            </div>
            <div className="form-group"><label className="form-label">Revision Intervals (Days)</label><input className="form-control" value={settForm.revision_intervals} onChange={(e) => setSettForm({ ...settForm, revision_intervals: e.target.value })} /></div>
            <div className="grid-2">
              <div className="form-group"><label className="form-label">Timezone</label><input className="form-control" value={settForm.timezone} onChange={(e) => setSettForm({ ...settForm, timezone: e.target.value })} /></div>
              <div className="form-group">
                <label className="form-label">Theme</label>
                <select className="form-control" value={theme} onChange={(e) => setTheme(e.target.value as 'dark' | 'light')}>
                  <option value="dark">Dark Glassmorphism</option>
                  <option value="light">Light Glassmorphism</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-primary"><Save size={16} /> Save Preferences</button>
          </form>
        </div>
      </div>

      <div className="glass-card p-card" style={{ maxWidth: 480 }}>
        <h3 style={{ margin: '0 0 14px' }}>Change Password</h3>
        <form onSubmit={handlePasswordChange}>
          <div className="form-group"><label className="form-label">Current Password</label><input type="password" required className="form-control" value={pwForm.old_password} onChange={(e) => setPwForm({ ...pwForm, old_password: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">New Password (min 8 chars)</label><input type="password" required minLength={8} className="form-control" value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} /></div>
          <button type="submit" className="btn btn-secondary"><KeyRound size={16} /> Update Password</button>
        </form>
      </div>
    </div>
  );
};
