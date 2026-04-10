import React, { useState, useEffect } from "react";
import { api } from "../api";
import ArticleCard from "../components/ArticleCard";

const s = {
  page: { maxWidth: 1100, margin: "0 auto", padding: "32px 24px" },
  header: { marginBottom: 28 },
  h1: { fontSize: 28, fontWeight: 800, color: "#1a202c" },
  sub: { color: "#718096", fontSize: 14, marginTop: 4 },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
    gap: 20,
  },
  empty: {
    textAlign: "center",
    padding: "60px 24px",
    background: "#fff",
    borderRadius: 16,
    border: "1px solid #e2e8f0",
  },
  emptyIcon: { fontSize: 52, marginBottom: 16 },
  emptyText: { fontSize: 18, fontWeight: 700, color: "#1a202c", marginBottom: 8 },
  emptySub: { fontSize: 14, color: "#718096" },
  count: { fontSize: 14, color: "#718096", marginBottom: 16 },
  error: {
    background: "#fff5f5",
    color: "#c53030",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    fontSize: 14,
  },
};

export default function FavoritesPage() {
  const [data, setData] = useState({ total: 0, items: [] });
  const [error, setError] = useState("");

  const load = async () => {
    setError("");
    try {
      const res = await api.getFavorites();
      setData(res);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleFav = async (article) => {
    try {
      await api.removeFavorite(article.id);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <h1 style={s.h1}>❤️ Избранное</h1>
        <p style={s.sub}>Сохранённые статьи для быстрого доступа</p>
      </div>

      {error && <div style={s.error}>{error}</div>}

      {data.items.length === 0 ? (
        <div style={s.empty}>
          <div style={s.emptyIcon}>🔖</div>
          <div style={s.emptyText}>Нет избранных статей</div>
          <div style={s.emptySub}>Добавляйте статьи в избранное нажатием на ❤️</div>
        </div>
      ) : (
        <>
          <div style={s.count}>Сохранено статей: <b>{data.total}</b></div>
          <div style={s.grid}>
            {data.items.map((a) => (
              <ArticleCard key={a.id} article={a} onToggleFav={toggleFav} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}