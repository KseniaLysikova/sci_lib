import React from "react";
import { useNavigate } from "react-router-dom";

const s = {
  card: {
    background: "#fff",
    borderRadius: 12,
    padding: 20,
    boxShadow: "0 1px 4px rgba(0,0,0,0.07)",
    border: "1px solid #e2e8f0",
    transition: "box-shadow 0.2s",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  title: {
    fontWeight: 700,
    fontSize: 16,
    color: "#1a202c",
    lineHeight: 1.4,
  },
  authors: {
    fontSize: 13,
    color: "#718096",
  },
  meta: {
    fontSize: 12,
    color: "#a0aec0",
    display: "flex",
    gap: 12,
    flexWrap: "wrap",
  },
  tags: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
  },
  tag: {
    background: "#eff6ff",
    color: "#3b82f6",
    borderRadius: 6,
    padding: "2px 10px",
    fontSize: 12,
    fontWeight: 500,
  },
  footer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  favBtn: (fav) => ({
    background: "none",
    border: "none",
    fontSize: 20,
    color: fav ? "#e53e3e" : "#cbd5e0",
    padding: 4,
  }),
  badge: {
    background: "#d1fae5",
    color: "#065f46",
    fontSize: 11,
    padding: "2px 8px",
    borderRadius: 20,
    fontWeight: 600,
  },
};

export default function ArticleCard({ article, onToggleFav }) {
  const navigate = useNavigate();

  return (
    <div
      style={s.card}
      onClick={() => navigate(`/articles/${article.id}`)}
      onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.12)")}
      onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "0 1px 4px rgba(0,0,0,0.07)")}
    >
      <div style={s.title}>{article.title}</div>
      <div style={s.authors}>{article.authors.join(", ")}</div>

      <div style={s.meta}>
        <span>📅 {article.year}</span>
        {article.journal && <span>📖 {article.journal}</span>}
        {article.doi && <span>DOI: {article.doi}</span>}
      </div>

      {article.abstract && (
        <div style={{ fontSize: 13, color: "#4a5568", lineHeight: 1.6 }}>
          {article.abstract.length > 160 ? article.abstract.slice(0, 160) + "…" : article.abstract}
        </div>
      )}

      <div style={s.tags}>
        {article.tags.map((t) => (
          <span key={t} style={s.tag}>
            {t}
          </span>
        ))}
      </div>

      <div style={s.footer}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {article.ai_processed && <span style={s.badge}>✨ AI обработано</span>}
          <span style={{ fontSize: 12, color: "#a0aec0" }}>💬 {article.citations_count} цитат</span>
        </div>

        <button
          style={s.favBtn(article.is_favorite)}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFav(article);
          }}
          title={article.is_favorite ? "Убрать из избранного" : "Добавить в избранное"}
        >
          {article.is_favorite ? "❤️" : "🤍"}
        </button>
      </div>
    </div>
  );
}