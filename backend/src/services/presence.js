// Simple in-memory presence tracking.
// Maps userId -> { sockets: Set<socketId>, username }
const userPresence = new Map();

function userConnected(userId, username, socketId) {
  const existing = userPresence.get(userId) || { sockets: new Set(), username };
  existing.sockets.add(socketId);
  existing.username = username; // keep latest username
  userPresence.set(userId, existing);
}

function userDisconnected(userId, socketId) {
  const existing = userPresence.get(userId);
  if (!existing) return;
  existing.sockets.delete(socketId);
  if (existing.sockets.size === 0) {
    userPresence.delete(userId);
  }
}

function getOnlineUsers() {
  return Array.from(userPresence.entries()).map(([id, value]) => ({
    id,
    username: value.username,
  }));
}

module.exports = {
  userConnected,
  userDisconnected,
  getOnlineUsers,
};



