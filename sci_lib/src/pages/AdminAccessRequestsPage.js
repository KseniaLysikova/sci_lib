import React, { useEffect, useState } from "react";
import { api } from "../api";

const s = {
  page: {
    maxWidth: 1100,
    margin: "0 auto",
    padding: "32px 24px",
  },
  h1: {
    fontSize: 28,
    fontWeight: 800,
    color: "#1a202c",
    marginBottom: 8,
  },
  sub: {
    color: "#718096",
    fontSize: 14,
    marginBottom: 24,
  },
  error: {
    background: "#fff5f5",
    color: "#c53030",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    fontSize: 14,
  },
  success: {
    background: "#f0fff4",
    color: "#276749",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    fontSize: 14,
    border: "1px solid #9ae6b4",
  },
  card: {
    background: "#fff",
    borderRadius: 14,
    border: "1px solid #e2e8f0",
    boxShadow: "0 2px 10px rgba(0,0,0,0.06)",
    padding: 20,
    marginBottom: 16,
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    alignItems: "flex-start",
    flexWrap: "wrap",
  },
  left: {
    flex: 1,
    minWidth: 320,
  },
  name: {
    fontSize: 18,
    fontWeight: 700,
    color: "#1a202c",
    marginBottom: 6,
  },
  meta: {
    fontSize: 14,
    color: "#4a5568",
    marginBottom: 6,
  },
  label: {
    display: "inline-block",
    fontSize: 12,
    fontWeight: 700,
    padding: "4px 10px",
    borderRadius: 999,
    marginRight: 8,
    marginBottom: 8,
    background: "#edf2f7",
    color: "#2d3748",
  },
  status: (status) => ({
    display: "inline-block",
    fontSize: 12,
    fontWeight: 700,
    padding: "4px 10px",
    borderRadius: 999,
    marginBottom: 8,
    background:
      status === "approved"
        ? "#c6f6d5"
        : status === "rejected"
        ? "#fed7d7"
        : "#fef3c7",
    color:
      status === "approved"
        ? "#22543d"
        : status === "rejected"
        ? "#9b2c2c"
        : "#92400e",
  }),
  msg: {
    fontSize: 14,
    color: "#2d3748",
    background: "#f7fafc",
    padding: 12,
    borderRadius: 8,
    marginTop: 10,
  },
  actions: {
    minWidth: 240,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  select: {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #e2e8f0",
    background: "#fff",
    fontSize: 14,
  },
  btnApprove: {
    border: "none",
    borderRadius: 8,
    padding: "10px 12px",
    background: "#10b981",
    color: "#fff",
    fontWeight: 700,
    fontSize: 14,
  },
  btnReject: {
    border: "none",
    borderRadius: 8,
    padding: "10px 12px",
    background: "#ef4444",
    color: "#fff",
    fontWeight: 700,
    fontSize: 14,
  },
  empty: {
    background: "#fff",
    borderRadius: 14,
    border: "1px solid #e2e8f0",
    padding: 24,
    textAlign: "center",
    color: "#718096",
  },
  loading: {
    color: "#718096",
    fontSize: 15,
    padding: "16px 0",
  },
};

export default function AdminAccessRequestsPage({ user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [roles, setRoles] = useState({});

  const loadRequests = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getAccessRequests();
      setItems(data);
      const initialRoles = {};
      data.forEach((item) => {
        initialRoles[item.id] = item.requested_role || "student";
      });
      setRoles(initialRoles);
    } catch (e) {
      setError(e.message || "Не удалось загрузить заявки");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleApprove = async (id) => {
    setError("");
    setSuccess("");
    try {
      await api.approveAccessRequest(id, roles[id] || "student");
      setSuccess(`Заявка #${id} одобрена`);
      await loadRequests();
    } catch (e) {
      setError(e.message || "Не удалось одобрить заявку");
    }
  };

  const handleReject = async (id) => {
    setError("");
    setSuccess("");
    try {
      await api.rejectAccessRequest(id);
      setSuccess(`Заявка #${id} отклонена`);
      await loadRequests();
    } catch (e) {
      setError(e.message || "Не удалось отклонить заявку");
    }
  };

  if (user?.role !== "admin") {
    return (
      <div style={s.page}>
        <div style={s.error}>Доступ разрешён только администратору.</div>
      </div>
    );
  }

  return (
    <div style={s.page}>
      <h1 style={s.h1}>Заявки на доступ</h1>
      <div style={s.sub}>
        Администратор может просматривать, одобрять и отклонять запросы на доступ.
      </div>

      {error && <div style={s.error}>{error}</div>}
      {success && <div style={s.success}>{success}</div>}

      {loading ? (
        <div style={s.loading}>Загрузка заявок...</div>
      ) : items.length === 0 ? (
        <div style={s.empty}>Новых заявок пока нет.</div>
      ) : (
        items.map((item) => (
          <div key={item.id} style={s.card}>
            <div style={s.row}>
              <div style={s.left}>
                <div style={s.name}>{item.full_name}</div>
                <div style={s.meta}>Email: {item.email}</div>
                <div style={s.meta}>Дата: {item.created_at}</div>

                <div>
                  <span style={s.label}>Запрошенная роль: {item.requested_role}</span>
                  <span style={s.status(item.status)}>Статус: {item.status}</span>
                </div>

                {item.message && (
                  <div style={s.msg}>
                    <b>Сообщение:</b> {item.message}
                  </div>
                )}
              </div>

              <div style={s.actions}>
                <select
                  style={s.select}
                  value={roles[item.id] || "student"}
                  onChange={(e) =>
                    setRoles((prev) => ({
                      ...prev,
                      [item.id]: e.target.value,
                    }))
                  }
                  disabled={item.status !== "pending"}
                >
                  <option value="student">student</option>
                  <option value="teacher">teacher</option>
                </select>

                <button
                  style={s.btnApprove}
                  onClick={() => handleApprove(item.id)}
                  disabled={item.status !== "pending"}
                >
                  Одобрить
                </button>

                <button
                  style={s.btnReject}
                  onClick={() => handleReject(item.id)}
                  disabled={item.status !== "pending"}
                >
                  Отклонить
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}