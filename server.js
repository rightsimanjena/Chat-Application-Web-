require('dotenv').config();
const path = require('path');
const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

// Models & Middleware
const Message = require('./models/Message');
const User = require('./models/User');
const auth = require('./middleware/auth');
const authRoutes = require('./routes/auth');

// Ensure JWT secret exists
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in environment variables");
}
const JWT_SECRET = process.env.JWT_SECRET;

// Initialize Express app
const app = express();

// Middleware
app.use(cors({ origin: "*" })); // TODO: Restrict in production
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api/auth', authRoutes);

// Protected route example
app.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json(user);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get messages by room
app.get('/messages/:room', async (req, res) => {
  try {
    const messages = await Message.find({ room: req.params.room })
      .sort({ createdAt: 1 })
      .limit(200);
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).send('Error fetching messages');
  }
});

// Create HTTP server
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, { cors: { origin: "*" } });

// Socket.IO JWT authentication middleware
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) {
    return next(new Error('Authentication error: token required'));
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    socket.user = { id: payload.id, username: payload.username };
    next();
  } catch (err) {
    return next(new Error('Authentication error: token invalid'));
  }
});

// Socket.IO events
io.on('connection', (socket) => {
  console.log(`✅ ${socket.user.username} connected`);

  socket.on('joinRoom', ({ room }) => {
    socket.join(room);
    socket.to(room).emit('userJoined', { username: socket.user.username });
  });

  socket.on('chatMessage', async ({ room, content }) => {
    const username = socket.user.username;
    const message = new Message({ room, username, content });

    try {
      await message.save();
      io.to(room).emit('chatMessage', { username, content });
    } catch (err) {
      console.error('Error saving message:', err);
    }
  });

  socket.on('typing', ({ room }) => {
    socket.to(room).emit('typing', { username: socket.user.username });
  });

  socket.on('stopTyping', ({ room }) => {
    socket.to(room).emit('stopTyping', { username: socket.user.username });
  });

  socket.on('disconnect', () => {
    console.log(`❌ ${socket.user.username} disconnected`);
  });
});

// MongoDB connection and server start
const PORT = process.env.PORT || 3000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    server.listen(PORT, () =>
      console.log(`🚀 Server running on http://localhost:${PORT}`)
    );
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
  });
// Export the server for testing purposes
module.exports = server;