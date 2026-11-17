const API_BASE_URL = "http://127.0.0.1:8000/api";

// Keep the token in localStorage so a refresh can restore the signed-in session.
const TOKEN_KEY = "docusphere_access_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function apiRequest(endpoint, options = {}) {
  let response;
  const headers = new Headers(options.headers || {});
  const token = getToken();

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "Cannot connect to the DocuSphere server. Make sure your FastAPI backend is running on port 8000."
    );
  }

  const contentType = response.headers.get("content-type") || "";
  let result = null;

  if (contentType.includes("application/json")) {
    try {
      result = await response.json();
    } catch {
      result = null;
    }
  } else if (response.status !== 204) {
    result = await response.text();
  }

  if (!response.ok) {
    let message = "Something went wrong. Please try again.";

    if (typeof result === "string" && result.trim()) {
      message = result;
    } else if (result) {
      const detail = result.detail || result.message;

      if (Array.isArray(detail)) {
        message = detail
          .map((item) => item.msg || JSON.stringify(item))
          .join(", ");
      } else if (typeof detail === "string") {
        message = detail;
      }
    }

    if (response.status === 401) {
      // Leave token clearing to the calling UI.
    }

    throw new Error(message);
  }

  return result;
}

// AUTHENTICATION
export async function signup(payload) {
  return apiRequest("/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function login(payload) {
  return apiRequest("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function getCurrentUser() {
  return apiRequest("/auth/me");
}

export function logout() {
  clearToken();
}

export async function forgotPassword(email) {
  return apiRequest("/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword({ token, new_password }) {
  return apiRequest("/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, new_password }),
  });
}

export async function deleteAccount(current_password) {
  return apiRequest("/auth/account", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password }),
  });
}

// HEALTH CHECK
export async function checkHealth() {
  return apiRequest("/health");
}

// DOCUMENTS: LIST AND SEARCH
export async function getDocuments({ q = "", category = "" } = {}) {
  const params = new URLSearchParams();

  if (q.trim()) params.set("q", q.trim());
  if (category && category !== "All") {
    params.set("category", category);
  }

  const queryString = params.toString();

  return apiRequest(
    queryString ? `/documents?${queryString}` : "/documents"
  );
}

// DOCUMENTS: UPLOAD
export async function uploadDocument(file, category = "") {
  if (!file) {
    throw new Error("Please select a file to upload.");
  }

  if (!(file instanceof File)) {
    throw new Error("Invalid file selected.");
  }

  const formData = new FormData();

  formData.append("file", file);
  formData.append("category", category.trim() || "Other");

  return apiRequest("/documents", {
    method: "POST",
    body: formData,
  });
}

// DOCUMENTS: UPDATE CATEGORY
export async function updateDocumentCategory(id, category) {
  if (!id) {
    throw new Error("Document ID is required.");
  }

  if (!category || !category.trim()) {
    throw new Error("Please select or enter a category.");
  }

  return apiRequest(
    `/documents/${encodeURIComponent(id)}/category`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: category.trim() }),
    }
  );
}

// CATEGORIES
export async function getCategories() {
  return apiRequest("/categories");
}

export async function createCategory(categoryName) {
  if (!categoryName || !categoryName.trim()) {
    throw new Error("Please enter a category name.");
  }

  return apiRequest("/categories", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: categoryName.trim() }),
  });
}

export async function deleteCategory(categoryName) {
  if (!categoryName || !categoryName.trim()) {
    throw new Error("Category name is required.");
  }

  return apiRequest(
    `/categories/${encodeURIComponent(categoryName.trim())}`,
    {
      method: "DELETE",
    }
  );
}

// DOCUMENTS: AUTHENTICATED PREVIEW / DOWNLOAD
export async function getDocumentUrl(id) {
  if (!id) {
    throw new Error("Document ID is required.");
  }

  const token = getToken();

  if (!token) {
    throw new Error("Please log in to open this document.");
  }

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}/documents/${encodeURIComponent(id)}/download`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
  } catch {
    throw new Error("Cannot connect to the DocuSphere server.");
  }

  if (!response.ok) {
    let message = "Could not load this document.";

    try {
      const data = await response.json();
      message = data.detail || message;
    } catch {
      // Keep the fallback message.
    }

    throw new Error(message);
  }

  return response.blob();
}

// DOCUMENTS: DELETE
export async function deleteDocument(id) {
  if (!id) {
    throw new Error("Document ID is required.");
  }

  return apiRequest(
    `/documents/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

// REMINDERS
export async function getReminders() {
  return apiRequest("/reminders");
}

export async function createReminder({
  title,
  date,
  document_id,
}) {
  if (!title || !title.trim()) {
    throw new Error("Please enter a reminder title.");
  }

  if (!date) {
    throw new Error("Please select a reminder date.");
  }

  if (!document_id) {
    throw new Error("Please select a document for this reminder.");
  }

  return apiRequest("/reminders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: title.trim(),
      date,
      document_id,
    }),
  });
}

export async function deleteReminder(id) {
  if (!id) {
    throw new Error("Reminder ID is required.");
  }

  return apiRequest(
    `/reminders/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

export async function updateReminderCompleted(id, completed) {
  if (!id) {
    throw new Error("Reminder ID is required.");
  }

  return apiRequest(
    `/reminders/${encodeURIComponent(id)}/completed`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed }),
    }
  );
}


export async function getGoogleCalendarAuthorizationUrl() {
  return apiRequest("/google/connect");
}

export async function getGoogleCalendarStatus() {
  return apiRequest("/google/status");
}

export async function getGoogleCalendarEvents() {
  return apiRequest("/google/events");
}

