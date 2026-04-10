import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

const s = {
  page: { maxWidth: 780, margin: "0 auto", padding: "32px 24px" },
  h1: { fontSize: 26, fontWeight: 800, marginBottom: 8 },
  sub: { color: "#718096", fontSize: 14, marginBottom: 28 },
  card: {
    background: "#fff",
    borderRadius: 16,
    padding: 32,
    boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
    border: "1px solid #e2e8f0",
    marginBottom: 24,
  },
  dropzone: (drag) => ({
    border: `2px dashed ${drag ? "#3b82f6" : "#cbd5e0"}`,
    borderRadius: 12,
    padding: "40px 24px",
    textAlign: "center",
    cursor: "pointer",
    background: drag ? "#eff6ff" : "#f7fafc",
    transition: "all 0.2s",
    marginBottom: 20,
  }),
  dropIcon: { fontSize: 40, marginBottom: 12 },
  dropText: { fontSize: 15, color: "#4a5568", fontWeight: 600 },
  dropSub: { fontSize: 13, color: "#a0aec0", marginTop: 6 },
  fileInfo: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "12px 16px",
    background: "#f0fff4",
    borderRadius: 10,
    border: "1px solid #9ae6b4",
    marginBottom: 16,
  },
  uploadBtn: {
    width: "100%",
    padding: "12px",
    borderRadius: 10,
    border: "none",
    background: "#3b82f6",
    color: "#fff",
    fontWeight: 700,
    fontSize: 15,
    marginTop: 4,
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
  row2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },
  aiBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    background: "#d1fae5",
    color: "#065f46",
    borderRadius: 20,
    padding: "6px 14px",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 16,
  },
  saveBtn: {
    padding: "12px 32px",
    borderRadius: 10,
    border: "none",
    background: "#10b981",
    color: "#fff",
    fontWeight: 700,
    fontSize: 15,
  },
  status: (st) => ({
    padding: "10px 16px",
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 600,
    background: st === "done" ? "#d1fae5" : st === "failed" ? "#fff5f5" : "#fef3c7",
    color: st === "done" ? "#065f46" : st === "failed" ? "#c53030" : "#92400e",
    marginBottom: 16,
  }),
  error: {
    background: "#fff5f5",
    color: "#c53030",
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    fontSize: 14,
  },
  success: {
    background: "#f0fff4",
    color: "#276749",
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    fontSize: 14,
  },
};

export default function UploadPage() {
  const navigate = useNavigate();
  const fileRef = useRef();

  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [uploadId, setUploadId] = useState("");

  const [form, setForm] = useState({
    title: "",
    authors: "",
    year: "",
    abstract: "",
    journal: "",
    volume: "",
    pages: "",
    doi: "",
    tags: "",
  });

  const setF = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files[0];
    if (f && f.type === "application/pdf") {
      setFile(f);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setError("");
    setSuccess("");
    setUploading(true);

    try {
      const res = await api.uploadPdf(file);
      setUploadId(res.upload_id);
      setAiStatus("queued");

      const maxAttempts = 60;
      const delayMs = 2000;

      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        try {
          const extracted = await api.getUploadResult(res.upload_id);
          const status = extracted.ai_status;
          setAiStatus(status);

          if (status === "done" || status === "failed") {
            setForm({
              title: extracted.title || "",
              authors: extracted.authors || "",
              year: extracted.year || "",
              abstract: extracted.abstract || "",
              journal: extracted.journal || "",
              volume: extracted.volume || "",
              pages: extracted.pages || "",
              doi: extracted.doi || "",
              tags: (extracted.tags || []).join(", "),
            });
            break;
          }
        } catch (e) {
          setError(e.message);
          setAiStatus("failed");
          break;
        }

        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    } catch (e) {
      setError(e.message);
      setAiStatus("failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setError("");
    setSuccess("");

    if (!uploadId) {
      setError("Сначала загрузите PDF");
      return;
    }

    try {
      const body = {
        upload_id: uploadId,
        title: form.title,
        authors: form.authors,
        year: form.year,
        abstract: form.abstract || "",
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        journal: form.journal || null,
        volume: form.volume || null,
        pages: form.pages || null,
        doi: form.doi || null,
      };

      await api.createArticle(body);
      setSuccess("Статья успешно создана");
      setTimeout(() => navigate("/"), 1200);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div style={s.page}>
      <h1 style={s.h1}>Загрузить статью</h1>
      <p style={s.sub}>Загрузите PDF и сохраните статью в библиотеку</p>

      <div style={s.card}>
        <div
          style={s.dropzone(drag)}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current.click()}
        >
          <div style={s.dropIcon}>📄</div>
          <div style={s.dropText}>Перетащите PDF сюда или нажмите для выбора</div>
          <div style={s.dropSub}>Поддерживается только формат PDF</div>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf"
            style={{ display: "none" }}
            onChange={(e) => setFile(e.target.files[0])}
          />
        </div>

        {file && (
          <div style={s.fileInfo}>
            <span>📎</span>
            <span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>{file.name}</span>
            <span style={{ fontSize: 12, color: "#718096" }}>
              {(file.size / 1024).toFixed(0)} KB
            </span>
            <button
              onClick={() => {
                setFile(null);
                setUploadId("");
              }}
              style={{ background: "none", border: "none", color: "#a0aec0" }}
            >
              ✕
            </button>
          </div>
        )}

        <button style={s.uploadBtn} onClick={handleUpload} disabled={!file || uploading}>
          {uploading ? "⏳ Загрузка…" : "🚀 Извлечь метаданные"}
        </button>

        {error && <div style={s.error}>{error}</div>}
      </div>

      {(aiStatus || form.title) && (
        <div style={s.card}>
          {aiStatus === "processing" && (
            <div style={s.status("processing")}>⏳ AI обрабатывает статью…</div>
          )}

          {aiStatus === "queued" && (
            <div style={s.status("processing")}>⏳ Задача поставлена в очередь…</div>
          )}

          {aiStatus === "done" && (
            <div style={s.aiBadge}>✨ Метаданные получены, проверьте и сохраните</div>
          )}

          {aiStatus === "failed" && (
            <div style={s.status("failed")}>
              ❌ Не удалось извлечь метаданные, заполните вручную
            </div>
          )}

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

          <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
            <button style={s.saveBtn} onClick={handleSave}>
              💾 Сохранить статью
            </button>

            <button
              style={{
                padding: "12px 20px",
                borderRadius: 10,
                border: "1px solid #e2e8f0",
                background: "#fff",
                color: "#4a5568",
                fontWeight: 600,
              }}
              onClick={() => navigate("/")}
            >
              Отмена
            </button>
          </div>

          {success && <div style={s.success}>{success}</div>}
          {error && <div style={s.error}>{error}</div>}
        </div>
      )}
    </div>
  );
}