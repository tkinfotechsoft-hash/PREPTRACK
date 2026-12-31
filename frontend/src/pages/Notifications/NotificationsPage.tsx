import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { productivityService } from '../../services/productivityService';
import { EmptyState } from '../../components/common/EmptyState';
import { useToast } from '../../contexts/ToastContext';
import { BackButton } from '../../components/common/BackButton';
import { PaginationBar, usePagination } from '../../components/common/PaginationBar';

export const NotificationsPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const { page, setPage, pageSize, setPageSize, totalItems, totalPages, paginatedItems } = usePagination(items, 10);
  const navigate = useNavigate();

  const load = async () => setItems(await productivityService.getNotifications());

  useEffect(() => {
    load();
  }, []);

  const requestBrowserNotif = async () => {
    if ('Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') toast.success('Browser notifications enabled!');
      else toast.warning('Browser notification permission was not granted.');
    } else {
      toast.error('Browser notifications are not supported on this device.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
        </div>
        <div className="flex-row">
          <button type="button" className="btn btn-info btn-sm btn-icon" onClick={requestBrowserNotif} data-tooltip="Enable Browser Alerts" aria-label="Enable Browser Alerts">
            <Bell size={15} />
          </button>
          <button
            type="button"
            className="btn btn-success btn-sm btn-icon"
            data-tooltip="Mark All Read"
            aria-label="Mark All Read"
            onClick={async () => {
              await productivityService.markAllNotificationsRead();
              toast.success('All notifications marked as read.');
              load();
            }}
          >
            <CheckCheck size={15} />
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState title="All Caught Up" description="No pending alerts or notifications right now." />
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {paginatedItems.map((n) => (
            <div
              key={n.id}
              className="glass-card p-card flex-between"
              style={{ borderColor: !n.is_read ? 'var(--violet)' : undefined }}
            >
              <div>
                <div className="flex-row" style={{ marginBottom: 4 }}>
                  <span className="badge badge-info">{n.notification_type.replace(/_/g, ' ')}</span>
                  <strong>{n.title}</strong>
                  {!n.is_read && <span className="badge badge-violet">Unread</span>}
                </div>
                <div className="text-muted text-sm">{n.message}</div>
              </div>
              <div className="flex-row">
                {n.link_url && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(n.link_url)}>
                    Open
                  </button>
                )}
                {!n.is_read && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={async () => {
                      await productivityService.markNotificationRead(n.id);
                      load();
                    }}
                  >
                    Mark Read
                  </button>
                )}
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
    </div>
  );
};
