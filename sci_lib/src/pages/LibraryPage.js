import React, { useState, useEffect } from "react";
import { api } from "../api";
import ArticleCard from "../components/ArticleCard";

const s = {
  page: { maxWidth: 1100, margin: "0 auto", padding: "32px 24px" },
  header: { marginBottom: 28 },
  h1: { fontSize: 28, fontWeight: 800, color: "#1a202c" },
  sub: { color: "#718096", fontSize: 14, marginTop: 4 },
  toolbar: {
    display: "flex",
    gap: 12,
    marginBottom: 24,
    flexWrap: "wrap",
    alignItems: "center",
  },
  searchBox: {
    flex: 1,
    minWidth: 220,
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    padding: "10px 14px",
  },
  searchInput: {
    border: "none",
    outline: "none",
    flex: 1,
    fontSize: 14,
    background: "transparent",
  },
  select: {
    padding: "10px 14px",
    borderRadius: 10,
    border: "1px solid #e2e8f0",
    background: "#fff",
    fontSize: 14,
    color: "#4a5568",
    outline: "none",
  },
  tagsRow: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 },
  tagChip: (active) => ({
    padding: "6px 14px",
    borderRadius: 20,
    fontSize: 13,
    fontWeight: 500,
    border: "1px solid",
    borderColor: active ? "#3b82f6" : "#e2e8f0",
    background: active ? "#eff6ff" : "#fff",
    color: active ? "#3b82f6" : "#4a5568",
    cursor: "pointer",
  }),
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
    gap: 20,
  },
  count: { fontSize: 14, color: "#718096", marginBottom: 16 },
  empty: { textAlign: "center", padding: 60, color: "#a0aec0", fontSize: 16 },
  error: {
    background: "#fff5f5",
    color: "#c53030",
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    fontSize: 14,
  },
};

export default function LibraryPage() {
  const [data, setData] = useState({ total: 0, items: [], available_tags: [] });
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("all");
  const [sort, setSort] = useState("recent");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getArticles({ search, tag, sort });
      setData(res);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [search, tag, sort]);

  const toggleFav = async (article) => {
    try {
      if (article.is_favorite) await api.removeFavorite(article.id);
      else await api.addFavorite(article.id);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <h1 style={s.h1}>Библиотека статей</h1>
        <p style={s.sub}>Научные публикации и исследования кафедры</p>
      </div>

      {error && <div style={s.error}>{error}</div>}

      <div style={s.toolbar}>
        <div style={s.searchBox}>
          <span>🔍</span>
          <input
            style={s.searchInput}
            placeholder="Поиск по названию, авторам, тегам…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              style={{ background: "none", border: "none", color: "#a0aec0", fontSize: 16 }}
            >
              ✕
            </button>
          )}
        </div>

        <select style={s.select} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="recent">По дате загрузки</option>
          <option value="year">По году</option>
          <option value="title">По названию</option>
        </select>
      </div>

      <div style={s.tagsRow}>
        {["all", ...data.available_tags].map((t) => (
          <button key={t} style={s.tagChip(tag === t)} onClick={() => setTag(t)}>
            {t === "all" ? "Все теги" : t}
          </button>
        ))}
      </div>

      <div style={s.count}>Найдено статей: <b>{data.total}</b></div>

      {loading ? (
        <div style={s.empty}>Загрузка…</div>
      ) : data.items.length === 0 ? (
        <div style={s.empty}>📭 Статьи не найдены</div>
      ) : (
        <div style={s.grid}>
          {data.items.map((a) => (
            <ArticleCard key={a.id} article={a} onToggleFav={toggleFav} />
          ))}
        </div>
      )}
    </div>
  );
}