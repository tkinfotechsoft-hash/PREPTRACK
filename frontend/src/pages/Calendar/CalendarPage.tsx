import React, { useEffect, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import { Plus, Trash2 } from 'lucide-react';
import { calendarService } from '../../services/calendarService';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';

export const CalendarPage: React.FC = () => {
  const toast = useToast();
  const [events, setEvents] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [form, setForm] = useState({
    title: '',
    event_type: 'custom',
    start_datetime: '',
    end_datetime: '',
    description: '',
    color: '#7c3aed',
  });

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  const load = async () => {
    const data = await calendarService.getEvents();
    setEvents(
      data.map((ev: any) => ({
        id: ev.id,
        title: ev.title,
        start: ev.start_datetime,
        end: ev.end_datetime,
        allDay: ev.all_day,
        backgroundColor: ev.color,
        borderColor: ev.color,
        extendedProps: ev,
      }))
    );
  };

  useEffect(() => {
    load();
  }, []);

  const handleDateClick = (arg: any) => {
    const dateStr = arg.dateStr.slice(0, 10);
    setSelectedEvent(null);
    setForm({
      title: '',
      event_type: 'custom',
      start_datetime: `${dateStr}T09:00`,
      end_datetime: `${dateStr}T10:00`,
      description: '',
      color: '#7c3aed',
    });
    setModalOpen(true);
  };

  const handleEventClick = (arg: any) => {
    const ev = arg.event.extendedProps;
    setSelectedEvent(ev);
    setForm({
      title: ev.title,
      event_type: ev.event_type,
      start_datetime: ev.start_datetime.slice(0, 16),
      end_datetime: ev.end_datetime.slice(0, 16),
      description: ev.description || '',
      color: ev.color || '#7c3aed',
    });
    setModalOpen(true);
  };

  const handleEventDrop = async (arg: any) => {
    await calendarService.updateEvent(arg.event.id, {
      start_datetime: arg.event.start.toISOString(),
      end_datetime: (arg.event.end || arg.event.start).toISOString(),
    });
    toast.success('Event rescheduled and synced.');
    load();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      start_datetime: new Date(form.start_datetime).toISOString(),
      end_datetime: new Date(form.end_datetime).toISOString(),
    };
    if (selectedEvent) {
      await calendarService.updateEvent(selectedEvent.id, payload);
      toast.success('Calendar event updated.');
    } else {
      await calendarService.createEvent(payload);
      toast.success('Calendar activity added.');
    }
    setModalOpen(false);
    load();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Calendar Management</h1>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-icon"
          data-tooltip="Add Activity"
          aria-label="Add Activity"
          onClick={() => {
            const today = new Date().toISOString().slice(0, 10);
            setSelectedEvent(null);
            setForm({
              title: '',
              event_type: 'custom',
              start_datetime: `${today}T09:00`,
              end_datetime: `${today}T10:00`,
              description: '',
              color: '#7c3aed',
            });
            setModalOpen(true);
          }}
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="glass-card p-card" style={{ overflowX: 'auto' }}>
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView={isMobile ? 'listWeek' : 'dayGridMonth'}
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: isMobile ? 'listWeek,dayGridMonth' : 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
          }}
          editable
          selectable
          events={events}
          dateClick={handleDateClick}
          eventClick={handleEventClick}
          eventDrop={handleEventDrop}
          height="auto"
        />
      </div>

      <Modal open={modalOpen} title={selectedEvent ? 'Edit Calendar Event' : 'Add Calendar Activity'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Event Type</label>
              <select className="form-control" value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value })}>
                <option value="study_session">Study Session</option>
                <option value="revision">Revision</option>
                <option value="online_test">Online Test</option>
                <option value="offline_test">Offline Test</option>
                <option value="exam_date">Examination Date</option>
                <option value="personal_goal">Personal Goal</option>
                <option value="custom">Custom Activity</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Color</label>
              <input type="color" className="form-control" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
            </div>
          </div>
          <div className="grid-2">
            <div className="form-group"><label className="form-label">Start *</label><input type="datetime-local" required className="form-control" value={form.start_datetime} onChange={(e) => setForm({ ...form, start_datetime: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">End *</label><input type="datetime-local" required className="form-control" value={form.end_datetime} onChange={(e) => setForm({ ...form, end_datetime: e.target.value })} /></div>
          </div>
          <div className="form-group"><label className="form-label">Description</label><textarea className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="flex-between">
            {selectedEvent ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  await calendarService.deleteEvent(selectedEvent.id);
                  setModalOpen(false);
                  load();
                }}
              >
                <Trash2 size={16} /> Delete
              </button>
            ) : <span />}
            <div className="flex-row">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Event</button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
