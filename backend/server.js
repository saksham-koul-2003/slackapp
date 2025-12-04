const express = require('express');
const http = require('http');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const authRoutes = require('./src/routes/auth');
const channelRoutes = require('./src/routes/channels');
const messageRoutes = require('./src/routes/messages');
const { authenticateSocket, authMiddleware } = require('./src/middleware/auth');
const presenceService = require('./src/services/presence');

require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  },
});

// Middleware
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/channels', authMiddleware, channelRoutes);
app.use('/api/messages', authMiddleware, messageRoutes);

// Pass Socket.IO instance to messages route for broadcasting
messageRoutes.setIO(io);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Socket.io for real-time messaging & presence
io.use(authenticateSocket);

io.on('connection', (socket) => {
  const userId = socket.user.id;
  const username = socket.user.username;
  presenceService.userConnected(userId, username, socket.id);
  io.emit('presence:update', presenceService.getOnlineUsers());

  socket.on('channel:join', (channelId) => {
    socket.join(channelId);
  });

  socket.on('channel:leave', (channelId) => {
    socket.leave(channelId);
  });

  // Remove the message:new socket handler - messages are now broadcast from the API route
  // This prevents duplicate message handling

  socket.on('disconnect', () => {
    presenceService.userDisconnected(userId, socket.id);
    io.emit('presence:update', presenceService.getOnlineUsers());
  });
});

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/slackapp';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    server.listen(PORT, () => {
      console.log(`Backend server listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error', err);
    process.exit(1);
  });



