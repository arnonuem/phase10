import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';
import Lobby from './components/Lobby';
import GameTable from './components/GameTable';

// Verbindung zum Server herstellen
const socket = io('http://localhost:3173');

function App() {
  const [roomData, setRoomData] = useState(null);
  const [inGame, setInGame] = useState(false);
  const [playerName, setPlayerName] = useState("");

  useEffect(() => {
    socket.on('roomCreated', (roomId) => {
      console.log("Room created:", roomId);
    });

    socket.on('roomUpdate', (room) => {
      setRoomData(room);
    });

    socket.on('gameStateUpdate', (room) => {
      setRoomData(room);
      if(room.state === 'PLAYING' || room.state === 'ROUND_END') {
        setInGame(true);
      }
    });
    
    socket.on('gameOver', (winner) => {
       alert("GAME OVER! Winner: " + winner.name);
       window.location.reload();
    });
    
    socket.on('errorMsg', (msg) => alert(msg));

    return () => {
      socket.off('roomUpdate');
      socket.off('gameStateUpdate');
    };
  }, []);

  return (
    <div className="app-container">
      {!inGame ? (
        <Lobby 
          socket={socket} 
          roomData={roomData} 
          playerName={playerName}
          setPlayerName={setPlayerName}
        />
      ) : (
        <GameTable socket={socket} room={roomData} />
      )}
    </div>
  );
}

export default App;