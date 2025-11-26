import React from 'react';
import './ErrorModal.css';

const ErrorModal = ({ message, onClose }) => {
  if (!message) return null;
  return (
    <div className="error-modal-overlay" onClick={onClose}>
      <div className="error-modal-content" onClick={e => e.stopPropagation()}>
        <div className="error-icon">⚠️</div>
        <h3>Hoppla!</h3>
        <p>{message}</p>
        <button onClick={onClose}>Verstanden</button>
      </div>
    </div>
  );
};
export default ErrorModal;