import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  fallbackTo?: string;
  tooltip?: string;
}

export const BackButton: React.FC<BackButtonProps> = ({ fallbackTo = '/', tooltip = 'Go Back' }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  };

  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm btn-icon"
      onClick={handleBack}
      data-tooltip={tooltip}
      aria-label={tooltip}
    >
      <ArrowLeft size={16} />
    </button>
  );
};
