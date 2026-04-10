import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../api";

const s = {
  page: { maxWidth: 900, margin: "0 auto", padding: "32px 24px" },
  back: {
    background: "none",
    border: "none",
    color: "#3b82f6",
    fontWeight: 600,
    fontSize: 14,
    marginBottom: 20,
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  card: {
    background: "#fff",
    borderRadius: 16,
    padding: 32,
    boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
    border: "1px solid #e2e8f0",
  },
  title: {
    fontSize: 24,
    fontWeight: 800,
    color: "#1a202c",
    lineHeight: 1.4,
    marginBottom: 12,
  },
  authors: { fontSize: 15, color: "#4a5568", marginBottom: 8 },
  meta: {
    display: "flex",
    gap: 20,
    fontSize: 13,
    color: "#718096",
    marginBottom: 16,
    flexWrap: "wrap",
  },
  tags: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 24 },
  tag: {
    background: "#eff6ff",
    color: "#3b82f6",
    borderRadius: 8,
    padding: "4px 12px",
    fontSize: 13,
    fontWeight: 500,
  },
  section: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: "#1a202c",
    marginBottom: 10,
    paddingBottom: 8,
    borderBottom: "2px solid #eff6ff",
  },
  abstract: {
    fontSize: 14,
    color: "#4a5568",
    lineHeight: 1.8,
    background: "#f7fafc",
    padding: 16,
    borderRadius: 10,
  },
  citation: {
    background: "#f7fafc",
    borderRadius: 8,
    padding: "12px 16px",
    fontSize: 13,
    color: "#4a5568",
    lineHeight: 1.7,
    borderLeft: "3px solid #3b82f6",
    marginBottom: 8,
  },
  bibtex: {
    background: "#1a202c",
    color: "#68d391",
    padding: 16,
    borderRadius: 10,
    fontSize: 12,
    fontFamily: "monospace",
    whiteSpace: "pre-wrap",
    lineHeight: 1.6,
  },
  actions: { display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 28 },
  btn: (variant) => ({
    padding: "10px 20px",
    borderRadius: 10,
    border: variant === "outline" ? "1px solid #e2e8f0" : "none",
    background:
      variant === "primary"
        ? "#3b82f6"
        : variant === "danger"
        ? "#fff5f5"
        : variant === "success"
        ? "#ecfdf5"
        : "#fff",
    color:
      variant === "primary"
        ? "#fff"
        : variant === "danger"
        ? "#c53030"
        : variant === "success"
        ? "#065f46"
        : "#4a5568",
    fontWeight: 600,
    fontSize: 14,
    display: "flex",
    alignItems: "center",
    gap: 6,
  }),
  aiBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    background: "#d1fae5",
    color: "#065f46",
    borderRadius: 20,
    padding: "4px 14px",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 16,
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    color: "#4a5568",
    marginBottom: 6,
    marginTop: 16,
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
    minHeight: 100,
  },
  row2: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 16,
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
  },
};

export default function ArticlePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [article, setArticle] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    title: "",
    authors: "",
    year: "",
    abstract: "",
    tags: "",
    journal: "",
    volume: "",
    pages: "",
    doi: "",
    citations: [],
    bibtex: "",
  });

  const loadArticle = async () => {
    setError("");
    try {
      const data = await api.getArticle(id);
      setArticle(data);
      setForm({
        title: data.title || "",
        authors: (data.authors || []).join(", "),
        year: data.year || "",
        abstract: data.abstract || "",
        tags: (data.tags || []).join(", "),
        journal: data.metadata?.journal || "",
        volume: data.metadata?.volume || "",
        pages: data.metadata?.pages || "",
        doi: data.metadata?.doi || "",
        citations: (data.citations || []).map((c) => c.text),
        bibtex: data.bibtex || "",
      });
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    loadArticle();
  }, [id]);

  const setF = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const copyBibtex = () => {
    navigator.clipboard.writeText(article.bibtex || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleFav = async () => {
    setError("");
    try {
      if (article.is_favorite) {
        await api.removeFavorite(article.id);
      } else {
        await api.addFavorite(article.id);
      }
      setArticle((a) => ({ ...a, is_favorite: !a.is_favorite }));
    } catch (e) {
      setError(e.message);
    }
  };

  const handleDownloadPdf = async () => {
    setError("");
    try {
      await api.downloadArticlePdf(article.id);
    } catch (e) {
      setError(e.message);
    }
  };

  const handleUpdate = async () => {
    setError("");
    setSuccess("");

    try {
      const payload = {
        title: form.title,
        authors: form.authors.split(",").map((a) => a.trim()).filter(Boolean),
        year: Number(form.year),
        abstract: form.abstract || null,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        journal: form.journal || null,
        volume: form.volume || null,
        pages: form.pages || null,
        doi: form.doi || null,
        citations: (form.citations || []).map((t) => String(t).trim()).filter(Boolean),
        bibtex: form.bibtex.trim() ? form.bibtex.trim() : null,
      };

      const updated = await api.updateArticle(article.id, payload);
      setArticle(updated);
      setSuccess("Статья успешно обновлена");
      setIsEditing(false);
    } catch (e) {
      setError(e.message);
    }
  };

  const handleDelete = async () => {
    const ok = window.confirm("Удалить статью?");
    if (!ok) return;

    setError("");
    try {
      await api.deleteArticle(article.id);
      navigate("/");
    } catch (e) {
      setError(e.message);
    }
  };

  if (!article && !error) {
    return <div style={{ padding: 60, textAlign: "center", color: "#a0aec0" }}>Загрузка…</div>;
  }

  return (
    <div style={s.page}>
      <button style={s.back} onClick={() => navigate(-1)}>
        ← Назад в библиотеку
      </button>

      <div style={s.card}>
        {error && <div style={s.error}>{error}</div>}
        {success && <div style={s.success}>{success}</div>}

        {!isEditing ? (
          <>
            {article?.ai_processed && <div style={s.aiBadge}>✨ Обработано AI</div>}

            <div style={s.title}>{article?.title}</div>
            <div style={s.authors}>👥 {article?.authors?.join(", ")}</div>

            <div style={s.meta}>
              <span>📅 {article?.year}</span>
              {article?.metadata?.journal && <span>📖 {article.metadata.journal}</span>}
              {article?.metadata?.volume && <span>Том: {article.metadata.volume}</span>}
              {article?.metadata?.pages && <span>Стр.: {article.metadata.pages}</span>}
              {article?.metadata?.doi && <span>DOI: {article.metadata.doi}</span>}
            </div>

            <div style={s.tags}>
              {article?.tags?.map((t) => (
                <span key={t} style={s.tag}>{t}</span>
              ))}
            </div>

            <div style={s.actions}>
              <button
                style={s.btn("primary")}
                onClick={handleDownloadPdf}
                disabled={!article?.pdf_url}
              >
                ⬇️ Скачать PDF
              </button>

              <button
                style={s.btn(article?.is_favorite ? "danger" : "outline")}
                onClick={toggleFav}
              >
                {article?.is_favorite ? "❤️ В избранном" : "🤍 В избранное"}
              </button>

              <button style={s.btn("outline")} onClick={copyBibtex}>
                {copied ? "✅ Скопировано!" : "📋 Копировать BibTeX"}
              </button>

              <button
                style={s.btn("outline")}
                onClick={() => {
                  setForm({
                    title: article.title || "",
                    authors: (article.authors || []).join(", "),
                    year: article.year || "",
                    abstract: article.abstract || "",
                    tags: (article.tags || []).join(", "),
                    journal: article.metadata?.journal || "",
                    volume: article.metadata?.volume || "",
                    pages: article.metadata?.pages || "",
                    doi: article.metadata?.doi || "",
                    citations: (article.citations || []).map((c) => c.text),
                    bibtex: article.bibtex || "",
                  });
                  setIsEditing(true);
                }}
              >
                ✏️ Редактировать
              </button>

              <button style={s.btn("danger")} onClick={handleDelete}>
                🗑 Удалить
              </button>
            </div>

            {article?.abstract && (
              <div style={s.section}>
                <div style={s.sectionTitle}>📝 Аннотация</div>
                <div style={s.abstract}>{article.abstract}</div>
              </div>
            )}

            {article?.citations?.length > 0 && (
              <div style={s.section}>
                <div style={s.sectionTitle}>💬 Цитаты ({article.citations_count})</div>
                {article.citations.map((c) => (
                  <div key={c.id} style={s.citation}>«{c.text}»</div>
                ))}
              </div>
            )}

            {article?.bibtex && (
              <div style={s.section}>
                <div style={s.sectionTitle}>📌 BibTeX</div>
                <div style={s.bibtex}>{article.bibtex}</div>
              </div>
            )}
          </>
        ) : (
          <>
            <div style={s.title}>Редактирование статьи</div>

            <label style={s.label}>Название статьи *</label>
            <input style={s.input} value={form.title} onChange={setF("title")} />

            <label style={s.label}>Авторы * (через запятую)</label>
            <input style={s.input} value={form.authors} onChange={setF("authors")} />

            <div style={s.row2}>
              <div>
                <label style={s.label}>Год *</label>
                <input style={s.input} value={form.year} onChange={setF("year")} />
              </div>
              <div>
                <label style={s.label}>DOI</label>
                <input style={s.input} value={form.doi} onChange={setF("doi")} />
              </div>
            </div>

            <div style={s.row2}>
              <div>
                <label style={s.label}>Журнал</label>
                <input style={s.input} value={form.journal} onChange={setF("journal")} />
              </div>
              <div>
                <label style={s.label}>Том</label>
                <input style={s.input} value={form.volume} onChange={setF("volume")} />
              </div>
            </div>

            <label style={s.label}>Страницы</label>
            <input style={s.input} value={form.pages} onChange={setF("pages")} />

            <label style={s.label}>Аннотация</label>
            <textarea style={s.textarea} value={form.abstract} onChange={setF("abstract")} />

            <label style={s.label}>Теги (через запятую)</label>
            <input style={s.input} value={form.tags} onChange={setF("tags")} />

            <div style={s.sectionTitle}>💬 Цитаты</div>
            <p style={{ fontSize: 13, color: "#718096", marginBottom: 12 }}>
              Добавьте ключевые цитаты из статьи. Пустые строки при сохранении будут удалены.
            </p>
            {(form.citations || []).map((line, idx) => (
              <div
                key={idx}
                style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "flex-start" }}
              >
                <textarea
                  style={{ ...s.textarea, minHeight: 72, flex: 1 }}
                  value={line}
                  placeholder="Текст цитаты…"
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm((prev) => {
                      const next = [...(prev.citations || [])];
                      next[idx] = v;
                      return { ...prev, citations: next };
                    });
                  }}
                />
                <button
                  type="button"
                  style={{ ...s.btn("danger"), flexShrink: 0, marginTop: 4 }}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      citations: (prev.citations || []).filter((_, i) => i !== idx),
                    }))
                  }
                >
                  ✕
                </button>
              </div>
            ))}
            <button
              type="button"
              style={{ ...s.btn("outline"), marginBottom: 8 }}
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  citations: [...(prev.citations || []), ""],
                }))
              }
            >
              + Добавить цитату
            </button>

            <label style={s.label}>BibTeX</label>
            <textarea
              style={{ ...s.textarea, minHeight: 140, fontFamily: "monospace", fontSize: 12 }}
              value={form.bibtex}
              onChange={setF("bibtex")}
              placeholder="@article{...}"
            />

            <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
              <button style={s.btn("success")} onClick={handleUpdate}>
                💾 Сохранить
              </button>

              <button
                style={s.btn("outline")}
                onClick={() => {
                  setIsEditing(false);
                  loadArticle();
                }}
              >
                Отмена
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}