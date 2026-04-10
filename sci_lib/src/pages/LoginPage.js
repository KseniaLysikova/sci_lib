import React, { useState } from "react";
import { api } from "../api";

const s = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    padding: 24,
  },
  card: {
    background: "#fff",
    borderRadius: 16,
    padding: 40,
    width: 460,
    boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
  },
  logo: {
    textAlign: "center",
    marginBottom: 28,
  },
  logoIcon: {
    fontSize: 48,
  },
  logoText: {
    fontSize: 22,
    fontWeight: 700,
    color: "#1a202c",
    marginTop: 8,
  },
  logoSub: {
    fontSize: 13,
    color: "#718096",
    marginTop: 4,
  },
  tabs: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 8,
    marginBottom: 20,
    background: "#f7fafc",
    padding: 6,
    borderRadius: 12,
  },
  tab: (active) => ({
    border: "none",
    borderRadius: 8,
    padding: "10px 12px",
    fontSize: 14,
    fontWeight: 700,
    background: active ? "#ffffff" : "transparent",
    color: active ? "#1a202c" : "#718096",
    boxShadow: active ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
  }),
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    color: "#4a5568",
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid #e2e8f0",
    fontSize: 14,
    outline: "none",
  },
  textarea: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid #e2e8f0",
    fontSize: 14,
    outline: "none",
    resize: "vertical",
    minHeight: 90,
  },
  select: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid #e2e8f0",
    fontSize: 14,
    outline: "none",
    background: "#fff",
  },
  btn: {
    width: "100%",
    padding: "12px",
    borderRadius: 8,
    border: "none",
    background: "linear-gradient(135deg, #667eea, #764ba2)",
    color: "#fff",
    fontWeight: 700,
    fontSize: 15,
    marginTop: 18,
  },
  hint: {
    marginTop: 20,
    padding: 12,
    background: "#f7fafc",
    borderRadius: 8,
    fontSize: 12,
    color: "#718096",
    textAlign: "center",
  },
  error: {
    color: "#e53e3e",
    fontSize: 13,
    marginBottom: 10,
  },
  success: {
    color: "#276749",
    background: "#f0fff4",
    border: "1px solid #9ae6b4",
    borderRadius: 8,
    padding: 12,
    fontSize: 13,
    marginBottom: 12,
  },
};

export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState("login");

  const [email, setEmail] = useState("student@example.com");
  const [password, setPassword] = useState("123");

  const [fullName, setFullName] = useState("");
  const [requestEmail, setRequestEmail] = useState("");
  const [requestPassword, setRequestPassword] = useState("");
  const [requestedRole, setRequestedRole] = useState("student");
  const [message, setMessage] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      await api.login(email, password);
      await onLogin();
    } catch (e) {
      setError(e.message || "Неверные данные для входа");
    } finally {
      setLoading(false);
    }
  };

  const handleAccessSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      await api.requestAccess({
        full_name: fullName,
        email: requestEmail,
        password: requestPassword,
        requested_role: requestedRole,
        message,
      });

      setSuccess("Заявка на доступ отправлена администратору.");
      setFullName("");
      setRequestEmail("");
      setRequestPassword("");
      setRequestedRole("student");
      setMessage("");
    } catch (e) {
      setError(e.message || "Не удалось отправить заявку");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.logo}>
          <div style={s.logoIcon}>📚</div>
          <div style={s.logoText}>Научная Библиотека</div>
          <div style={s.logoSub}>МТУСИ — Кафедра МКИТ</div>
        </div>

        <div style={s.tabs}>
          <button
            type="button"
            style={s.tab(mode === "login")}
            onClick={() => {
              setMode("login");
              setError("");
              setSuccess("");
            }}
          >
            Вход
          </button>
          <button
            type="button"
            style={s.tab(mode === "request")}
            onClick={() => {
              setMode("request");
              setError("");
              setSuccess("");
            }}
          >
            Запрос доступа
          </button>
        </div>

        {success && <div style={s.success}>{success}</div>}
        {error && <div style={s.error}>{error}</div>}

        {mode === "login" ? (
          <form onSubmit={handleLoginSubmit}>
            <label style={s.label}>Email</label>
            <input
              style={s.input}
              type="email"
              placeholder="ivan@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label style={s.label}>Пароль</label>
            <input
              style={s.input}
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button type="submit" style={s.btn} disabled={loading}>
              {loading ? "Вход..." : "Войти в систему"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleAccessSubmit}>
            <label style={s.label}>ФИО</label>
            <input
              style={s.input}
              type="text"
              placeholder="Иван Иванов"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />

            <label style={s.label}>Email</label>
            <input
              style={s.input}
              type="email"
              placeholder="user@example.com"
              value={requestEmail}
              onChange={(e) => setRequestEmail(e.target.value)}
              required
            />

            <label style={s.label}>Пароль</label>
            <input
              style={s.input}
              type="password"
              placeholder="Придумайте пароль"
              value={requestPassword}
              onChange={(e) => setRequestPassword(e.target.value)}
              required
            />

            <label style={s.label}>Желаемая роль</label>
            <select
              style={s.select}
              value={requestedRole}
              onChange={(e) => setRequestedRole(e.target.value)}
            >
              <option value="student">Студент / Исследователь</option>
              <option value="teacher">Преподаватель / Сотрудник кафедры</option>
            </select>

            <label style={s.label}>Сообщение администратору</label>
            <textarea
              style={s.textarea}
              placeholder="Кратко опишите, зачем вам нужен доступ"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />

            <button type="submit" style={s.btn} disabled={loading}>
              {loading ? "Отправка..." : "Отправить запрос"}
            </button>
          </form>
        )}

        <div style={s.hint}>
          <b>Demo:</b> student@example.com / 123
          <br />
          teacher@example.com / 123
          <br />
          admin@example.com / 123
        </div>
      </div>
    </div>
  );
}