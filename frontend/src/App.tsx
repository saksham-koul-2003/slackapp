import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { io, Socket } from 'socket.io-client';
import './App.css';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api';

type User = {
  id: string;
  username: string;
};

type Channel = {
  id: string;
  name: string;
  memberCount: number;
};

type Message = {
  id: string;
  text: string;
  channelId: string;
  sender: User;
  createdAt: string;
};

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [onlineUsers, setOnlineUsers] = useState<User[]>([]);
  const [newChannelName, setNewChannelName] = useState('');

  const socket: Socket | null = useMemo(() => {
    if (!currentUser) return null;
    const token = localStorage.getItem('token');
    if (!token) return null;
    const s = io(API_BASE.replace('/api', ''), {
      auth: { token },
    });
    return s;
  }, [currentUser]);

  useEffect(() => {
    axios.defaults.baseURL = API_BASE;
    const token = localStorage.getItem('token');
    if (token) {
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;
      axios
        .get<{ user: User }>('/auth/me')
        .then((res) => {
          setCurrentUser(res.data.user);
        })
        .catch(() => {
          localStorage.removeItem('token');
        });
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    axios
      .get<Channel[]>('/channels')
      .then((res) => {
        setChannels(res.data);
      })
      .catch((err) => {
        console.error(err);
      });
  }, [currentUser]);

  // Socket connection and global listeners (presence)
  useEffect(() => {
    if (!socket) return;

    socket.on('presence:update', (online: User[]) => {
      setOnlineUsers(online);
    });

    return () => {
      socket.off('presence:update');
    };
  }, [socket]);

  // Channel-specific socket handling
  useEffect(() => {
    if (!socket || !selectedChannel) return;

    socket.emit('channel:join', selectedChannel.id);

    const handleNewMessage = (message: Message) => {
      if (message.channelId === selectedChannel.id) {
        setMessages((prev) => {
          // Prevent duplicate messages by checking if message ID already exists
          if (prev.some((m) => m.id === message.id)) {
            return prev;
          }
          return [...prev, message];
        });
      }
    };

    socket.on('message:new', handleNewMessage);

    return () => {
      socket.emit('channel:leave', selectedChannel.id);
      socket.off('message:new', handleNewMessage);
    };
  }, [socket, selectedChannel]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/signup';
      const res = await axios.post<{ user: User; token: string }>(endpoint, {
        username,
        password,
      });
      const { user, token } = res.data;
      localStorage.setItem('token', token);
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;
      setCurrentUser(user);
      setUsername('');
      setPassword('');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Authentication failed';
      setAuthError(msg);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post('/auth/logout');
    } catch {
      // ignore
    }
    if (socket) {
      socket.disconnect();
    }
    localStorage.removeItem('token');
    delete axios.defaults.headers.common.Authorization;
    setCurrentUser(null);
    setSelectedChannel(null);
    setMessages([]);
  };

  const selectChannel = async (channel: Channel) => {
    setSelectedChannel(channel);
    setMessages([]);
    setHasMoreMessages(false);
    await loadMessages(channel.id, null);
  };

  const loadMessages = async (channelId: string, before: string | null) => {
    try {
      setIsLoadingMessages(true);
      const params: any = { limit: 20 };
      if (before) params.before = before;
      const res = await axios.get<{ messages: Message[]; hasMore: boolean }>(
        `/messages/${channelId}`,
        { params },
      );
      setMessages((prev) => [...res.data.messages.reverse(), ...prev]);
      setHasMoreMessages(res.data.hasMore);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleLoadOlder = async () => {
    if (!selectedChannel || messages.length === 0) return;
    const oldest = messages[0];
    await loadMessages(selectedChannel.id, oldest.createdAt);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedChannel) return;
    try {
      await axios.post<Message>(`/messages/${selectedChannel.id}`, {
        text: newMessage.trim(),
      });
      // Don't manually add message here - it will come via Socket.IO broadcast
      setNewMessage('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    try {
      const res = await axios.post<Channel>('/channels', {
        name: newChannelName.trim(),
      });
      setChannels((prev) => [...prev, res.data]);
      setNewChannelName('');
    } catch (err) {
      console.error(err);
    }
  };

  if (!currentUser) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1 className="app-title">Team Chat</h1>
          <p className="app-subtitle">A mini Slack-like chat for your team</p>

          <div className="auth-toggle">
            <button
              className={authMode === 'login' ? 'active' : ''}
              onClick={() => setAuthMode('login')}
            >
              Log In
            </button>
            <button
              className={authMode === 'signup' ? 'active' : ''}
              onClick={() => setAuthMode('signup')}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="auth-form">
            <label>
              Username
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Choose a username"
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
              />
            </label>
            {authError && <div className="auth-error">{authError}</div>}
            <button type="submit" className="primary-btn">
              {authMode === 'login' ? 'Log In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div>
            <div className="sidebar-title">Team Chat</div>
            <div className="sidebar-user">Signed in as {currentUser.username}</div>
          </div>
          <button className="text-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>

        <div className="sidebar-section">
          <div className="section-title">Channels</div>
          <div className="channel-list">
            {channels.map((ch) => (
              <button
                key={ch.id}
                className={
                  selectedChannel?.id === ch.id
                    ? 'channel-item active'
                    : 'channel-item'
                }
                onClick={() => selectChannel(ch)}
              >
                <span># {ch.name}</span>
                <span className="badge">{ch.memberCount}</span>
              </button>
            ))}
          </div>
          <form onSubmit={handleCreateChannel} className="channel-form">
            <input
              value={newChannelName}
              onChange={(e) => setNewChannelName(e.target.value)}
              placeholder="New channel name"
            />
            <button type="submit" className="primary-btn small">
              Create
            </button>
          </form>
        </div>

        <div className="sidebar-section">
          <div className="section-title">Online</div>
          <div className="online-list">
            {onlineUsers.length === 0 && <div className="muted">No one online yet</div>}
            {onlineUsers.map((user) => (
              <div key={user.id} className="online-user">
                <span className="online-dot" />
                <span>{user.username}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <main className="chat-main">
        {selectedChannel ? (
          <div className="chat-panel">
            <header className="chat-header">
      <div>
                <div className="chat-title"># {selectedChannel.name}</div>
                <div className="muted">
                  {messages.length} messages
                  {hasMoreMessages && ', scroll up to load older'}
                </div>
              </div>
            </header>

            <section className="chat-history">
              {hasMoreMessages && (
                <button
                  className="load-more-btn"
                  disabled={isLoadingMessages}
                  onClick={handleLoadOlder}
                >
                  {isLoadingMessages ? 'Loading…' : 'Load older messages'}
                </button>
              )}
              {messages.map((m) => (
                <div key={m.id} className="message-row">
                  <div className="avatar">
                    {m.sender.username[0]?.toUpperCase()}
                  </div>
                  <div className="message-body">
                    <div className="message-meta">
                      <span className="author">{m.sender.username}</span>
                      <span className="timestamp">
                        {new Date(m.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="message-text">{m.text}</div>
                  </div>
                </div>
              ))}
              {messages.length === 0 && (
                <div className="empty-state">
                  No messages yet. Say hi to start the conversation!
      </div>
              )}
            </section>

            <form className="chat-input-row" onSubmit={handleSendMessage}>
              <input
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={`Message #${selectedChannel.name}`}
              />
              <button type="submit" className="primary-btn">
                Send
        </button>
            </form>
          </div>
        ) : (
          <div className="empty-channel">
            <h2>Welcome, {currentUser.username}</h2>
            <p>Select a channel on the left or create a new one to get started.</p>
          </div>
        )}
      </main>
      </div>
  );
}

export default App;
