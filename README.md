## Mini Team Chat Application (Slack-like)

**Stack used**
- **Backend**: Node.js, Express, MongoDB (Mongoose), JWT auth, Socket.IO
- **Frontend**: React + TypeScript (Vite), Axios, Socket.IO client

### Features
- **User accounts**: Sign up, login, logout with JWT-based auth, stay logged in via localStorage.
- **Channels**: List channels, create new channels, per-channel member count.
- **Real-time messaging**: Messages broadcast instantly to all users in the same channel via Socket.IO.
- **Presence**: Simple online status based on connected sockets, broadcast to all clients.
- **Message history & pagination**: When opening a channel, recent messages load; older messages can be loaded with pagination.

### Running locally

1. **Backend env config**
   - Create `backend/.env` with:
     - `MONGO_URI=<your MongoDB connection string>` (e.g. Atlas or local)
     - `JWT_SECRET=<strong random secret>`
     - `PORT=4000`
     - `CLIENT_ORIGIN=http://localhost:5173`

2. **Install dependencies**

```bash
cd /Users/sakshamkoul/Documents/slackapp
npm install
cd backend && npm install
cd ../frontend && npm install
```

3. **Run dev servers**

From the project root:

```bash
npm run dev
```

This runs:
- **Backend** on `http://localhost:4000`
- **Frontend** on `http://localhost:5173`

### Usage
- Open the frontend in your browser (`http://localhost:5173`).
- **Sign up** with a username/password or **log in** if you already created an account.
- Create a new channel or select an existing one from the sidebar.
- Start sending messages; open another browser/tab and log in as another user to see real-time updates and presence.
- Scroll/load older messages via the “Load older messages” button when available.



