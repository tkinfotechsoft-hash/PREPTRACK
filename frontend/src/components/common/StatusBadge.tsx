import React from 'react';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = (status || '').toLowerCase();
  let cls = 'badge-muted';
  if (['completed', 'achieved', 'passed', 'active'].includes(s)) cls = 'badge-success';
  else if (['in_progress', 'preparing', 'scheduled', 'planned', 'partial'].includes(s)) cls = 'badge-info';
  else if (['needs_revision', 'pending', 'planning'].includes(s)) cls = 'badge-warning';
  else if (['overdue', 'missed', 'cancelled', 'failed', 'error'].includes(s)) cls = 'badge-error';
  else if (['submitted', 'auto_submitted'].includes(s)) cls = 'badge-violet';

  return <span className={`badge ${cls}`}>{status.replace(/_/g, ' ')}</span>;
};
