import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import HostSetup  from './views/HostSetup.jsx';
import HostGame   from './views/HostGame.jsx';
import PlayerJoin from './views/PlayerJoin.jsx';
import AdminView  from './views/AdminView.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"                element={<HostSetup />}  />
        <Route path="/host/:sessionId" element={<HostGame />}   />
        <Route path="/join/:sessionId" element={<PlayerJoin />} />
        <Route path="/join"            element={<PlayerJoin />} />
        <Route path="/admin"           element={<AdminView />}  />
        <Route path="*"                element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
