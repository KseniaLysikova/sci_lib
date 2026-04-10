import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";

export default function EditArticlePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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

  useEffect(() => {
    const loadArticle = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await api.getArticle(id);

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
      } catch (err) {
        setError(err.message || "Ошибка загрузки статьи");
      } finally {
        setLoading(false);
      }
    };

    loadArticle();
  }, [id]);

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");

      await api.updateArticle(id, {
        title: form.title,
        authors: form.authors
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        year: Number(form.year),
        abstract: form.abstract || null,
        tags: form.tags
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        journal: form.journal || null,
        volume: form.volume || null,
        pages: form.pages || null,
        doi: form.doi || null,
        citations: (form.citations || [])
          .map((t) => String(t).trim())
          .filter(Boolean),
        bibtex: form.bibtex.trim() ? form.bibtex.trim() : null,
      });

      navigate(`/articles/${id}`);
    } catch (err) {
      setError(err.message || "Ошибка сохранения статьи");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="page-card">Загрузка формы...</div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-card">
        <Link className="top-link" to={`/articles/${id}`}>
          ← Назад к статье
        </Link>

        <div className="page-header">
          <h1 className="page-title">Редактирование статьи</h1>
          <p className="page-subtitle">Измените метаданные и сохраните обновления.</p>
        </div>

        {error && <p className="error-text">{error}</p>}

        <form onSubmit={handleSubmit} className="form-grid">
          <label className="field-label">
            Название
            <input
              className="input"
              name="title"
              value={form.title}
              onChange={handleChange}
              required
            />
          </label>

          <label className="field-label">
            Авторы
            <input
              className="input"
              name="authors"
              value={form.authors}
              onChange={handleChange}
              required
            />
          </label>

          <label className="field-label">
            Год
            <input
              className="input"
              name="year"
              value={form.year}
              onChange={handleChange}
              required
            />
          </label>

          <label className="field-label">
            Аннотация
            <textarea
              className="textarea"
              name="abstract"
              value={form.abstract}
              onChange={handleChange}
            />
          </label>

          <label className="field-label">
            Теги
            <input
              className="input"
              name="tags"
              value={form.tags}
              onChange={handleChange}
            />
          </label>

          <label className="field-label">
            Журнал
            <input
              className="input"
              name="journal"
              value={form.journal}
              onChange={handleChange}
            />
          </label>

          <label className="field-label">
            Том
            <input
              className="input"
              name="volume"
              value={form.volume}
              onChange={handleChange}
            />
          </label>

          <label className="field-label">
            Страницы
            <input
              className="input"
              name="pages"
              value={form.pages}
              onChange={handleChange}
            />
          </label>

          <label className="field-label">
            DOI
            <input
              className="input"
              name="doi"
              value={form.doi}
              onChange={handleChange}
            />
          </label>

          <div className="field-label" style={{ marginTop: 16 }}>
            Цитаты
            <p className="page-subtitle" style={{ margin: "6px 0 10px", fontSize: 13 }}>
              Добавьте ключевые фрагменты; пустые строки не сохраняются.
            </p>
            {(form.citations || []).map((line, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  gap: 8,
                  marginBottom: 8,
                  alignItems: "flex-start",
                }}
              >
                <textarea
                  className="textarea"
                  style={{ flex: 1, minHeight: 72 }}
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
                  className="btn btn-secondary"
                  style={{ flexShrink: 0 }}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      citations: (prev.citations || []).filter((_, i) => i !== idx),
                    }))
                  }
                >
                  Удалить
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  citations: [...(prev.citations || []), ""],
                }))
              }
            >
              + Добавить цитату
            </button>
          </div>

          <label className="field-label">
            BibTeX
            <textarea
              className="textarea"
              name="bibtex"
              value={form.bibtex}
              onChange={handleChange}
              style={{ fontFamily: "monospace", fontSize: 12, minHeight: 140 }}
              placeholder="@article{...}"
            />
          </label>

          <div className="actions-row" style={{ marginTop: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Сохранение..." : "Сохранить"}
            </button>

            <Link className="btn btn-secondary" to={`/articles/${id}`}>
              Отмена
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}