import { io } from 'socket.io-client';

// Singleton socket — connects to the same origin.
// In dev mode Vite proxy forwards /socket.io → :3001.
// In production the server serves both static files and socket.io on the same port.
const socket = io({ autoConnect: false });

export default socket;

