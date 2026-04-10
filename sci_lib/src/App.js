import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LibraryPage from "./pages/LibraryPage";
import ArticlePage from "./pages/ArticlePage";
import UploadPage from "./pages/UploadPage";
import FavoritesPage from "./pages/FavoritesPage";
import LoginPage from "./pages/LoginPage";
import AdminAccessRequestsPage from "./pages/AdminAccessRequestsPage";
import Navbar from "./components/Navbar";
import { api, getToken, clearToken } from "./api";

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const bootstrapAuth = async () => {
      const token = getToken();

      if (!token) {
        setAuthChecked(true);
        return;
      }

      try {
        const me = await api.getMe();
        setUser(me);
      } catch (e) {
        clearToken();
        setUser(null);
      } finally {
        setAuthChecked(true);
      }
    };

    bootstrapAuth();
  }, []);

  const handleLogin = async () => {
    const me = await api.getMe();
    setUser(me);
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
  };

  if (!authChecked) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f7fafc",
          color: "#718096",
          fontSize: 16,
          fontWeight: 600,
        }}
      >
        Проверка авторизации...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <BrowserRouter>
      <Navbar user={user} onLogout={handleLogout} />
      <Routes>
        <Route path="/" element={<LibraryPage user={user} />} />
        <Route path="/articles/:id" element={<ArticlePage user={user} />} />
        <Route path="/upload" element={<UploadPage user={user} />} />
        <Route path="/favorites" element={<FavoritesPage user={user} />} />
        <Route
          path="/admin/access-requests"
          element={<AdminAccessRequestsPage user={user} />}
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}