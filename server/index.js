const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { Deck, PHASES, Validator } = require('./gameLogic');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

let rooms = {}; 

io.on('connection', (socket) => {
  
  socket.on('createRoom', (username) => {
    const roomId = Math.random().toString(36).substring(2, 7).toUpperCase();
    rooms[roomId] = {
      id: roomId,
      players: [],
      state: 'LOBBY',
      deck: [],
      discardPile: [],
      activePlayerIdx: 0,
      turnStep: 'DRAW' 
    };
    joinRoomHandler(socket, roomId, username);
  });

  socket.on('joinRoom', ({ roomId, username }) => {
    joinRoomHandler(socket, roomId, username);
  });

  socket.on('startGame', (roomId) => {
    const room = rooms[roomId];
    if (!room) return;
    room.state = 'PLAYING';
    const deck = new Deck();
    room.deck = deck.cards;
    room.players.forEach(p => {
      p.hand = [];
      p.laidPhase = false; 
      p.phaseCards = []; 
      p.score = 0;
      for(let i=0; i<10; i++) p.hand.push(room.deck.pop());
    });
    room.discardPile = [room.deck.pop()];
    room.activePlayerIdx = 0;
    room.turnStep = 'DRAW'; 
    io.to(roomId).emit('gameStateUpdate', room);
  });

  socket.on('drawCard', ({ roomId, source }) => {
    const room = rooms[roomId];
    if(!room || room.state !== 'PLAYING') return;
    const player = room.players[room.activePlayerIdx];
    if(player.id !== socket.id) return;
    if(room.turnStep !== 'DRAW') return;

    if(source === 'deck') {
      if(room.deck.length === 0) {
         if(room.discardPile.length > 1) {
             const top = room.discardPile.pop();
             room.deck = room.discardPile.sort(() => Math.random() - 0.5);
             room.discardPile = [top];
         }
      }
      if(room.deck.length > 0) player.hand.push(room.deck.pop());
    } else {
      if(room.discardPile.length > 0) player.hand.push(room.discardPile.pop());
    }

    room.turnStep = 'ACTION';
    io.to(roomId).emit('gameStateUpdate', room);
  });

  socket.on('layPhase', ({ roomId, cards }) => {
    const room = rooms[roomId];
    const player = room.players.find(p => p.id === socket.id);
    if (!room || !player) return;
    if (room.players[room.activePlayerIdx].id !== socket.id) return;
    if (room.turnStep !== 'ACTION') return;

    const result = Validator.validateSmart(cards, player.phase);

    if (result.valid) {
      player.laidPhase = true;
      player.phaseCards = result.groups; 
      const allIds = cards.map(c => c.id);
      player.hand = player.hand.filter(c => !allIds.includes(c.id));
      io.to(roomId).emit('gameStateUpdate', room);
    } else {
      socket.emit('errorMsg', result.msg || "Phase ungültig.");
    }
  });

  socket.on('hitPhase', ({ roomId, cardId, targetPlayerId, groupIdx, insertIndex }) => {
    const room = rooms[roomId];
    const player = room.players.find(p => p.id === socket.id);
    if(!room || !player) return;
    if (room.players[room.activePlayerIdx].id !== socket.id) return;
    if (room.turnStep !== 'ACTION') return;
    if (!player.laidPhase) {
        socket.emit('errorMsg', 'Erst eigene Phase auslegen!');
        return;
    }

    const targetPlayer = room.players.find(p => p.id === targetPlayerId);
    if(!targetPlayer || !targetPlayer.laidPhase) return;
    if(!targetPlayer.phaseCards[groupIdx]) return;

    const card = player.hand.find(c => c.id === cardId);
    if(!card) return;

    const targetGroup = targetPlayer.phaseCards[groupIdx];
    const newGroup = [...targetGroup];
    
    // Insert Logic
    if(typeof insertIndex === 'number' && insertIndex >= 0 && insertIndex <= newGroup.length) {
        newGroup.splice(insertIndex, 0, card);
    } else {
        newGroup.push(card);
    }

    // Validate New Group
    let type = targetGroup._type; 
    let isValid = false;
    
    if(type === 'set') isValid = Validator.isSet(newGroup, 3);
    if(type === 'color') isValid = Validator.isColor(newGroup, 3);
    if(type === 'run') isValid = Validator.isRun(newGroup, 3);
    
    if(!type) {
         if(Validator.isSet(newGroup, 3)) isValid = true;
         else if(Validator.isRun(newGroup, 3)) isValid = true;
    }

    if(isValid) {
        targetPlayer.phaseCards[groupIdx] = newGroup;
        player.hand = player.hand.filter(c => c.id !== cardId);
        
        if(type === 'set' || type === 'color') {
             targetPlayer.phaseCards[groupIdx] = Validator.sortGroup(newGroup, type);
             targetPlayer.phaseCards[groupIdx]._type = type;
        } else {
            targetPlayer.phaseCards[groupIdx]._type = 'run';
        }

        io.to(roomId).emit('gameStateUpdate', room);
        if(player.hand.length === 0) handleRoundEnd(roomId, player.id);
    } else {
        socket.emit('errorMsg', 'Karte passt an dieser Position nicht.');
    }
  });

  socket.on('discardCard', ({ roomId, cardId }) => {
    const room = rooms[roomId];
    if(!room) return;
    const player = room.players[room.activePlayerIdx];
    if(player.id !== socket.id) return;
    if (room.turnStep !== 'ACTION') return;

    const cardIdx = player.hand.findIndex(c => c.id === cardId);
    if(cardIdx === -1) return;

    const card = player.hand.splice(cardIdx, 1)[0];
    room.discardPile.push(card);

    if(player.hand.length === 0) {
      handleRoundEnd(roomId, player.id);
    } else {
      room.activePlayerIdx = (room.activePlayerIdx + 1) % room.players.length;
      room.turnStep = 'DRAW';
      io.to(roomId).emit('gameStateUpdate', room);
    }
  });

  socket.on('reorderHand', ({ roomId, newHand }) => {
    const room = rooms[roomId];
    if(!room) return;
    const player = room.players.find(p => p.id === socket.id);
    if(!player) return;

    const oldIds = player.hand.map(c => c.id).sort();
    const newIds = newHand.map(c => c.id).sort();
    
    if(JSON.stringify(oldIds) === JSON.stringify(newIds)) {
        player.hand = newHand;
        // WICHTIG: Server Acknowledge für Drag&Drop
        io.to(roomId).emit('gameStateUpdate', room); 
    }
  });
});

function joinRoomHandler(socket, roomId, username) {
  if (!rooms[roomId]) { socket.emit('errorMsg', 'Raum nicht gefunden'); return; }
  const room = rooms[roomId];
  if (room.players.find(p => p.id === socket.id)) return;
  room.players.push({ id: socket.id, name: username, hand: [], phase: 1, score: 0, laidPhase: false, phaseCards: [] });
  socket.join(roomId);
  io.to(roomId).emit('roomUpdate', room);
}

function handleRoundEnd(roomId, winnerId) {
  const room = rooms[roomId];
  room.state = 'ROUND_END';
  room.players.forEach(p => {
    if(p.id === winnerId) {
      p.phase++;
    } else {
      let points = 0;
      p.hand.forEach(c => {
        if(c.type === 'WILD') points += 20;
        else if(c.value <= 9) points += 5;
        else points += 10;
      });
      p.score += points;
      if(p.laidPhase) p.phase++;
    }
    p.hand = []; p.laidPhase = false; p.phaseCards = [];
  });
  io.to(roomId).emit('gameStateUpdate', room);
  const winner = room.players.find(p => p.phase > 10);
  if(winner) io.to(roomId).emit('gameOver', winner);
}

server.listen(3173, () => { console.log('SERVER RUNNING'); });