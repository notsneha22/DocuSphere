import { useEffect, useState } from "react";
import {
  chatWithPdf,
  changePassword,
  connectGoogleCalendar,
  createReminder,
  deleteAccount,
  deleteDocument,
  deleteReminder,
  disconnectGmailReminders,
  downloadDocument,
  getBin,
  getDocuments,
  getGoogleCalendarEvents,
  getGoogleCalendarStatus,
  getMe,
  getNotificationPreferences,
  getReminders,
  forgotPassword,
  resetPassword,
  login,
  logout,
  permanentlyDelete,
  restoreFromBin,
  signup,
  summarizePdfVoice,
  updateAccountProfile,
  updateNotificationPreferences,
  updateReminderCompleted,
  uploadDocument,
} from "./services/api.js";
import "./App.css";

function readableDate(value) {
  if (!value) return "—";

  // Date-only strings should not shift to the previous day in some time zones.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.events)) return data.events;
  if (Array.isArray(data?.reminders)) return data.reminders;
  if (Array.isArray(data?.documents)) return data.documents;
  return [];
}

function getPreferences(data) {
  if (data?.preferences && typeof data.preferences === "object") {
    return data.preferences;
  }
  if (data?.settings && typeof data.settings === "object") {
    return data.settings;
  }
  return data && typeof data === "object" ? data : {};
}

function getAuthorizationUrl(data) {
  return (
    data?.authorization_url ??
    data?.auth_url ??
    data?.url ??
    data?.authorizationUrl ??
    null
  );
}

function formatPreferenceLabel(key) {
  return key
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getEventTitle(event) {
  return event?.summary ?? event?.title ?? "Untitled event";
}

function getEventDate(event) {
  return (
    event?.start?.dateTime ??
    event?.start?.date ??
    event?.start_time ??
    event?.date ??
    "Date not provided"
  );
}

function formatEventDate(value) {
  if (!value || value === "Date not provided") return value;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function App() {
  const [user, setUser] = useState(null);
  const initialResetToken = new URLSearchParams(window.location.search).get("reset_token") || "";
  const [authMode, setAuthMode] = useState(initialResetToken ? "reset" : "login");
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [resetForm, setResetForm] = useState({ new_password: "", confirm_password: "" });
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [documents, setDocuments] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [binItems, setBinItems] = useState([]);
  const [activePage, setActivePage] = useState("documents");
  const [search, setSearch] = useState("");
  const [selectedDocument, setSelectedDocument] = useState("");
  const [uploadCategory, setUploadCategory] = useState("");
  const [uploadSubcategory, setUploadSubcategory] = useState("");
  const [uploadFile, setUploadFile] = useState(null);

  const [reminderForm, setReminderForm] = useState({
    title: "",
    date: "",
    category: "",
    subcategory: "",
    document_id: "",
    gmail: false,
    google_calendar: false,
  });

  const [chatQuestion, setChatQuestion] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [voiceSummary, setVoiceSummary] = useState("");

  const [notificationPreferences, setNotificationPreferences] = useState({});
  const [googleCalendarStatus, setGoogleCalendarStatus] = useState(null);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: "", email: "" });
  const [passwordForm, setPasswordForm] = useState({
    current_password: "", new_password: "", confirm_password: "",
  });
  const [deletePassword, setDeletePassword] = useState("");
  const [accountActionLoading, setAccountActionLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadDashboard() {
    const [documentData, reminderData, binData] = await Promise.all([
      getDocuments(),
      getReminders(),
      getBin(),
    ]);

    setDocuments(getList(documentData));
    setReminders(getList(reminderData));
    setBinItems(getList(binData));
  }

  async function loadIntegrationSettings() {
    setSettingsLoading(true);

    try {
      const [preferences, calendarStatus, events] = await Promise.all([
        getNotificationPreferences(),
        getGoogleCalendarStatus(),
        getGoogleCalendarEvents(),
      ]);

      setNotificationPreferences(getPreferences(preferences));
      setGoogleCalendarStatus(calendarStatus);
      setCalendarEvents(getList(events));
    } finally {
      setSettingsLoading(false);
    }
  }

  useEffect(() => {
    async function checkSession() {
      try {
        const result = await getMe();
        setUser(result.user);
        await loadDashboard();
      } catch {
        setUser(null);
      }
    }

    checkSession();
  }, []);

  useEffect(() => {
    if (!user) return;

    const timer = window.setTimeout(async () => {
      try {
        setDocuments(getList(await getDocuments({ q: search })));
      } catch (err) {
        setError(err.message);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [search, user]);

  function showError(message) {
    setError(message || "Something went wrong.");
    setNotice("");
  }

  function showNotice(message) {
    setNotice(message);
    setError("");
  }

  async function handleAuth(event) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result =
        authMode === "signup"
          ? await signup(authForm)
          : await login(authForm);

      setUser(result.user);
      await loadDashboard();
      showNotice(`Welcome${result.user?.name ? `, ${result.user.name}` : ""}!`);
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const result = await forgotPassword(authForm.email.trim());
      showNotice(
        result.message ||
          "If an account exists for that email, a password-reset link will be sent."
      );
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!resetToken) {
      showError("This password-reset link is missing its token. Request a new link.");
      return;
    }
    if (resetForm.new_password !== resetForm.confirm_password) {
      showError("New password and confirmation do not match.");
      return;
    }

    setLoading(true);
    try {
      const result = await resetPassword(resetToken, resetForm.new_password);
      setResetForm({ new_password: "", confirm_password: "" });
      setResetToken("");
      window.history.replaceState({}, document.title, window.location.pathname);
      setAuthMode("login");
      showNotice(result.message || "Your password has been reset. You can now log in.");
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    logout();
    setUser(null);
    setDocuments([]);
    setReminders([]);
    setBinItems([]);
    setChatMessages([]);
    setVoiceSummary("");
    setNotificationPreferences({});
    setGoogleCalendarStatus(null);
    setCalendarEvents([]);
    setActivePage("documents");
  }

  async function handleUpload(event) {
    event.preventDefault();

    if (!uploadFile) {
      showError("Choose a file first.");
      return;
    }

    setLoading(true);

    try {
      const fullCategory = uploadSubcategory
        ? `${uploadCategory} / ${uploadSubcategory}`
        : uploadCategory;
      await uploadDocument(uploadFile, fullCategory);
      setUploadFile(null);
      setUploadCategory("");
      setUploadSubcategory("");
      event.target.reset();
      await loadDashboard();
      showNotice("Document uploaded successfully.");
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload(file) {
    try {
      const blob = await downloadDocument(file.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");

      link.href = url;
      link.download = file.name;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleMoveToBin(documentId) {
    if (!window.confirm("Move this PDF to the Bin?")) return;

    try {
      await deleteDocument(documentId);
      await loadDashboard();
      showNotice("PDF moved to the Bin. It can be restored for 15 days.");
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleCreateReminder(event) {
    event.preventDefault();

    try {
      await createReminder({
        ...reminderForm,
        document_id: reminderForm.document_id || null,
      });
      setReminderForm({
        title: "", date: "", category: "", subcategory: "",
        document_id: "", gmail: false, google_calendar: false,
      });
      await loadDashboard();
      showNotice("Reminder created.");
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleToggleReminder(reminder) {
    try {
      await updateReminderCompleted(reminder.id, !reminder.completed);
      setReminders(getList(await getReminders()));
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleDeleteReminder(reminderId) {
    try {
      await deleteReminder(reminderId);
      setReminders(getList(await getReminders()));
      showNotice("Reminder deleted.");
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleRestore(documentId) {
    try {
      await restoreFromBin(documentId);
      await loadDashboard();
      showNotice("PDF restored.");
    } catch (err) {
      showError(err.message);
    }
  }

  async function handlePermanentDelete(documentId) {
    if (!window.confirm("Permanently delete this PDF? This cannot be undone.")) {
      return;
    }

    try {
      await permanentlyDelete(documentId);
      await loadDashboard();
      showNotice("PDF permanently deleted.");
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleChat(event) {
    event.preventDefault();

    if (!selectedDocument) {
      showError("Select a PDF before asking a question.");
      return;
    }

    const question = chatQuestion.trim();
    if (!question) return;

    const updatedHistory = [
      ...chatMessages,
      { role: "user", content: question },
    ];

    setChatMessages(updatedHistory);
    setChatQuestion("");
    setLoading(true);
    setError("");

    try {
      const result = await chatWithPdf({
        document_id: selectedDocument,
        question,
        history: chatMessages,
      });

      setChatMessages([
        ...updatedHistory,
        { role: "assistant", content: result.answer },
      ]);
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVoiceSummary() {
    if (!selectedDocument) {
      showError("Select a PDF first.");
      return;
    }

    setLoading(true);

    try {
      const result = await summarizePdfVoice(selectedDocument);
      setVoiceSummary(result.summary);

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(
          new SpeechSynthesisUtterance(result.summary)
        );
      } else {
        showNotice(
          "Summary generated. Speech playback is not supported in this browser."
        );
      }
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function openSettings() {
    setActivePage("settings");

    try {
      const [me] = await Promise.all([getMe(), loadIntegrationSettings()]);
      setUser(me.user);
      setProfileForm({ name: me.user?.name || "", email: me.user?.email || "" });
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleUpdateProfile(event) {
    event.preventDefault();
    setAccountActionLoading(true);
    try {
      const result = await updateAccountProfile(profileForm);
      setUser(result.user);
      setProfileForm({ name: result.user.name, email: result.user.email });
      showNotice(result.message || "Profile updated successfully.");
    } catch (err) {
      showError(err.message);
    } finally {
      setAccountActionLoading(false);
    }
  }

  async function handleChangePassword(event) {
    event.preventDefault();
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      showError("New password and confirmation do not match.");
      return;
    }
    setAccountActionLoading(true);
    try {
      const result = await changePassword({
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });
      setPasswordForm({ current_password: "", new_password: "", confirm_password: "" });
      showNotice(result.message || "Password changed successfully.");
    } catch (err) {
      showError(err.message);
    } finally {
      setAccountActionLoading(false);
    }
  }

  async function handleDeleteAccount(event) {
    event.preventDefault();
    const confirmed = window.confirm(
      "Permanently delete your DocuSphere account and all associated documents and reminders? This cannot be undone."
    );
    if (!confirmed) return;

    setAccountActionLoading(true);
    try {
      const result = await deleteAccount(deletePassword);
      logout();
      setUser(null);
      setDocuments([]);
      setReminders([]);
      setBinItems([]);
      setChatMessages([]);
      setVoiceSummary("");
      setDeletePassword("");
      setActivePage("documents");
      showNotice(result.message || "Your account has been deleted.");
    } catch (err) {
      showError(err.message);
    } finally {
      setAccountActionLoading(false);
    }
  }

  async function handlePreferenceChange(key, value) {
    const previousPreferences = notificationPreferences;

    setNotificationPreferences((current) => ({
      ...current,
      [key]: value,
    }));

    try {
      const result = await updateNotificationPreferences({ [key]: value });
      setNotificationPreferences(getPreferences(result));
      showNotice("Notification preference saved.");
    } catch (err) {
      setNotificationPreferences(previousPreferences);
      showError(err.message);
    }
  }

  async function handleDisconnectGmail() {
    try {
      await disconnectGmailReminders();
      const result = await getNotificationPreferences();
      setNotificationPreferences(getPreferences(result));
      showNotice("Gmail reminders disconnected.");
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleConnectGoogleCalendar() {
    try {
      const result = await connectGoogleCalendar();
      const authorizationUrl = getAuthorizationUrl(result);

      if (!authorizationUrl) {
        showError(
          "The Google connect endpoint did not return an authorization URL. Check its response in the backend."
        );
        return;
      }

      window.location.assign(authorizationUrl);
    } catch (err) {
      showError(err.message);
    }
  }

  async function handleRefreshCalendar() {
    try {
      const [status, events] = await Promise.all([
        getGoogleCalendarStatus(),
        getGoogleCalendarEvents(),
      ]);

      setGoogleCalendarStatus(status);
      setCalendarEvents(getList(events));
      showNotice("Google Calendar refreshed.");
    } catch (err) {
      showError(err.message);
    }
  }

  if (!user) {
    const isAuthForm = authMode === "login" || authMode === "signup";

    return (
      <main className="auth-screen">
        <section className="auth-card">
          <div className="brand-mark">D</div>
          <p className="eyebrow">YOUR PERSONAL DOCUMENT SPACE</p>
          <h1>DocuSphere</h1>
          <p className="muted">
            Keep important documents organized, searchable, and on time.
          </p>

          {isAuthForm ? (
            <div className="auth-tabs">
              <button
                className={authMode === "login" ? "active" : ""}
                onClick={() => {
                  setAuthMode("login");
                  setError("");
                  setNotice("");
                }}
                type="button"
              >
                Log in
              </button>
              <button
                className={authMode === "signup" ? "active" : ""}
                onClick={() => {
                  setAuthMode("signup");
                  setError("");
                  setNotice("");
                }}
                type="button"
              >
                Create account
              </button>
            </div>
          ) : (
            <div className="auth-reset-heading">
              <h2>
                {authMode === "forgot" ? "Forgot password?" : "Create a new password"}
              </h2>
              <p className="muted">
                {authMode === "forgot"
                  ? "Enter your account email and we’ll send you a reset link."
                  : "Choose a new password for your DocuSphere account."}
              </p>
            </div>
          )}

          {authMode === "reset" ? (
            <form onSubmit={handleResetPassword} className="form-stack">
              <label>
                New password
                <input
                  required
                  minLength="8"
                  maxLength="128"
                  type="password"
                  autoComplete="new-password"
                  value={resetForm.new_password}
                  onChange={(event) =>
                    setResetForm({ ...resetForm, new_password: event.target.value })
                  }
                  placeholder="At least 8 characters"
                />
              </label>
              <label>
                Confirm new password
                <input
                  required
                  minLength="8"
                  maxLength="128"
                  type="password"
                  autoComplete="new-password"
                  value={resetForm.confirm_password}
                  onChange={(event) =>
                    setResetForm({ ...resetForm, confirm_password: event.target.value })
                  }
                  placeholder="Enter your new password again"
                />
              </label>
              {error && <p className="alert error">{error}</p>}
              <button className="primary-button" disabled={loading}>
                {loading ? "Please wait…" : "Reset password"}
              </button>
              <button
                className="auth-text-button"
                style={{
                  background: "none",
                  border: 0,
                  color: "#bca4ff",
                  cursor: "pointer",
                  font: "inherit",
                  padding: "8px 0",
                  textDecoration: "underline",
                }}
                type="button"
                onClick={() => {
                  setAuthMode("forgot");
                  setError("");
                  setNotice("");
                }}
              >
                Request a new reset link
              </button>
            </form>
          ) : authMode === "forgot" ? (
            <form onSubmit={handleForgotPassword} className="form-stack">
              <label>
                Email
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={authForm.email}
                  onChange={(event) =>
                    setAuthForm({ ...authForm, email: event.target.value })
                  }
                  placeholder="you@example.com"
                />
              </label>
              {error && <p className="alert error">{error}</p>}
              {notice && <p className="alert success" style={{ color: "#b7f0c0", background: "rgba(55, 160, 95, 0.12)", padding: "10px 12px", borderRadius: "10px" }}>{notice}</p>}
              <button className="primary-button" disabled={loading}>
                {loading ? "Sending…" : "Send reset link"}
              </button>
              <button
                className="auth-text-button"
                style={{
                  background: "none",
                  border: 0,
                  color: "#bca4ff",
                  cursor: "pointer",
                  font: "inherit",
                  padding: "8px 0",
                  textDecoration: "underline",
                }}
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setError("");
                  setNotice("");
                }}
              >
                Back to log in
              </button>
            </form>
          ) : (
            <form onSubmit={handleAuth} className="form-stack">
              {authMode === "signup" && (
                <label>
                  Full name
                  <input
                    required
                    minLength="2"
                    value={authForm.name}
                    onChange={(event) =>
                      setAuthForm({ ...authForm, name: event.target.value })
                    }
                    placeholder="Your name"
                  />
                </label>
              )}

              <label>
                Email
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={authForm.email}
                  onChange={(event) =>
                    setAuthForm({ ...authForm, email: event.target.value })
                  }
                  placeholder="you@example.com"
                />
              </label>

              <label>
                Password
                <input
                  required
                  minLength="8"
                  type="password"
                  autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                  value={authForm.password}
                  onChange={(event) =>
                    setAuthForm({ ...authForm, password: event.target.value })
                  }
                  placeholder="At least 8 characters"
                />
              </label>

              {authMode === "login" && (
                <div className="auth-forgot-row" style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    className="auth-text-button"
                    style={{
                  background: "none",
                  border: 0,
                  color: "#bca4ff",
                  cursor: "pointer",
                  font: "inherit",
                  padding: "8px 0",
                  textDecoration: "underline",
                }}
                    type="button"
                    onClick={() => {
                      setAuthMode("forgot");
                      setError("");
                      setNotice("");
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {error && <p className="alert error">{error}</p>}
              {notice && <p className="alert success" style={{ color: "#b7f0c0", background: "rgba(55, 160, 95, 0.12)", padding: "10px 12px", borderRadius: "10px" }}>{notice}</p>}

              <button className="primary-button" disabled={loading}>
                {loading
                  ? "Please wait…"
                  : authMode === "signup"
                    ? "Create account"
                    : "Log in"}
              </button>
            </form>
          )}
        </section>
      </main>
    );
  }

  const currentDocument = documents.find(
    (document) => document.id === selectedDocument
  );

  const booleanPreferences = Object.entries(notificationPreferences).filter(
    ([, value]) => typeof value === "boolean"
  );

  const calendarConnected =
    googleCalendarStatus?.connected ??
    googleCalendarStatus?.is_connected ??
    googleCalendarStatus?.authenticated ??
    null;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark small">D</div>
          <span>DocuSphere</span>
        </div>

        <p className="sidebar-label">WORKSPACE</p>

        <nav className="nav-list">
          <button
            className={activePage === "documents" ? "selected" : ""}
            onClick={() => setActivePage("documents")}
          >
            <span>▤</span> Documents
          </button>
          <button
            className={activePage === "reminders" ? "selected" : ""}
            onClick={() => setActivePage("reminders")}
          >
            <span>◷</span> Reminders
          </button>
          <button
            className={activePage === "bin" ? "selected" : ""}
            onClick={() => setActivePage("bin")}
          >
            <span>⌑</span> Bin
            {binItems.length > 0 && (
              <span className="nav-count">{binItems.length}</span>
            )}
          </button>
          <button
            className={activePage === "settings" ? "selected" : ""}
            onClick={openSettings}
          >
            <span>⚙</span> Settings
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="user-avatar">
            {(user.name || user.email || "U").charAt(0).toUpperCase()}
          </div>
          <div className="user-info">
            <strong>{user.name || "My account"}</strong>
            <span>{user.email}</span>
          </div>
          <button
            className="logout-button"
            onClick={handleLogout}
            title="Log out"
          >
            ↗
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">YOUR PERSONAL ARCHIVE</p>
            <h1>Hello{user.name ? `, ${user.name.split(" ")[0]}` : ""}.</h1>
            <p className="muted">
              Your important documents, all in one place.
            </p>
          </div>

          <div className="topbar-actions">
            <span className="secure-label">● Private workspace</span>
          </div>
        </header>

        {(error || notice) && (
          <div className={`alert ${error ? "error" : "success"}`}>
            <span>{error || notice}</span>
            <button
              onClick={() => {
                setError("");
                setNotice("");
              }}
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}

        {activePage === "documents" && (
          <>
            <section className="stats-grid">
              <div className="stat-card">
                <span className="stat-icon">▤</span>
                <p>Total documents</p>
                <strong>{documents.length}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-icon">◷</span>
                <p>Active reminders</p>
                <strong>
                  {reminders.filter((item) => !item.completed).length}
                </strong>
              </div>
              <div className="stat-card">
                <span className="stat-icon">⌑</span>
                <p>In the Bin</p>
                <strong>{binItems.length}</strong>
              </div>
            </section>

            <section className="panel upload-panel">
              <div className="section-heading">
                <div>
                  <h2>Add a document</h2>
                  <p>Upload a PDF or another supported file.</p>
                </div>
              </div>

              <form className="upload-form" onSubmit={handleUpload}>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                  onChange={(event) =>
                    setUploadFile(event.target.files?.[0] || null)
                  }
                />
                <input
                  value={uploadCategory}
                  onChange={(event) => setUploadCategory(event.target.value)}
                  placeholder="Category (e.g. Finance)"
                  maxLength="40"
                />
                <input
                  value={uploadSubcategory}
                  onChange={(event) => setUploadSubcategory(event.target.value)}
                  placeholder="Subcategory (e.g. Bills)"
                  maxLength="40"
                />
                <button className="primary-button" disabled={loading}>
                  {loading ? "Working…" : "Upload"}
                </button>
              </form>
            </section>

            <section className="panel">
              <div className="section-heading document-heading">
                <div>
                  <h2>Your documents</h2>
                  <p>Search and open files stored in your account.</p>
                </div>
                <input
                  className="search-input"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search documents…"
                />
              </div>

              {documents.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">▤</div>
                  <h3>No documents found</h3>
                  <p>Upload a document to see it here.</p>
                </div>
              ) : (
                <div className="document-list">
                  {documents.map((document) => (
                    <article className="document-row" key={document.id}>
                      <div className="file-icon">PDF</div>
                      <div className="document-details">
                        <strong>{document.name}</strong>
                        <span>
                          {document.category} · {formatSize(document.size)} ·{" "}
                          {readableDate(document.date)}
                        </span>
                      </div>
                      <div className="row-actions">
                        <button onClick={() => handleDownload(document)}>
                          Download
                        </button>
                        {document.name.toLowerCase().endsWith(".pdf") && (
                          <button
                            onClick={() => {
                              setSelectedDocument(document.id);
                              setChatMessages([]);
                              setVoiceSummary("");
                              setActivePage("assistant");
                            }}
                          >
                            Ask AI
                          </button>
                        )}
                        {document.name.toLowerCase().endsWith(".pdf") && (
                          <button
                            className="danger-text"
                            onClick={() => handleMoveToBin(document.id)}
                          >
                            Move to Bin
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activePage === "assistant" && (
          <section className="panel assistant-panel">
            <div className="section-heading">
              <div>
                <h2>PDF assistant</h2>
                <p>Ask questions using only the selected stored PDF.</p>
              </div>
              <select
                value={selectedDocument}
                onChange={(event) => {
                  setSelectedDocument(event.target.value);
                  setChatMessages([]);
                  setVoiceSummary("");
                }}
              >
                <option value="">Select a PDF</option>
                {documents
                  .filter((document) =>
                    document.name.toLowerCase().endsWith(".pdf")
                  )
                  .map((document) => (
                    <option key={document.id} value={document.id}>
                      {document.name}
                    </option>
                  ))}
              </select>
            </div>

            {currentDocument && (
              <p className="selected-file">
                Selected: <strong>{currentDocument.name}</strong>
              </p>
            )}

            <div className="chat-window">
              {chatMessages.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">✧</div>
                  <h3>Ask your document</h3>
                  <p>
                    Try “What is the expiry date?” or “Summarize this PDF.”
                  </p>
                </div>
              ) : (
                chatMessages.map((message, index) => (
                  <div
                    className={`chat-message ${message.role}`}
                    key={`${message.role}-${index}`}
                  >
                    <span>
                      {message.role === "user" ? "You" : "DocuSphere AI"}
                    </span>
                    <p>{message.content}</p>
                  </div>
                ))
              )}
            </div>

            <form className="chat-form" onSubmit={handleChat}>
              <input
                value={chatQuestion}
                onChange={(event) => setChatQuestion(event.target.value)}
                placeholder="Ask a question about this PDF…"
              />
              <button className="primary-button" disabled={loading}>
                Send
              </button>
            </form>

            <div className="voice-tools">
              <button
                className="secondary-button"
                onClick={handleVoiceSummary}
                disabled={loading}
              >
                Generate voice summary
              </button>
              <button className="secondary-button" onClick={stopSpeaking}>
                Stop speaking
              </button>
            </div>

            {voiceSummary && (
              <div className="summary-box">
                <h3>Voice summary</h3>
                <p>{voiceSummary}</p>
              </div>
            )}
          </section>
        )}

        {activePage === "reminders" && (
          <>
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Create a reminder</h2>
                  <p>Choose a topic, date, category, and notification channels.</p>
                </div>
              </div>

              <form className="form-stack" onSubmit={handleCreateReminder}>
                <input
                  required
                  value={reminderForm.title}
                  onChange={(event) => setReminderForm({ ...reminderForm, title: event.target.value })}
                  placeholder="Reminder topic (e.g. Warranty expires)"
                />
                <input
                  required
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={reminderForm.date}
                  onChange={(event) => setReminderForm({ ...reminderForm, date: event.target.value })}
                />
                <input
                  value={reminderForm.category}
                  onChange={(event) => setReminderForm({ ...reminderForm, category: event.target.value })}
                  placeholder="Category (e.g. Finance, Education, Personal)"
                  maxLength="40"
                />
                <input
                  value={reminderForm.subcategory}
                  onChange={(event) => setReminderForm({ ...reminderForm, subcategory: event.target.value })}
                  placeholder="Subcategory (optional)"
                  maxLength="40"
                />
                <select
                  value={reminderForm.document_id}
                  onChange={(event) => setReminderForm({ ...reminderForm, document_id: event.target.value })}
                >
                  <option value="">No linked document (optional)</option>
                  {documents.map((document) => (
                    <option key={document.id} value={document.id}>{document.name}</option>
                  ))}
                </select>
                <div className="notification-channel-options">
                  <p><strong>Notify me through:</strong></p>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={reminderForm.gmail}
                      onChange={(event) => setReminderForm({ ...reminderForm, gmail: event.target.checked })}
                    />
                    Gmail notification
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={reminderForm.google_calendar}
                      onChange={(event) => setReminderForm({ ...reminderForm, google_calendar: event.target.checked })}
                    />
                    Google Calendar
                  </label>
                  <p className="muted-text">Leave both unchecked to keep the reminder only in DocuSphere.</p>
                </div>
                <button className="primary-button" disabled={loading}>{loading ? "Creating…" : "Create reminder"}</button>
              </form>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Your reminders</h2>
                  <p>Mark reminders complete or remove them.</p>
                </div>
              </div>
              {reminders.length === 0 ? (
                <div className="empty-state">
                  <h3>No reminders yet</h3>
                  <p>Create a reminder above.</p>
                </div>
              ) : (
                <div className="document-list">
                  {reminders.map((reminder) => (
                    <article className="document-row" key={reminder.id}>
                      <input
                        type="checkbox"
                        checked={Boolean(reminder.completed)}
                        onChange={() => handleToggleReminder(reminder)}
                        aria-label="Mark reminder complete"
                      />
                      <div className="document-details">
                        <strong className={reminder.completed ? "completed" : ""}>{reminder.title}</strong>
                        <span>{reminder.category || "Uncategorized"}{reminder.subcategory ? ` / ${reminder.subcategory}` : ""} · {readableDate(reminder.date)}</span>
                        {reminder.document_name && <span>Document: {reminder.document_name}</span>}
                        <span>Notifications: {[reminder.gmail ? "Gmail" : null, reminder.google_calendar ? "Google Calendar" : null].filter(Boolean).join(" + ") || "DocuSphere only"}</span>
                      </div>
                      <div className="row-actions">
                        <button className="danger-text" onClick={() => handleDeleteReminder(reminder.id)}>Delete</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activePage === "bin" && (
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Bin</h2>
                <p>
                  Deleted PDFs stay here for 15 days before permanent removal.
                </p>
              </div>
            </div>

            {binItems.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">⌑</div>
                <h3>Your Bin is empty</h3>
                <p>PDFs you move to the Bin will appear here.</p>
              </div>
            ) : (
              <div className="document-list">
                {binItems.map((document) => (
                  <article className="document-row" key={document.id}>
                    <div className="file-icon">PDF</div>
                    <div className="document-details">
                      <strong>{document.name}</strong>
                      <span>
                        {document.days_remaining} days remaining · Expires{" "}
                        {new Date(document.expires_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="row-actions">
                      <button onClick={() => handleRestore(document.id)}>
                        Restore
                      </button>
                      <button
                        className="danger-text"
                        onClick={() => handlePermanentDelete(document.id)}
                      >
                        Delete permanently
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activePage === "settings" && (
          <>
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Account information</h2>
                  <p>Manage your DocuSphere profile details.</p>
                </div>
              </div>
              <form className="form-stack" onSubmit={handleUpdateProfile}>
                <label>
                  Display name
                  <input
                    required
                    minLength="2"
                    maxLength="80"
                    value={profileForm.name}
                    onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })}
                    placeholder="Your display name"
                  />
                </label>
                <label>
                 Email address
                  <input
                  className="account-email-input readonly-input"
                  type="email"
                  value={profileForm.email}
                  readOnly
                  autoComplete="email"
                  />
                 </label>
                 <p className="muted">Your account currently uses a display name rather than a separate username.</p>
                <button className="primary-button" disabled={accountActionLoading}>
                  Save profile changes
                </button>
              </form>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Change password</h2>
                  <p>Enter your current password and choose a new one.</p>
                </div>
              </div>
              <form className="form-stack" onSubmit={handleChangePassword}>
                <label>
                  Current password
                  <input type="password" required autoComplete="current-password" value={passwordForm.current_password} onChange={(event) => setPasswordForm({ ...passwordForm, current_password: event.target.value })} />
                </label>
                <label>
                  New password
                  <input type="password" required minLength="8" maxLength="128" autoComplete="new-password" value={passwordForm.new_password} onChange={(event) => setPasswordForm({ ...passwordForm, new_password: event.target.value })} />
                </label>
                <label>
                  Confirm new password
                  <input type="password" required minLength="8" maxLength="128" autoComplete="new-password" value={passwordForm.confirm_password} onChange={(event) => setPasswordForm({ ...passwordForm, confirm_password: event.target.value })} />
                </label>
                <button className="primary-button" disabled={accountActionLoading}>Change password</button>
              </form>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Delete account</h2>
                  <p>This permanently deletes your account, documents, and reminders. This action cannot be undone.</p>
                </div>
              </div>
              <form className="form-stack" onSubmit={handleDeleteAccount}>
                <label>
                  Confirm with your current password
                  <input type="password" required autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} />
                </label>
                <button className="danger-text" type="submit" disabled={accountActionLoading || !deletePassword}>
                  Permanently delete my account
                </button>
              </form>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Gmail reminders</h2>
                  <p>
                    Manage the notification preferences returned by your
                    DocuSphere backend.
                  </p>
                </div>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={loadIntegrationSettings}
                  disabled={settingsLoading}
                >
                  {settingsLoading ? "Loading…" : "Refresh settings"}
                </button>
              </div>

              {settingsLoading ? (
                <p className="muted">Loading notification settings…</p>
              ) : booleanPreferences.length === 0 ? (
                <div className="empty-state">
                  <h3>No boolean preferences returned</h3>
                  <p>
                    Your preferences endpoint may use a different response
                    structure. Check its response and update the field mapping
                    in this page.
                  </p>
                </div>
              ) : (
                <div className="document-list">
                  {booleanPreferences.map(([key, value]) => (
                    <article className="document-row" key={key}>
                      <div className="document-details">
                        <strong>{formatPreferenceLabel(key)}</strong>
                        <span>Turn this notification preference on or off.</span>
                      </div>
                      <label className="setting-toggle">
                        <input
                          type="checkbox"
                          checked={value}
                          onChange={(event) =>
                            handlePreferenceChange(key, event.target.checked)
                          }
                        />
                        {value ? "Enabled" : "Disabled"}
                      </label>
                    </article>
                  ))}
                </div>
              )}

              <div className="row-actions">
                <button
                  className="danger-text"
                  type="button"
                  onClick={handleDisconnectGmail}
                >
                  Disconnect Gmail reminders
                </button>
              </div>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Google Calendar</h2>
                  <p>
                    Connect your calendar and view events returned by Google.
                  </p>
                </div>
              </div>

              <p className="muted">
                Connection status:{" "}
                <strong>
                  {calendarConnected === null
                    ? googleCalendarStatus
                      ? JSON.stringify(googleCalendarStatus)
                      : "Not loaded"
                    : calendarConnected
                      ? "Connected"
                      : "Not connected"}
                </strong>
              </p>

              <div className="row-actions">
                <button
                  className="primary-button"
                  type="button"
                  onClick={handleConnectGoogleCalendar}
                >
                  Connect Google Calendar
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={handleRefreshCalendar}
                >
                  Refresh events
                </button>
              </div>

              <div className="document-list">
                {calendarEvents.length === 0 ? (
                  <div className="empty-state">
                    <h3>No calendar events returned</h3>
                    <p>
                      Connect your calendar or refresh to load events available
                      from your backend.
                    </p>
                  </div>
                ) : (
                  calendarEvents.map((event, index) => (
                    <article
                      className="document-row"
                      key={event.id ?? event.htmlLink ?? index}
                    >
                      <div className="document-details">
                        <strong>{getEventTitle(event)}</strong>
                        <span>{formatEventDate(getEventDate(event))}</span>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          </>
        )}

        <footer className="app-footer">
          DocuSphere · Your documents, thoughtfully organized.
        </footer>
      </main>
    </div>
  );
}