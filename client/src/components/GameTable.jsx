import React, { useState, useEffect, useRef } from 'react';
import Card from './Card';
import Confetti from './Confetti'; 
import ErrorModal from './ErrorModal'; 
import { PHASES_DATA } from '../constants';
import { Validator } from '../utils/validator'; 
import './GameTable.css';

const GameTable = ({ socket, room }) => {
  const me = room.players.find(p => p.id === socket.id);
  const activePlayer = room.players[room.activePlayerIdx];
  const isMyTurn = activePlayer.id === socket.id;
  const turnStep = room.turnStep;
  const [winner, setWinner] = useState(null);

  // States
  const [selectedCards, setSelectedCards] = useState([]);
  const [showPhaseInfo, setShowPhaseInfo] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [newCardId, setNewCardId] = useState(null);
  const [validTargets, setValidTargets] = useState([]); 

  // DnD States
  const [dragOverCardIdx, setDragOverCardIdx] = useState(null);
  const [dragOverGroup, setDragOverGroup] = useState(null); 
  const [isDragOverDiscard, setIsDragOverDiscard] = useState(false);

  const prevHandRef = useRef([]);

  useEffect(() => {
      socket.on('gameOver', (winPlayer) => setWinner(winPlayer));
      socket.on('errorMsg', (msg) => setErrorMessage(msg));
      return () => { socket.off('gameOver'); socket.off('errorMsg'); };
  }, [socket]);

  // Highlight new card (2s)
  useEffect(() => {
    const currentHand = me.hand || [];
    const prevHand = prevHandRef.current;
    if (currentHand.length > prevHand.length) {
      const newCard = currentHand.find(c => !prevHand.some(pc => pc.id === c.id));
      if (newCard) {
        setNewCardId(newCard.id);
        setTimeout(() => setNewCardId(null), 2000); 
      }
    }
    prevHandRef.current = currentHand;
  }, [me.hand]);

  // Valid Targets Calculation
  useEffect(() => {
      if (selectedCards.length === 1 && me.laidPhase && isMyTurn && turnStep === 'ACTION') {
          const card = selectedCards[0];
          const targets = [];
          room.players.forEach(p => {
             if(p.laidPhase && p.phaseCards) {
                 p.phaseCards.forEach((group, gIdx) => {
                     if(Validator.checkHit(group, card)) {
                         targets.push(`${p.id}-${gIdx}`);
                     }
                 });
             }
          });
          setValidTargets(targets);
      } else {
          setValidTargets([]);
      }
  }, [selectedCards, me.laidPhase, isMyTurn, turnStep, room.players]);


  // Actions
  const handleCardClick = (card) => {
    if (selectedCards.find(c => c.id === card.id)) {
      setSelectedCards(selectedCards.filter(c => c.id !== card.id));
    } else {
      if(me.laidPhase && turnStep === 'ACTION') setSelectedCards([card]); 
      else setSelectedCards([...selectedCards, card]);
    }
  };

  const handleLayPhase = () => {
    if (!isMyTurn || turnStep !== 'ACTION') return;
    if (selectedCards.length < 1) { setErrorMessage("Wähle Karten aus."); return; }
    socket.emit('layPhase', { roomId: room.id, cards: selectedCards });
    setSelectedCards([]); 
  };

  const handleDraw = (source) => {
    if (!isMyTurn || turnStep !== 'DRAW') return;
    socket.emit('drawCard', { roomId: room.id, source });
  };
  
  const handleDiscard = () => {
     if (!isMyTurn || turnStep !== 'ACTION') return;
     if(selectedCards.length !== 1) return setErrorMessage("Eine Karte wählen");
     socket.emit('discardCard', { roomId: room.id, cardId: selectedCards[0].id });
     setSelectedCards([]);
  };

  const handleGroupClick = (targetPlayerId, groupIdx) => {
      if(!isMyTurn || turnStep !== 'ACTION') return;
      if(!me.laidPhase) return setErrorMessage("Erst eigene Phase auslegen.");
      if(selectedCards.length !== 1) return setErrorMessage("Eine Karte wählen.");
      
      socket.emit('hitPhase', { 
          roomId: room.id, cardId: selectedCards[0].id, targetPlayerId, groupIdx, insertIndex: null 
      });
      setSelectedCards([]);
  };

  // --- DRAG & DROP HANDLERS ---

  const onDragStart = (e, card, index, source) => { 
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("cardId", card.id);
      e.dataTransfer.setData("index", index);
      e.dataTransfer.setData("source", source);
  };

  const onDragOverHandWrapper = (e, index) => {
      e.preventDefault(); 
      const rect = e.currentTarget.getBoundingClientRect();
      const mid = (rect.left + rect.right) / 2;
      const isAfter = e.clientX > mid;
      if(!dragOverCardIdx || dragOverCardIdx.index !== index || dragOverCardIdx.place !== (isAfter ? 'after' : 'before')) {
          setDragOverCardIdx({ index, place: isAfter ? 'after' : 'before' });
      }
  };

  const onDropHandWrapper = (e, dropIndex) => {
      e.preventDefault();
      setDragOverCardIdx(null);
      const source = e.dataTransfer.getData("source");
      if(source !== 'hand') return;

      const dragIdxString = e.dataTransfer.getData("index");
      if(!dragIdxString) return; 
      const dragIdx = parseInt(dragIdxString);
      if(dragIdx === dropIndex) return;

      let finalDropIndex = dropIndex;
      if (dragOverCardIdx && dragOverCardIdx.place === 'after') finalDropIndex++;
      if (dragIdx < finalDropIndex) finalDropIndex--;

      const newHand = [...me.hand];
      const [draggedCard] = newHand.splice(dragIdx, 1);
      newHand.splice(finalDropIndex, 0, draggedCard);
      
      socket.emit('reorderHand', { roomId: room.id, newHand });
  };

  const onDropDiscard = (e) => {
      e.preventDefault();
      setIsDragOverDiscard(false);
      const cardId = e.dataTransfer.getData("cardId");
      if (!cardId) return;
      if (!isMyTurn || turnStep !== 'ACTION') return setErrorMessage("Du bist nicht dran oder musst erst ziehen.");
      socket.emit('discardCard', { roomId: room.id, cardId });
      setSelectedCards([]);
  };

  const onDragOverGroupCard = (e, player, gIdx, cIdx) => {
      e.preventDefault();
      e.stopPropagation();
      if(!isMyTurn || turnStep !== 'ACTION' || !me.laidPhase) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const mid = (rect.left + rect.right) / 2;
      const isAfter = e.clientX > mid;
      setDragOverGroup({ playerId: player.id, groupIdx: gIdx, insertIndex: isAfter ? cIdx + 1 : cIdx });
  };

  const onDropGroup = (e, player, gIdx) => {
      e.preventDefault();
      e.stopPropagation();
      const cardId = e.dataTransfer.getData("cardId");
      if(!dragOverGroup || !cardId) return;
      socket.emit('hitPhase', { 
          roomId: room.id, cardId, targetPlayerId: player.id, groupIdx: gIdx, insertIndex: dragOverGroup.insertIndex
      });
      setDragOverGroup(null);
      setSelectedCards([]);
  };

  // --- RENDERERS ---

  const renderLaidCards = (player) => {
    if(!player.laidPhase || !player.phaseCards) return null;
    return (
        <div className="laid-phase-container">
            {player.phaseCards.map((group, gIdx) => {
                const isTarget = validTargets.includes(`${player.id}-${gIdx}`);
                return (
                    <div 
                        key={gIdx} 
                        className={`laid-group ${isTarget ? 'valid-hit-target' : ''}`}
                        onClick={() => isTarget && handleGroupClick(player.id, gIdx)}
                    >
                        {group.map((c, cIdx) => {
                            const showIndicator = dragOverGroup && dragOverGroup.playerId === player.id && dragOverGroup.groupIdx === gIdx;
                            const isTargetBefore = showIndicator && dragOverGroup.insertIndex === cIdx;
                            const isTargetAfter = showIndicator && dragOverGroup.insertIndex === cIdx + 1;
                            return (
                                <div key={c.id} style={{position:'relative', display:'flex'}}>
                                    {isTargetBefore && <div className="drop-indicator-vertical" />}
                                    <div 
                                        className={`laid-card ${c.color ? c.color.toLowerCase() : 'wild'}`}
                                        onDragOver={(e) => onDragOverGroupCard(e, player, gIdx, cIdx)}
                                        onDrop={(e) => onDropGroup(e, player, gIdx)}
                                        onDragLeave={() => setDragOverGroup(null)}
                                    >
                                        {c.type === 'WILD' ? '★' : c.value}
                                    </div>
                                    {isTargetAfter && cIdx === group.length - 1 && <div className="drop-indicator-vertical right" />}
                                </div>
                            );
                        })}
                    </div>
                );
            })}
        </div>
    );
  };

  if (winner) return <div className="game-table winner-screen"><Confetti /><h1>🏆 {winner.name} 🏆</h1></div>;

  if (room.state === 'ROUND_END') {
      return (
        <div className="game-table round-end-screen">
            <h1>Runde Beendet!</h1>
            <div className="score-list">
                {room.players.map(p => (
                    <div key={p.id} className="score-item">
                        <span className="name">{p.name}</span>
                        <span className="phase">Phase {p.phase}</span>
                        <span className="points">{p.score} Pkt</span>
                    </div>
                ))}
            </div>
            <button className="next-round-btn" onClick={() => socket.emit('startGame', room.id)}>
                Nächste Runde Starten
            </button>
        </div>
      );
  }

  return (
    <div className="game-table">
      <ErrorModal message={errorMessage} onClose={() => setErrorMessage(null)} />

      {showPhaseInfo && (
        <div className="modal-overlay" onClick={() => setShowPhaseInfo(false)}>
            <div className="modal-content"><ul style={{maxHeight:'60vh', overflowY:'auto'}}>{PHASES_DATA.map(p => <li key={p.id}>Phase {p.id}: {p.desc}</li>)}</ul></div>
        </div>
      )}

      <div className={`instruction-banner ${isMyTurn ? 'my-turn' : ''}`}>
         {getInstruction(turnStep)}
      </div>

      <div className="opponents">
        {room.players.map((p, idx) => {
          if (p.id === socket.id) return null;
          return (
            <div key={idx} className={`opponent ${room.activePlayerIdx === idx ? 'active' : ''}`}>
              <div className="opp-header">{p.name} (Ph: {p.phase})</div>
              {renderLaidCards(p)}
            </div>
          );
        })}
      </div>

      <div className="center-table">
        <div className="pile draw-pile" onClick={() => handleDraw('deck')}>Nachziehen</div>
        <div 
            className={`pile discard-pile ${isDragOverDiscard ? 'drag-over' : ''}`} 
            onClick={() => handleDraw('discard')}
            onDragOver={(e) => { e.preventDefault(); setIsDragOverDiscard(true); }}
            onDragLeave={() => setIsDragOverDiscard(false)}
            onDrop={onDropDiscard}
        >
           {room.discardPile.length > 0 ? (
               <div style={{pointerEvents: 'none'}}> 
                   <Card card={room.discardPile[room.discardPile.length-1]} />
               </div>
           ) : (
               <span>Ablage</span>
           )}
        </div>
      </div>

      <div className={`my-area ${isMyTurn ? 'active-area' : ''}`}>
        <div className="controls">
           Phase {me.phase}: {PHASES_DATA[me.phase-1]?.desc}
           <div className="actions">
             <button disabled={!isMyTurn || turnStep !== 'ACTION'} onClick={handleLayPhase}>Phase auslegen</button>
             <button disabled={!isMyTurn || turnStep !== 'ACTION'} onClick={handleDiscard} className="btn-discard">Abwerfen</button>
           </div>
        </div>

        {me.laidPhase && <div className="my-laid-cards">{renderLaidCards(me)}</div>}

        <div className="hand">
          {me.hand.map((c, index) => {
             const showIndicator = dragOverCardIdx && dragOverCardIdx.index === index;
             return (
                 <div 
                    key={c.id} 
                    style={{position:'relative', display:'flex', padding:'0 2px'}}
                    onDragOver={(e) => onDragOverHandWrapper(e, index)}
                    onDrop={(e) => onDropHandWrapper(e, index)}
                 >
                     {showIndicator && dragOverCardIdx.place === 'before' && <div className="drop-indicator-vertical" />}
                     <Card 
                        card={c} 
                        isSelected={!!selectedCards.find(sc => sc.id === c.id)} 
                        onClick={() => handleCardClick(c)} 
                        onDragStart={(e) => onDragStart(e, c, index, 'hand')}
                        isNew={newCardId === c.id}
                     />
                     {showIndicator && dragOverCardIdx.place === 'after' && <div className="drop-indicator-vertical right" />}
                 </div>
             );
          })}
        </div>
      </div>
    </div>
  );
};

const getInstruction = (turnStep) => {
    if(turnStep === 'DRAW') return '1. ZIEHEN: Wähle vom Stapel.';
    return '2. AKTION: Auslegen, Anlegen (Drag&Drop) oder Abwerfen';
};

export default GameTable;