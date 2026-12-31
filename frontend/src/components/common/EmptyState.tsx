import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => (
  <div className="glass-card p-card" style={{ textAlign: 'center', padding: '40px 20px' }}>
    <div style={{ display: 'inline-flex', padding: 14, borderRadius: '50%', background: 'rgba(124,58,237,0.15)', marginBottom: 12 }}>
      <Inbox size={28} color="#a78bfa" />
    </div>
    <h4 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>{title}</h4>
    <p className="text-muted text-sm" style={{ margin: '0 auto 16px', maxWidth: 420 }}>{description}</p>
    {action}
  </div>
);
