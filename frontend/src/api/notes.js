const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json()
    : null;

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }

  return data;
}

export function getBackendInfo() {
  return request("/api/info");
}

export function getNotes() {
  return request("/api/notes");
}

export function createNote({ title, description }) {
  return request("/api/notes", {
    method: "POST",
    body: JSON.stringify({ title, description }),
  });
}

export function updateNote(id, { title, description }) {
  return request(`/api/notes/${id}`, {
    method: "PUT",
    body: JSON.stringify({ title, description }),
  });
}

export function deleteNote(id) {
  return request(`/api/notes/${id}`, {
    method: "DELETE",
  });
}
