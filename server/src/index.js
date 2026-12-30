require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const connectDB = require('./db');
const authRoutes = require('./routes/auth.routes');
const meetingRoutes = require('./routes/meeting.routes');

const app = express();
const server = http.createServer(app);

// Attach Socket.IO to the HTTP server
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/meetings', meetingRoutes);

// Socket.IO real-time events
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join a specific meeting room by meetingCode
  socket.on('join-room', ({ meetingCode, userName }) => {
    socket.join(meetingCode);
    socket.to(meetingCode).emit('user-joined', {
      socketId: socket.id,
      userName,
    });
    console.log(`${userName} joined room ${meetingCode}`);
  });

  // Broadcast live chat message to everyone in the room
  socket.on('send-message', ({ meetingCode, userName, text }) => {
    const messageData = {
      id: Date.now().toString(),
      userName,
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    io.to(meetingCode).emit('receive-message', messageData);
  });

  // WebRTC signaling (for camera & mic later)
  socket.on('webrtc-signal', ({ to, signal, fromName }) => {
    io.to(to).emit('webrtc-signal', {
      from: socket.id,
      fromName,
      signal,
    });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Connect to DB and start server
connectDB();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});