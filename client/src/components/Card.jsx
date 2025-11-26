import React from 'react';
import './Card.css';

const Card = ({ card, onClick, isSelected, isNew, onDragStart }) => {
  if (!card) return <div className="card-placeholder" onClick={onClick}><div className="card-back">Phase 10</div></div>;
  const isWild = card.type === 'WILD';
  const colorClass = card.color ? card.color.toLowerCase() : 'wild';

  return (
    <div 
      className={`card ${colorClass} ${isSelected ? 'selected' : ''} ${isNew ? 'newly-drawn' : ''}`} 
      onClick={() => onClick && onClick(card)}
      draggable={!!onDragStart}
      onDragStart={onDragStart}
    >
      <div className="corner-tl">{isWild ? '★' : card.value}</div>
      <div className="card-center">{isWild ? '★' : card.value}</div>
      <div className="corner-br">{isWild ? '★' : card.value}</div>
    </div>
  );
};
export default Card;