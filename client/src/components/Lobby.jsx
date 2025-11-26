import React, { useState } from 'react';

const Lobby = ({ socket, roomData, playerName, setPlayerName }) => {
  const [roomIdInput, setRoomIdInput] = useState("");

  const createRoom = () => {
    if(!playerName) return alert("Name eingeben!");
    socket.emit('createRoom', playerName);
  };

  const joinRoom = () => {
    if(!playerName || !roomIdInput) return alert("Name und Raum ID eingeben!");
    socket.emit('joinRoom', { roomId: roomIdInput, username: playerName });
  };

  const startGame = () => {
    if(roomData) socket.emit('startGame', roomData.id);
  };

  if (roomData) {
    return (
      <div style={{textAlign:'center', marginTop:'50px'}}>
        <h1>Lobby: {roomData.id}</h1>
        <h3>Spieler:</h3>
        <ul>
          {roomData.players.map(p => <li key={p.id}>{p.name}</li>)}
        </ul>
        {roomData.players.length >= 2 ? (
           <button onClick={startGame}>Spiel starten</button>
        ) : <p>Warte auf mind. 2 Spieler...</p>}
      </div>
    );
  }

  return (
    <div style={{textAlign:'center', marginTop:'50px'}}>
      <h1>Phase 10 - Web</h1>
      <input 
        placeholder="Dein Name" 
        value={playerName} 
        onChange={e => setPlayerName(e.target.value)} 
        style={{padding:'10px', fontSize:'16px'}}
      /><br/><br/>
      
      <button onClick={createRoom}>Neues Spiel erstellen</button>
      <br/><br/>
      <div>ODER</div>
      <br/>
      <input 
        placeholder="Raum Code" 
        value={roomIdInput}
        onChange={e => setRoomIdInput(e.target.value.toUpperCase())}
        style={{padding:'10px', fontSize:'16px'}}
      />
      <button onClick={joinRoom} style={{marginLeft:'10px'}}>Beitreten</button>
    </div>
  );
};

export default Lobby;