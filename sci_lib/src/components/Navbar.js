import React from "react";
import { Link, useLocation } from "react-router-dom";

const s = {
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px 24px",
    background: "#1a202c",
    color: "#fff",
    position: "sticky",
    top: 0,
    zIndex: 10,
  },
  left: {
    display: "flex",
    alignItems: "center",
    gap: 20,
  },
  brand: {
    fontWeight: 800,
    fontSize: 18,
    color: "#fff",
    textDecoration: "none",
  },
  nav: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
  },
  link: (active) => ({
    color: active ? "#1a202c" : "#e2e8f0",
    background: active ? "#fff" : "transparent",
    textDecoration: "none",
    padding: "8px 12px",
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 600,
  }),
  right: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },
  userBox: {
    textAlign: "right",
  },
  userName: {
    fontSize: 13,
    fontWeight: 700,
  },
  userRole: {
    fontSize: 12,
    color: "#a0aec0",
    textTransform: "capitalize",
  },
  logout: {
    border: "1px solid #4a5568",
    background: "transparent",
    color: "#fff",
    borderRadius: 8,
    padding: "8px 12px",
    fontWeight: 600,
    fontSize: 14,
  },
};

export default function Navbar({ user, onLogout }) {
  const location = useLocation();

  return (
    <div style={s.bar}>
      <div style={s.left}>
        <Link to="/" style={s.brand}>
          📚 Научная библиотека
        </Link>

        <div style={s.nav}>
          <Link to="/" style={s.link(location.pathname === "/")}>
            Библиотека
          </Link>

          <Link to="/favorites" style={s.link(location.pathname === "/favorites")}>
            Избранное
          </Link>

          {(user?.role === "teacher" || user?.role === "admin") && (
            <Link to="/upload" style={s.link(location.pathname === "/upload")}>
              Загрузить
            </Link>
          )}

          {user?.role === "admin" && (
            <Link
              to="/admin/access-requests"
              style={s.link(location.pathname === "/admin/access-requests")}
            >
              Заявки
            </Link>
          )}
        </div>
      </div>

      <div style={s.right}>
        <div style={s.userBox}>
          <div style={s.userName}>{user?.full_name || user?.email}</div>
          <div style={s.userRole}>{user?.role || "user"}</div>
        </div>

        <button style={s.logout} onClick={onLogout}>
          Выйти
        </button>
      </div>
    </div>
  );
}