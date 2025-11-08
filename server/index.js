const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const https = require('https');

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, '../client/dist')));

const key = fs.readFileSync('cert.key');
const cert = fs.readFileSync('cert.crt');

const httpsServer = https.createServer({ key, cert }, app);
const io = new Server(httpsServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const rooms = {};
const connectedSockets = {};

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('join-room', ({ name, roomId }) => {
    if (!rooms[roomId]) {
      rooms[roomId] = [];
    }

    rooms[roomId].push(socket.id);
    connectedSockets[socket.id] = {
      name,
      roomId,
    };

    socket.join(roomId);
    socket.to(roomId).emit('user-joined', {
      id: socket.id,
      name,
    });
    socket.emit('joined-user', connectedSockets[socket.id]);
  });

  socket.on('send-offer', ({ offer, to }) => {
    socket.to(to).emit('receive-offer', {
      offer,
      from: socket.id,
    });
  });

  socket.on('send-answer', ({ answer, to }) => {
    socket.to(to).emit('receive-answer', {
      answer,
      from: socket.id,
    });
  });

  socket.on('disconnect', () => {
    console.log('Disconnect event for socket:', socket.id);

    if (connectedSockets[socket.id]) {
      const roomId = connectedSockets[socket.id].roomId;

      if (rooms[roomId]) {
        rooms[roomId] = rooms[roomId].filter((id) => id !== socket.id);

        if (rooms[roomId].length === 0) {
          delete rooms[roomId];
        }
      }

      delete connectedSockets[socket.id];
    } else {
      console.log('Socket disconnected before joining any room');
    }
  });
});

const PORT = 3001;
httpsServer.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
