
const API_BASE_URL = "http://127.0.0.1:8000/api";

const TOKEN_KEY = "docusphere_access_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function authHeaders(extraHeaders = {}) {
  const token = getToken();

  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: authHeaders(options.headers || {}),
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null
        ? data.detail || data.message || "Request failed."
        : data || "Request failed.";

    throw new Error(message);
  }

  return data;
}

// -------------------------
// Authentication
// -------------------------

export async function signup({ name, email, password }) {
  const data = await apiRequest("/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });

  setToken(data.access_token);
  return data;
}

export async function login({ email, password }) {
  const data = await apiRequest("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  setToken(data.access_token);
  return data;
}

export function logout() {
  setToken(null);
}

export function getMe() {
  return apiRequest("/auth/me");
}

export function updateAccountProfile({ name, email }) {
  return apiRequest("/auth/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email }),
  });
}

export function changePassword({ current_password, new_password }) {
  return apiRequest("/auth/change-password", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password, new_password }),
  });
}

export function forgotPassword(email) {
  return apiRequest("/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token, new_password) {
  return apiRequest("/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, new_password }),
  });
}

export function deleteAccount(current_password) {
  return apiRequest("/auth/account", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password }),
  });
}

// -------------------------
// Documents and categories
// -------------------------

export function getDocuments({ q = "", category = "All" } = {}) {
  const params = new URLSearchParams({ q, category });
  return apiRequest(`/documents?${params.toString()}`);
}

export function uploadDocument(file, category = "") {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("category", category);

  return apiRequest("/documents", {
    method: "POST",
    body: formData,
  });
}

export function downloadDocument(documentId) {
  const token = getToken();

  return fetch(
    `${API_BASE_URL}/documents/${encodeURIComponent(documentId)}/download`,
    {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }
  ).then(async (response) => {
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || "Could not download document.");
    }

    return response.blob();
  });
}

export function getDocumentText(documentId) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}/text`);
}

export function extractDocument(documentId) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}/extract`, {
    method: "POST",
  });
}

export function getDocumentExtraction(documentId) {
  return apiRequest(
    `/documents/${encodeURIComponent(documentId)}/extraction`
  );
}

export function updateDocumentCategory(documentId, category) {
  return apiRequest(
    `/documents/${encodeURIComponent(documentId)}/category`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category }),
    }
  );
}

// This endpoint moves PDFs to the Bin; it does not permanently delete them.
export function deleteDocument(documentId) {
  return apiRequest(`/documents/${encodeURIComponent(documentId)}`, {
    method: "DELETE",
  });
}

export function getCategories() {
  return apiRequest("/categories");
}

export function createCategory(name) {
  return apiRequest("/categories", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}

export function deleteCategory(name) {
  return apiRequest(`/categories/${encodeURIComponent(name)}`, {
    method: "DELETE",
  });
}

// -------------------------
// Bin
// -------------------------

export function getBin() {
  return apiRequest("/bin");
}

export function restoreFromBin(documentId) {
  return apiRequest(`/bin/${encodeURIComponent(documentId)}/restore`, {
    method: "POST",
  });
}

export function permanentlyDelete(documentId) {
  return apiRequest(`/bin/${encodeURIComponent(documentId)}`, {
    method: "DELETE",
  });
}

// -------------------------
// Reminders
// -------------------------

export function getReminders() {
  return apiRequest("/reminders");
}

export function createReminder({
  title,
  date,
  document_id = null,
  category = "General",
  subcategory = "",
  gmail = false,
  google_calendar = false,
}) {
  return apiRequest("/reminders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title,
      date,
      document_id,
      category,
      subcategory,
      gmail,
      google_calendar,
    }),
  });
}

export function deleteReminder(reminderId) {
  return apiRequest(`/reminders/${encodeURIComponent(reminderId)}`, {
    method: "DELETE",
  });
}

export function updateReminderCompleted(reminderId, completed) {
  return apiRequest(
    `/reminders/${encodeURIComponent(reminderId)}/completed`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed }),
    }
  );
}

// -------------------------
// PDF AI chat and voice summary
// -------------------------

export function chatWithPdf({ document_id, question, history = [] }) {
  return apiRequest("/pdf/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ document_id, question, history }),
  });
}

export function summarizePdfVoice(documentId) {
  const formData = new FormData();
  formData.append("document_id", documentId);

  return apiRequest("/pdf/voice-summary", {
    method: "POST",
    body: formData,
  });
}

// -------------------------
// Notification preferences and Google Calendar
// -------------------------

export function getNotificationPreferences() {
  return apiRequest("/notifications/preferences");
}

export function updateNotificationPreferences(preferences) {
  return apiRequest("/notifications/preferences", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(preferences),
  });
}

export function disconnectGmailReminders() {
  return apiRequest("/notifications/gmail/disconnect", {
    method: "POST",
  });
}

export function getGoogleCalendarStatus() {
  return apiRequest("/google/status");
}

export function connectGoogleCalendar() {
  return apiRequest("/google/connect");
}

export function getGoogleCalendarEvents({ time_min, time_max } = {}) {
  const params = new URLSearchParams();

  if (time_min) params.set("time_min", time_min);
  if (time_max) params.set("time_max", time_max);

  const query = params.toString();
  return apiRequest(`/google/events${query ? `?${query}` : ""}`);
}

// -------------------------
// Health check
// -------------------------

export function getApiHealth() {
  return fetch("http://127.0.0.1:8000/api/health").then(async (response) => {
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Backend health check failed.");
    }

    return data;
  });
}
