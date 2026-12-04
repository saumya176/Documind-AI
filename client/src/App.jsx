import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import axios from 'axios';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ChatPage from './pages/ChatPage';
import ResearchPage from './pages/ResearchPage';
import LessonPage from './pages/LessonPage';

const API_URL = '/api';

const App = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }

    axios
      .get(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem('token');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-100">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-900/40 animate-pulse">
          <span className="text-white font-extrabold text-base">D</span>
        </div>
        <p className="mt-4 text-xs font-semibold text-slate-400 tracking-wider uppercase">
          Loading DocuMind AI...
        </p>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public Landing Page at '/' */}
      <Route path="/" element={<LandingPage user={user} />} />

      {/* Authentication Routes (Redirect to /chat if already authenticated) */}
      <Route
        path="/login"
        element={user ? <Navigate to="/chat" replace /> : <LoginPage setUser={setUser} />}
      />
      <Route
        path="/register"
        element={user ? <Navigate to="/chat" replace /> : <RegisterPage setUser={setUser} />}
      />

      {/* Protected Application Routes */}
      <Route
        path="/chat"
        element={user ? <ChatPage user={user} setUser={setUser} /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/app"
        element={user ? <Navigate to="/chat" replace /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/research"
        element={user ? <ResearchPage user={user} setUser={setUser} /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/lesson"
        element={user ? <LessonPage user={user} setUser={setUser} /> : <Navigate to="/login" replace />}
      />

      {/* Catch-all route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
