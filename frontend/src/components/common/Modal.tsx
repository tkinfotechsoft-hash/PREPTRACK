import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: 1400 }} onClick={onClose} role="dialog" aria-modal="true">
      <div className="glass-card-elevated modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="flex-between mb-16">
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>{title}</h3>
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
};
