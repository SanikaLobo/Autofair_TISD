require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const { verifyToken } = require('./utils/jwt');
const { createApp, allowedOrigins } = require('./app');

const app = createApp();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: allowedOrigins, credentials: true },
});
app.set('io', io); // controllers emit admin notifications through this

io.on('connection', (socket) => {
  // Only authenticated admins (valid JWT cookie or token) may join the admin room
  const joinAdminRoom = (token) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie || '';
      const match = cookieHeader.match(/(?:^|;\s*)autofair_token=([^;]+)/);
      const raw = (typeof token === 'string' && token) || (match && decodeURIComponent(match[1]));
      const decoded = raw && verifyToken(raw);
      if (decoded && decoded.role === 'admin') {
        socket.join('admins');
        socket.emit('admin_joined');
      } else {
        socket.emit('admin_denied');
      }
    } catch {
      socket.emit('admin_denied');
    }
  };
  socket.on('join_admin', joinAdminRoom);
  socket.on('join_admin_room', joinAdminRoom);
});

const PORT = process.env.PORT || 5001;
const HOST = process.env.HOST || '0.0.0.0'; // reachable from phones and emulators on the same network

connectDB().then(() => {
  server.listen(PORT, HOST, () => {
    console.log(`🚀 AutoFair backend running on http://${HOST}:${PORT}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  });
});

module.exports = { app, server, io };
