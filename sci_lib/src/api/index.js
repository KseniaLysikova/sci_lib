const BASE_URL = "http://localhost:8000/api";
const TOKEN_KEY = "auth_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function handleResponse(response, defaultMessage) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = Array.isArray(data?.detail)
      ? data.detail.map((x) => x.msg).join(", ")
      : data?.detail || data?.message || defaultMessage;

    throw new Error(detail);
  }

  return data;
}

async function request(path, options = {}) {
  const token = getToken();

  const headers = {
    ...(options.headers || {}),
  };

  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  return handleResponse(response, "Ошибка запроса");
}

async function downloadFileWithAuth(path, fallbackFilename = "file.pdf") {
  const token = getToken();

  const response = await fetch(`${BASE_URL}${path}`, {
    method: "GET",
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : {},
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.detail || "Не удалось скачать файл");
  }

  const blob = await response.blob();

  let filename = fallbackFilename;
  const disposition =
    response.headers.get("content-disposition") ||
    response.headers.get("Content-Disposition");

  if (disposition) {
    const utfMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const simpleMatch = disposition.match(/filename="?([^"]+)"?/i);

    if (utfMatch?.[1]) {
      filename = decodeURIComponent(utfMatch[1]);
    } else if (simpleMatch?.[1]) {
      filename = simpleMatch[1];
    }
  }

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);

  return true;
}

export const api = {
  login: async (email, password) => {
    const data = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (data.access_token) {
      setToken(data.access_token);
    }

    return data;
  },

  getMe: async () => {
    return request("/auth/me", {
      method: "GET",
    });
  },

  logout: async () => {
    try {
      await request("/auth/logout", {
        method: "POST",
      });
    } finally {
      clearToken();
    }
  },

  requestAccess: (body) =>
    request("/access-requests/", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getAccessRequests: () =>
    request("/access-requests/", {
      method: "GET",
    }),

  approveAccessRequest: (id, role) =>
    request(`/access-requests/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ role }),
    }),

  rejectAccessRequest: (id) =>
    request(`/access-requests/${id}/reject`, {
      method: "POST",
    }),

  getArticles: (params = {}) => {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.tag && params.tag !== "all") q.set("tag", params.tag);
    if (params.sort) q.set("sort", params.sort);

    const suffix = q.toString() ? `?${q.toString()}` : "";
    return request(`/articles/${suffix}`, { method: "GET" });
  },

  getArticle: (id) =>
    request(`/articles/${id}`, {
      method: "GET",
    }),

  updateArticle: (id, body) =>
    request(`/articles/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  deleteArticle: (id) =>
    request(`/articles/${id}`, {
      method: "DELETE",
    }),

  getFavorites: () =>
    request("/favorites/", {
      method: "GET",
    }),

  addFavorite: (id) =>
    request(`/favorites/${id}`, {
      method: "POST",
    }),

  removeFavorite: (id) =>
    request(`/favorites/${id}`, {
      method: "DELETE",
    }),

  uploadPdf: (file) => {
    const fd = new FormData();
    fd.append("file", file);

    return request("/uploads/pdf", {
      method: "POST",
      body: fd,
      headers: {},
    });
  },

  getUploadResult: (uploadId) =>
    request(`/uploads/${uploadId}`, {
      method: "GET",
    }),

  createArticle: (body) =>
    request("/uploads/articles", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  downloadArticlePdf: (articleId) =>
    downloadFileWithAuth(`/articles/${articleId}/pdf`, `article_${articleId}.pdf`),
};