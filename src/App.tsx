import { Navigate, Route, Routes } from 'react-router-dom';
import LobbyPage from './pages/LobbyPage';
import HeistPage from './pages/HeistPage';
import ProjectorPage from './pages/ProjectorPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LobbyPage />} />
      <Route path="/heist" element={<HeistPage />} />
      <Route path="/projector" element={<ProjectorPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
