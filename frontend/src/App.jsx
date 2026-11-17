import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

import {
  signup,
  login,
  getCurrentUser,
  logout,
  getToken,
  setToken,
  clearToken,
  forgotPassword,
  resetPassword,
  deleteAccount,
  getDocuments,
  uploadDocument,
  deleteDocument as deleteDocumentApi,
  getDocumentUrl,
  updateDocumentCategory,
  getReminders,
  createReminder,
  deleteReminder as deleteReminderApi,
  deleteCategory as deleteCategoryApi,
  getGoogleCalendarAuthorizationUrl,
  getGoogleCalendarStatus,
  getGoogleCalendarEvents,
} from "./services/api";

const defaultCategories = [
  "Bills",
  "Certificates",
  "Insurance",
  "Personal",
  "Other",
];

const BUILT_IN_CATEGORIES = ["All", ...defaultCategories];

const allowedFileTypes = /\.(pdf|png|jpe?g|txt|csv|docx?)$/i;
const MAX_FILE_SIZE = 20 * 1024 * 1024;

function readSaved(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function formatFileSize(size) {
  if (typeof size !== "number") return size || "Unknown size";

  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function isBuiltInCategory(name) {
  return BUILT_IN_CATEGORIES.some(
    (item) => item.toLowerCase() === name.toLowerCase()
  );
}

function normalizeDocument(doc) {
  return {
    ...doc,
    size:
      typeof doc.size === "number"
        ? formatFileSize(doc.size)
        : doc.size,
  };
}

const authPageStyle = {
  minHeight: "100vh",
  display: "grid",
  placeItems: "center",
  padding: 24,
  boxSizing: "border-box",
};

const authCardStyle = {
  width: "100%",
  maxWidth: 420,
  padding: 32,
  borderRadius: 18,
  background: "var(--panel, #ffffff)",
  color: "var(--text, #20242c)",
  boxShadow: "0 18px 60px rgba(0,0,0,0.12)",
  boxSizing: "border-box",
};

const authTabsStyle = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 8,
  margin: "24px 0",
};

const authTabStyle = {
  padding: "11px 14px",
  borderRadius: 9,
  border: "1px solid #d8dce3",
  background: "transparent",
  cursor: "pointer",
};

const authActiveTabStyle = {
  ...authTabStyle,
  background: "#202b49",
  borderColor: "#202b49",
  color: "#ffffff",
};

const authLabelStyle = {
  display: "grid",
  gap: 7,
  fontSize: 13,
  fontWeight: 600,
};

const authInputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 13px",
  borderRadius: 9,
  border: "1px solid #d8dce3",
  background: "transparent",
  color: "inherit",
  font: "inherit",
};

const authSubmitStyle = {
  padding: "13px 16px",
  border: 0,
  borderRadius: 9,
  background: "#202b49",
  color: "#ffffff",
  fontWeight: 700,
  cursor: "pointer",
};

const authErrorStyle = {
  margin: 0,
  padding: 10,
  borderRadius: 8,
  color: "#a32626",
  background: "rgba(220, 50, 50, 0.09)",
  fontSize: 13,
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
    // Google Calendar state
  const [googleCalendarConnected, setGoogleCalendarConnected] = useState(false);
  const [googleCalendarEvents, setGoogleCalendarEvents] = useState([]);
  const [googleCalendarLoading, setGoogleCalendarLoading] = useState(false);
  const [googleCalendarError, setGoogleCalendarError] = useState("");
  
  // Start Google Calendar OAuth connection.
  async function handleGoogleCalendarConnect() {
    try {
      setGoogleCalendarError("");
      setGoogleCalendarLoading(true);

      const result = await getGoogleCalendarAuthorizationUrl();

      if (!result?.authorization_url) {
        throw new Error("Google authorization URL was not returned.");
      }

      window.location.assign(result.authorization_url);
    } catch (error) {
      setGoogleCalendarError(
        error.message || "Could not connect Google Calendar."
      );
      setGoogleCalendarLoading(false);
    }
  }

  const [authMode, setAuthMode] = useState(() =>
    new URLSearchParams(window.location.search).has("reset_token")
      ? "reset"
      : "login"
  );

  const [authResetToken, setAuthResetToken] = useState(() =>
    new URLSearchParams(window.location.search).get("reset_token") || ""
  );

  const [authNewPassword, setAuthNewPassword] = useState("");
  const [authConfirmPassword, setAuthConfirmPassword] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deleteAccountPassword, setDeleteAccountPassword] = useState("");
  const [deleteAccountError, setDeleteAccountError] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [previewUrl, setPreviewUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");

  const [docs, setDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [apiError, setApiError] = useState("");

  const [reminders, setReminders] = useState([]);
  const [reminderError, setReminderError] = useState("");
  const [savingReminder, setSavingReminder] = useState(false);
  const [reminderDocumentId, setReminderDocumentId] = useState("");

  const [notificationPermission, setNotificationPermission] = useState(
    "Notification" in window
      ? Notification.permission
      : "unsupported"
  );

  const notified = useRef(new Set());

  // Categories are derived from documents returned by the backend.
  const [categories, setCategories] = useState(defaultCategories);

  const [dark, setDark] = useState(() =>
    readSaved("ds-dark", false)
  );

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selected, setSelected] = useState(null);

  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");

  const [pendingFiles, setPendingFiles] = useState([]);
  const [chosenCategory, setChosenCategory] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [uploadError, setUploadError] = useState("");

  const [editingCategory, setEditingCategory] = useState(false);
  const [editCategoryChoice, setEditCategoryChoice] = useState("");
  const [editCustomCategory, setEditCustomCategory] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);
  const [categoryEditError, setCategoryEditError] = useState("");
  const [deletingCategory, setDeletingCategory] = useState("");

  const fileRef = useRef(null);

  // Restore the signed-in session when the app is refreshed.
  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!getToken()) {
        if (!cancelled) setAuthLoading(false);
        return;
      }

      try {
        const currentUser = await getCurrentUser();

        if (!cancelled) {
          setUser(currentUser?.user ?? currentUser);
        }
      } catch (error) {
        clearToken();

        if (!cancelled) {
          setUser(null);
          setAuthError(
            error.message ||
            "Your session has expired. Please log in again."
          );
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load private data only after a valid user session is established.
  useEffect(() => {
    if (!user) {
      setDocs([]);
      setReminders([]);
      setCategories(defaultCategories);
      setLoadingDocs(false);
      return;
    }

    let cancelled = false;

    async function loadData() {
      try {
        setApiError("");

        const [documents, savedReminders] = await Promise.all([
          getDocuments(),
          getReminders(),
        ]);

        if (!cancelled) {
          setDocs(documents.map(normalizeDocument));
          setReminders(savedReminders);

          const allCategories = [
            ...defaultCategories,
            ...documents.map((doc) => doc.category),
          ].filter(Boolean);

          setCategories([
            ...new Map(
              allCategories.map((item) => [
                item.trim().toLowerCase(),
                item.trim(),
              ])
            ).values(),
          ]);
        }
      } catch (error) {
        if (!cancelled) {
          setApiError(
            error.message || "Could not load DocuSphere data."
          );
        }
      } finally {
        if (!cancelled) setLoadingDocs(false);
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [user]);


  // Load Google Calendar connection status and events.
  useEffect(() => {
    if (!user) {
      setGoogleCalendarConnected(false);
      setGoogleCalendarEvents([]);
      return;
    }

    let cancelled = false;

    async function loadGoogleCalendar() {
      setGoogleCalendarLoading(true);
      setGoogleCalendarError("");

      try {
        const status = await getGoogleCalendarStatus();

        if (cancelled) return;

        setGoogleCalendarConnected(status.connected);

        if (status.connected) {
          const events = await getGoogleCalendarEvents();

          if (!cancelled) {
            setGoogleCalendarEvents(
              events.events || events
            );
          }
        } else {
          setGoogleCalendarEvents([]);
        }
      } catch (error) {
        if (!cancelled) {
          setGoogleCalendarError(
            error.message || "Could not load Google Calendar."
          );
        }
      } finally {
        if (!cancelled) {
          setGoogleCalendarLoading(false);
        }
      }
    }

    loadGoogleCalendar();

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    localStorage.setItem("ds-dark", JSON.stringify(dark));
  }, [dark]);

  // Fetch protected previews with the current user's bearer token.
  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";

    async function loadPreview() {
      setPreviewUrl("");
      setPreviewError("");

      if (!selected) {
        setPreviewLoading(false);
        return;
      }

      setPreviewLoading(true);

      try {
        const result = await getDocumentUrl(selected.id);

        const url =
          result instanceof Blob
            ? URL.createObjectURL(result)
            : result?.url || result;

        if (typeof url !== "string" || !url) {
          throw new Error(
            "The server did not return a preview URL."
          );
        }

        objectUrl = url.startsWith("blob:") ? url : "";

        if (!cancelled) {
          setPreviewUrl(url);
        }
      } catch (error) {
        if (!cancelled) {
          setPreviewError(
            error.message ||
            "Could not load this document preview."
          );
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }

    loadPreview();

    return () => {
      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [selected]);

  const filteredDocs = useMemo(
    () =>
      docs.filter(
        (doc) =>
          (doc.name || "")
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (category === "All" ||
            (doc.category || "").toLowerCase() ===
              category.toLowerCase())
      ),
    [docs, search, category]
  );

  const upcomingCount = reminders.filter(
    (reminder) =>
      reminder.date >= new Date().toISOString().slice(0, 10)
  ).length;

  const recentDocs = useMemo(
    () =>
      [...docs]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5),
    [docs]
  );

  async function handleAuthSubmit(event) {
    event.preventDefault();

    setAuthError("");
    setAuthNotice("");

    const email = authEmail.trim().toLowerCase();

    if (!email || !authPassword) {
      setAuthError("Enter your email address and password.");
      return;
    }

    if (authMode === "signup" && !authName.trim()) {
      setAuthError("Enter your name to create an account.");
      return;
    }

    if (authPassword.length < 8) {
      setAuthError("Password must contain at least 8 characters.");
      return;
    }

    setAuthSubmitting(true);

    try {
      let result;

      if (authMode === "signup") {
        result = await signup({
          name: authName.trim(),
          email,
          password: authPassword,
        });

        const signupToken =
          result?.access_token ||
          result?.token ||
          result?.accessToken;

        if (signupToken) {
          setToken(signupToken);
        } else {
          result = await login({
            email,
            password: authPassword,
          });
        }
      } else {
        result = await login({
          email,
          password: authPassword,
        });
      }

      const token =
        result?.access_token ||
        result?.token ||
        result?.accessToken;

      if (token) setToken(token);

      if (!getToken()) {
        throw new Error(
          "Authentication succeeded, but no access token was returned. Check services/api.js."
        );
      }

      const currentUser = await getCurrentUser();

      setUser(currentUser?.user ?? currentUser);
      setAuthPassword("");
      setAuthName("");
      setAuthError("");
      setApiError("");
      setLoadingDocs(true);
    } catch (error) {
      setAuthError(
        error.message || "Could not authenticate. Please try again."
      );

      clearToken();
      setUser(null);
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleForgotPassword(event) {
    event.preventDefault();

    setAuthError("");
    setAuthNotice("");

    const email = authEmail.trim().toLowerCase();

    if (!email) {
      setAuthError(
        "Enter the email address associated with your account."
      );
      return;
    }

    setForgotSubmitting(true);

    try {
      const result = await forgotPassword(email);

      setAuthNotice(
        result?.message ||
        "If an account exists for that email, a reset link will be sent."
      );
    } catch (error) {
      setAuthError(
        error.message || "Could not request a password reset."
      );
    } finally {
      setForgotSubmitting(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();

    setAuthError("");
    setAuthNotice("");

    if (!authResetToken) {
      setAuthError(
        "This reset link is missing or invalid. Request a new one."
      );
      return;
    }

    if (authNewPassword.length < 8) {
      setAuthError(
        "Your new password must contain at least 8 characters."
      );
      return;
    }

    if (authNewPassword !== authConfirmPassword) {
      setAuthError("The passwords do not match.");
      return;
    }

    setAuthSubmitting(true);

    try {
      const result = await resetPassword({
        token: authResetToken,
        new_password: authNewPassword,
      });

      setAuthNotice(
        result?.message ||
        "Password reset successfully. You can now log in."
      );

      setAuthMode("login");
      setAuthResetToken("");
      setAuthNewPassword("");
      setAuthConfirmPassword("");

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );
    } catch (error) {
      setAuthError(
        error.message || "Could not reset your password."
      );
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleDeleteAccount(event) {
    event.preventDefault();

    setDeleteAccountError("");

    if (!deleteAccountPassword) {
      setDeleteAccountError(
        "Enter your current password to confirm deletion."
      );
      return;
    }

    setDeletingAccount(true);

    try {
      await deleteAccount(deleteAccountPassword);

      clearToken();
      setUser(null);
      setDocs([]);
      setReminders([]);
      setCategories(defaultCategories);
      setSelected(null);
      setShowDeleteAccount(false);
      setDeleteAccountPassword("");
      setAuthMode("login");

      setAuthNotice(
        "Your DocuSphere account and its associated data have been deleted."
      );

      setAuthError("");
      setLoadingDocs(false);
    } catch (error) {
      setDeleteAccountError(
        error.message || "Could not delete your account."
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      console.warn("Logout request failed:", error);
    } finally {
      clearToken();
      setUser(null);
      setDocs([]);
      setReminders([]);
      setCategories(defaultCategories);
      setSelected(null);
      setPendingFiles([]);
      setSearch("");
      setCategory("All");
      setApiError("");
      setReminderError("");
      setAuthMode("login");
      setAuthPassword("");
      setAuthError("");
      setAuthNotice("");
      setLoadingDocs(false);
      setPreviewUrl("");
    }
  }

    function uploadFiles(event) {
    const files = Array.from(event.target.files || []);
    const validFiles = [];
    const errors = [];

    files.forEach((file) => {
      if (!allowedFileTypes.test(file.name)) {
        errors.push(`${file.name}: unsupported file type.`);
      } else if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: exceeds the 20 MB limit.`);
      } else {
        validFiles.push(file);
      }
    });

    if (validFiles.length === 0) {
      setUploadError(
        errors.length ? errors.join(" ") : "Please select a document."
      );

      event.target.value = "";
      return;
    }

    setPendingFiles(validFiles);
    setChosenCategory("");
    setCustomCategory("");
    setUploadError(errors.join(" "));
    event.target.value = "";
  }

  async function confirmUpload(event) {
    event.preventDefault();

    const requestedCategory = (
      customCategory.trim() || chosenCategory
    ).trim();

    if (!requestedCategory) {
      setUploadError("Please select or create a category.");
      return;
    }

    const existingCategory = categories.find(
      (item) =>
        item.toLowerCase() === requestedCategory.toLowerCase()
    );

    const finalCategory = existingCategory || requestedCategory;

    setUploadError("");
    setApiError("");

    const uploadedDocs = [];
    const errors = [];

    for (const file of pendingFiles) {
      try {
        const uploadResult = await uploadDocument(
          file,
          finalCategory
        );

        const uploaded =
          uploadResult?.document ?? uploadResult;

        if (!uploaded?.id) {
          throw new Error(
            "The server did not return the uploaded document."
          );
        }

        uploadedDocs.push(normalizeDocument(uploaded));
      } catch (error) {
        errors.push(`${file.name}: ${error.message}`);
      }
    }

    if (uploadedDocs.length > 0) {
      setDocs((previous) => [...uploadedDocs, ...previous]);

      setCategories((previous) => {
        const all = [
          ...defaultCategories,
          ...docs.map((doc) => doc.category),
          ...uploadedDocs.map((doc) => doc.category),
        ].filter(Boolean);

        return [
          ...new Map(
            all.map((item) => [
              item.trim().toLowerCase(),
              item.trim(),
            ])
          ).values(),
        ];
      });

      setCategory(finalCategory);
      setSearch("");
    }

    if (errors.length > 0) {
      setApiError(errors.join(" "));

      // Keep failed files selected so the user can retry.
      setPendingFiles(
        pendingFiles.filter((file) =>
          errors.some((message) =>
            message.startsWith(`${file.name}:`)
          )
        )
      );
    } else {
      setPendingFiles([]);
      setChosenCategory("");
      setCustomCategory("");
      setUploadError("");
    }
  }

  function cancelUpload() {
    setPendingFiles([]);
    setChosenCategory("");
    setCustomCategory("");
    setUploadError("");
  }

  function openDocument(doc) {
    setSelected(doc);
  }

  async function deleteDoc(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    try {
      setApiError("");

      await deleteDocumentApi(id);

      setDocs((previous) =>
        previous.filter(
          (item) => String(item.id) !== String(id)
        )
      );

      setReminders((previous) =>
        previous.filter(
          (item) => String(item.document_id) !== String(id)
        )
      );

      setSelected((previous) =>
        previous && String(previous.id) === String(id)
          ? null
          : previous
      );

      setEditingCategory(false);
    } catch (error) {
      setApiError(
        error.message || "Could not delete the document."
      );
    }
  }

  async function handleDeleteCategory(categoryToDelete) {
    if (isBuiltInCategory(categoryToDelete)) {
      setApiError("Built-in categories cannot be deleted.");
      return;
    }

    if (deletingCategory) return;

    const confirmed = window.confirm(
      `Delete the "${categoryToDelete}" category? Documents in this category will be moved to Other.`
    );

    if (!confirmed) return;

    setDeletingCategory(categoryToDelete);
    setApiError("");

    try {
      await deleteCategoryApi(categoryToDelete);

      const updatedDocuments = docs.map((doc) =>
        (doc.category || "").toLowerCase() ===
        categoryToDelete.toLowerCase()
          ? { ...doc, category: "Other" }
          : doc
      );

      setDocs(updatedDocuments);

      const allCategories = [
        ...defaultCategories,
        ...updatedDocuments.map((doc) => doc.category),
      ].filter(Boolean);

      setCategories([
        ...new Map(
          allCategories.map((item) => [
            item.trim().toLowerCase(),
            item.trim(),
          ])
        ).values(),
      ]);

      setCategory((previous) =>
        previous.toLowerCase() === categoryToDelete.toLowerCase()
          ? "All"
          : previous
      );

      setSelected((previous) =>
        previous &&
        (previous.category || "").toLowerCase() ===
          categoryToDelete.toLowerCase()
          ? { ...previous, category: "Other" }
          : previous
      );

      setEditCategoryChoice((previous) =>
        previous.toLowerCase() === categoryToDelete.toLowerCase()
          ? ""
          : previous
      );

      setEditCustomCategory((previous) =>
        previous.toLowerCase() === categoryToDelete.toLowerCase()
          ? ""
          : previous
      );

      setCategoryEditError("");
    } catch (error) {
      setApiError(
        error.message || "Could not delete the category."
      );
    } finally {
      setDeletingCategory("");
    }
  }

  async function saveEditedCategory() {
    const requestedCategory = (
      editCustomCategory.trim() || editCategoryChoice
    ).trim();

    if (!selected || !requestedCategory || savingCategory) {
      return;
    }

    const existingCategory = categories.find(
      (item) =>
        item.toLowerCase() === requestedCategory.toLowerCase()
    );

    const finalCategory = existingCategory || requestedCategory;

    setSavingCategory(true);
    setCategoryEditError("");
    setApiError("");

    try {
      const result = await updateDocumentCategory(
        selected.id,
        finalCategory
      );

      const savedDocument = result.document;
      const normalizedDocument = normalizeDocument(savedDocument);

      setDocs((previous) =>
        previous.map((doc) =>
          String(doc.id) === String(selected.id)
            ? normalizedDocument
            : doc
        )
      );

      setSelected(normalizedDocument);

      setCategories((previous) => [
        ...new Map(
          [...defaultCategories, ...previous, finalCategory]
            .filter(Boolean)
            .map((item) => [
              item.trim().toLowerCase(),
              item.trim(),
            ])
        ).values(),
      ]);

      setCategory(finalCategory);
      setEditingCategory(false);
      setEditCategoryChoice("");
      setEditCustomCategory("");
    } catch (error) {
      setCategoryEditError(
        error.message || "Could not save the document category."
      );
    } finally {
      setSavingCategory(false);
    }
  }

  async function addReminder(event) {
    event.preventDefault();

    setReminderError("");

    if (!title.trim() || !date || !reminderDocumentId) {
      setReminderError(
        "Choose a document, enter a title, and select a date."
      );
      return;
    }

    setSavingReminder(true);

    try {
      const result = await createReminder({
        title: title.trim(),
        date,
        document_id: reminderDocumentId,
      });

      setReminders((previous) => [
        ...previous,
        result.reminder,
      ]);

      setTitle("");
      setDate("");
      setReminderDocumentId("");
    } catch (error) {
      setReminderError(
        error.message || "Could not save the reminder."
      );
    } finally {
      setSavingReminder(false);
    }
  }

  async function deleteReminder(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this reminder?"
    );

    if (!confirmed) return;

    setReminderError("");

    try {
      await deleteReminderApi(id);

      setReminders((previous) =>
        previous.filter(
          (item) => String(item.id) !== String(id)
        )
      );
    } catch (error) {
      setReminderError(
        error.message || "Could not delete the reminder."
      );
    }
  }

  async function enableNotifications() {
    if ("Notification" in window) {
      setNotificationPermission(
        await Notification.requestPermission()
      );
    }
  }

  useEffect(() => {
    if (notificationPermission !== "granted") return;

    const check = () => {
      const now = new Date();

      const today =
        `${now.getFullYear()}-` +
        `${String(now.getMonth() + 1).padStart(2, "0")}-` +
        `${String(now.getDate()).padStart(2, "0")}`;

      reminders.forEach((item) => {
        if (
          item.date === today &&
          !item.completed &&
          !notified.current.has(item.id)
        ) {
          new Notification("DocuSphere Reminder", {
            body: item.title,
          });

          notified.current.add(item.id);
        }
      });
    };

    check();

    const timer = setInterval(check, 60000);

    return () => clearInterval(timer);
  }, [reminders, notificationPermission]);

  if (authLoading) {
    return (
      <main
        className={dark ? "app dark" : "app"}
        style={authPageStyle}
      >
        <section style={authCardStyle}>
          <h1 style={{ marginTop: 0 }}>◈ DocuSphere</h1>
          <p className="muted">
            Checking your secure session…
          </p>
        </section>
      </main>
    );
  }

  if (!user) {
    const isLoginOrSignup =
      authMode === "login" || authMode === "signup";

    return (
      <main
        className={dark ? "app dark" : "app"}
        style={authPageStyle}
      >
        <section style={authCardStyle}>
          <div style={{ fontSize: 34, marginBottom: 8 }}>
            ◈
          </div>

          <p
            className="muted"
            style={{ letterSpacing: 2, fontSize: 11 }}
          >
            YOUR PERSONAL ARCHIVE
          </p>

          <h1 style={{ margin: "8px 0" }}>
            DocuSphere
          </h1>

          <p className="muted" style={{ marginTop: 0 }}>
            {authMode === "login"
              ? "Welcome back. Sign in to access your documents."
              : authMode === "signup"
              ? "Create your private space for important documents."
              : authMode === "forgot"
              ? "We'll email you a secure link to reset your password."
              : "Choose a new password for your DocuSphere account."}
          </p>

          {isLoginOrSignup && (
            <div style={authTabsStyle}>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                  setAuthNotice("");
                }}
                style={
                  authMode === "login"
                    ? authActiveTabStyle
                    : authTabStyle
                }
              >
                Login
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setAuthError("");
                  setAuthNotice("");
                }}
                style={
                  authMode === "signup"
                    ? authActiveTabStyle
                    : authTabStyle
                }
              >
                Sign up
              </button>
            </div>
          )}

          {authMode === "forgot" && (
            <form
              onSubmit={handleForgotPassword}
              style={{ display: "grid", gap: 14 }}
            >
              <label style={authLabelStyle}>
                Email address

                <input
                  type="email"
                  value={authEmail}
                  onChange={(event) =>
                    setAuthEmail(event.target.value)
                  }
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  style={authInputStyle}
                />
              </label>

              {authError && (
                <p role="alert" style={authErrorStyle}>
                  {authError}
                </p>
              )}

              {authNotice && (
                <p role="status" className="muted">
                  {authNotice}
                </p>
              )}

              <button
                type="submit"
                disabled={forgotSubmitting}
                style={authSubmitStyle}
              >
                {forgotSubmitting
                  ? "Sending…"
                  : "Send reset link"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                  setAuthNotice("");
                }}
                style={authTabStyle}
              >
                Back to login
              </button>
            </form>
          )}

          {authMode === "reset" && (
            <form
              onSubmit={handleResetPassword}
              style={{ display: "grid", gap: 14 }}
            >
              <label style={authLabelStyle}>
                New password

                <input
                  type="password"
                  value={authNewPassword}
                  onChange={(event) =>
                    setAuthNewPassword(event.target.value)
                  }
                  placeholder="At least 8 characters"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  required
                  style={authInputStyle}
                />
              </label>

              <label style={authLabelStyle}>
                Confirm new password

                <input
                  type="password"
                  value={authConfirmPassword}
                  onChange={(event) =>
                    setAuthConfirmPassword(event.target.value)
                  }
                  placeholder="Enter the password again"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  required
                  style={authInputStyle}
                />
              </label>

              {authError && (
                <p role="alert" style={authErrorStyle}>
                  {authError}
                </p>
              )}

              {authNotice && (
                <p role="status" className="muted">
                  {authNotice}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                style={authSubmitStyle}
              >
                {authSubmitting
                  ? "Updating…"
                  : "Reset password"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                  setAuthNotice("");

                  window.history.replaceState(
                    {},
                    document.title,
                    window.location.pathname
                  );
                }}
                style={authTabStyle}
              >
                Back to login
              </button>
            </form>
          )}

          {isLoginOrSignup && (
            <form
              onSubmit={handleAuthSubmit}
              style={{ display: "grid", gap: 14 }}
            >
              {authMode === "signup" && (
                <label style={authLabelStyle}>
                  Full name

                  <input
                    type="text"
                    value={authName}
                    onChange={(event) =>
                      setAuthName(event.target.value)
                    }
                    placeholder="Your name"
                    autoComplete="name"
                    maxLength={80}
                    required
                    style={authInputStyle}
                  />
                </label>
              )}

              <label style={authLabelStyle}>
                Email address

                <input
                  type="email"
                  value={authEmail}
                  onChange={(event) =>
                    setAuthEmail(event.target.value)
                  }
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  style={authInputStyle}
                />
              </label>

              <label style={authLabelStyle}>
                Password

                <input
                  type="password"
                  value={authPassword}
                  onChange={(event) =>
                    setAuthPassword(event.target.value)
                  }
                  placeholder="At least 8 characters"
                  autoComplete={
                    authMode === "login"
                      ? "current-password"
                      : "new-password"
                  }
                  minLength={8}
                  maxLength={128}
                  required
                  style={authInputStyle}
                />
              </label>

              {authMode === "login" && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("forgot");
                    setAuthError("");
                    setAuthNotice("");
                  }}
                  style={{
                    justifySelf: "end",
                    border: 0,
                    background: "transparent",
                    color: "#425b9b",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  Forgot password?
                </button>
              )}

              {authError && (
                <p role="alert" style={authErrorStyle}>
                  {authError}
                </p>
              )}

              {authNotice && (
                <p role="status" className="muted">
                  {authNotice}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                style={authSubmitStyle}
              >
                {authSubmitting
                  ? "Please wait…"
                  : authMode === "login"
                  ? "Login to DocuSphere"
                  : "Create account"}
              </button>
            </form>
          )}

          <p
            className="muted"
            style={{
              fontSize: 12,
              marginBottom: 0,
              marginTop: 18,
            }}
          >
            Your documents and reminders are private to your account.
          </p>
        </section>
      </main>
    );
  }

    return (
    <main className={dark ? "app dark" : "app"}>
      <aside className="sidebar">
        <h2>◈ DocuSphere</h2>

        <p className="muted">YOUR PERSONAL ARCHIVE</p>

        <a href="#dashboard">▦ Dashboard</a>
        <a href="#documents">▤ Documents</a>
        <a href="#reminders">◷ Reminders</a>
        <a href="#account-settings">⚙ Account Settings</a>

        <div
          style={{
            marginTop: 24,
            padding: "12px",
            borderRadius: 10,
            background: "rgba(127,127,127,0.10)",
          }}
        >
          <p
            className="muted"
            style={{ fontSize: 11, margin: "0 0 4px" }}
          >
            SIGNED IN AS
          </p>

          <strong
            style={{
              display: "block",
              overflowWrap: "anywhere",
            }}
          >
            {user?.name || user?.email || "DocuSphere user"}
          </strong>

          {user?.email && (
            <span
              className="muted"
              style={{
                fontSize: 12,
                overflowWrap: "anywhere",
              }}
            >
              {user.email}
            </span>
          )}

          <button
            type="button"
            onClick={handleLogout}
            style={{ marginTop: 12, width: "100%" }}
          >
            Log out
          </button>
        </div>

        <button
          className="theme-btn"
          onClick={() => setDark((value) => !value)}
        >
          {dark ? "☀ Light mode" : "☾ Dark mode"}
        </button>
      </aside>

      <section className="content" id="dashboard">
        <header className="topbar">
          <div>
            <p className="muted">
              YOUR DIGITAL LIFE, ORGANIZED
            </p>
            <h1>Dashboard</h1>
          </div>

          <button onClick={() => fileRef.current?.click()}>
            ＋ Upload documents
          </button>

          <input
            ref={fileRef}
            hidden
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.doc,.docx"
            onChange={uploadFiles}
          />
        </header>


        {/* Google Calendar Integration */}
        <section
          id="google-calendar"
          className="panel"
          style={{ marginTop: 24, padding: 20 }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <h2>Google Calendar</h2>
              <p className="muted">
                Connect your calendar to view events and sync DocuSphere reminders.
              </p>
              <p>
                Status:{" "}
                <strong>
                  {googleCalendarConnected ? "Connected" : "Not connected"}
                </strong>
              </p>
            </div>

            {!googleCalendarConnected && (
              <button
                type="button"
                onClick={handleGoogleCalendarConnect}
                disabled={googleCalendarLoading}
              >
                {googleCalendarLoading
                  ? "Connecting..."
                  : "Connect Google Calendar"}
              </button>
            )}
          </div>

          {googleCalendarError && (
            <p role="alert" style={{ color: "crimson" }}>
              {googleCalendarError}
            </p>
          )}

          {googleCalendarLoading && (
            <p className="muted">Loading calendar...</p>
          )}

          {googleCalendarConnected && (
            <div style={{ marginTop: 16 }}>
              <h3>Upcoming Calendar Events</h3>

              {googleCalendarEvents.length === 0 ? (
                <p className="muted">No calendar events found.</p>
              ) : (
                <ul>
                  {googleCalendarEvents.map((event) => (
                    <li key={event.id} style={{ marginBottom: 12 }}>
                      <strong>{event.summary || "Untitled event"}</strong>
                      <br />
                      <span className="muted">
                        {event.start?.dateTime || event.start?.date || "Date unavailable"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>


        {uploadError && !pendingFiles.length && (
          <p className="empty" role="alert">
            {uploadError}
          </p>
        )}

        {apiError && (
          <p className="empty" role="alert">
            {apiError}
          </p>
        )}

        {loadingDocs && (
          <p className="muted">
            Loading documents from DocuSphere backend...
          </p>
        )}

        <section className="stats">
          <article>
            <span>Documents</span>
            <strong>{docs.length}</strong>
          </article>

          <article>
            <span>Categories</span>
            <strong>
              {new Set(docs.map((doc) => doc.category)).size}
            </strong>
          </article>

          <article>
            <span>Reminders</span>
            <strong>{reminders.length}</strong>
          </article>

          <article>
            <span>Upcoming</span>
            <strong>{upcomingCount}</strong>
          </article>
        </section>

        <section className="panel" id="recent-documents">
          <div className="section-heading">
            <div>
              <h2>Recent Documents</h2>
              <p className="muted">
                Quick access to your latest files
              </p>
            </div>
          </div>

          {recentDocs.length ? (
            <div className="doc-list">
              {recentDocs.map((doc) => (
                <article
                  className="doc-row"
                  key={`recent-${doc.id}`}
                >
                  <div className="file-icon">▤</div>

                  <button
                    type="button"
                    className="doc-name"
                    onClick={() => openDocument(doc)}
                  >
                    <strong>{doc.name}</strong>
                    <span>
                      {doc.category} · {doc.date}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openDocument(doc)}
                  >
                    Preview
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty">
              Your recently added documents will appear here.
            </p>
          )}
        </section>

        <section className="panel" id="documents">
          <div className="section-heading">
            <div>
              <h2>My Documents</h2>
              <p className="muted">
                Find and manage your files
              </p>
            </div>

            <input
              className="search"
              placeholder="Search documents..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <div className="filters">
            {["All", ...categories].map((item) => {
              const protectedCategory = isBuiltInCategory(item);

              return (
                <span
                  key={item}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <button
                    type="button"
                    className={
                      category.toLowerCase() === item.toLowerCase()
                        ? "active"
                        : ""
                    }
                    onClick={() => setCategory(item)}
                  >
                    {item}
                  </button>

                  {!protectedCategory && (
                    <button
                      type="button"
                      className="delete"
                      title={`Delete ${item} category`}
                      aria-label={`Delete ${item} category`}
                      disabled={Boolean(deletingCategory)}
                      onClick={() =>
                        handleDeleteCategory(item)
                      }
                    >
                      {deletingCategory === item ? "…" : "×"}
                    </button>
                  )}
                </span>
              );
            })}
          </div>

          {filteredDocs.length ? (
            <div className="doc-list">
              {filteredDocs.map((doc) => (
                <article className="doc-row" key={doc.id}>
                  <div className="file-icon">▤</div>

                  <button
                    type="button"
                    className="doc-name"
                    onClick={() => openDocument(doc)}
                  >
                    <strong>{doc.name}</strong>

                    <span>
                      {doc.category} · {doc.size} · {doc.date}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="delete"
                    onClick={() => deleteDoc(doc.id)}
                  >
                    Delete
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty">
              No documents found. Try another search or upload a file.
            </p>
          )}
        </section>

        <section className="panel" id="reminders">
          <div className="section-heading">
            <div>
              <h2>Reminders</h2>
              <p className="muted">
                Never miss an important date
              </p>
            </div>

            <button
              type="button"
              onClick={enableNotifications}
              disabled={
                notificationPermission === "granted" ||
                notificationPermission === "unsupported"
              }
            >
              {notificationPermission === "granted"
                ? "✓ Notifications Enabled"
                : "🔔 Enable Notifications"}
            </button>
          </div>

          <form className="reminder-form" onSubmit={addReminder}>
            <input
              placeholder="Reminder title"
              value={title}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              required
            />

            <input
              type="date"
              value={date}
              onChange={(event) =>
                setDate(event.target.value)
              }
              min={new Date().toISOString().slice(0, 10)}
              required
            />

            <select
              value={reminderDocumentId}
              onChange={(event) =>
                setReminderDocumentId(event.target.value)
              }
              required
              aria-label="Document for this reminder"
            >
              <option value="">Select a document</option>

              {docs.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={savingReminder || docs.length === 0}
            >
              {savingReminder ? "Saving..." : "＋ Add"}
            </button>
          </form>

          {reminderError && (
            <p className="empty" role="alert">
              {reminderError}
            </p>
          )}

          {docs.length === 0 && (
            <p className="muted">
              Upload a document first to create a document-specific
              reminder.
            </p>
          )}

          {reminders.length ? (
            reminders
              .slice()
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((reminder) => (
                <article
                  className="reminder-row"
                  key={reminder.id}
                >
                  <div>
                    <strong>{reminder.title}</strong>
                    <span>{reminder.date}</span>

                    <span className="muted">
                      Document:{" "}
                      {docs.find(
                        (doc) =>
                          String(doc.id) ===
                          String(reminder.document_id)
                      )?.name || "Document unavailable"}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="delete"
                    onClick={() =>
                      deleteReminder(reminder.id)
                    }
                  >
                    Delete
                  </button>
                </article>
              ))
          ) : (
            <p className="empty">
              No reminders yet. Add one above.
            </p>
          )}
        </section>

        <section className="panel" id="account-settings">
          <div className="section-heading">
            <div>
              <h2>Account Settings</h2>
              <p className="muted">
                Manage your DocuSphere account
              </p>
            </div>
          </div>

          <p>
            <strong>Name:</strong> {user?.name || "—"}
          </p>

          <p>
            <strong>Email:</strong> {user?.email || "—"}
          </p>

          <div
            style={{
              borderTop: "1px solid rgba(127,127,127,0.25)",
              paddingTop: 16,
              marginTop: 16,
            }}
          >
            <h3 style={{ marginTop: 0 }}>
              Delete account
            </h3>

            <p className="muted">
              Permanently delete your account, uploaded documents,
              reminders, categories, and connected Google Calendar
              credentials. This cannot be undone.
            </p>

            <button
              type="button"
              className="danger-btn"
              onClick={() => {
                setShowDeleteAccount(true);
                setDeleteAccountError("");
                setDeleteAccountPassword("");
              }}
            >
              Delete my account
            </button>
          </div>
        </section>

        <footer>
          DocuSphere · Your documents, one place.
        </footer>
      </section>

      {/* UPLOAD DOCUMENTS MODAL */}
      {pendingFiles.length > 0 && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={confirmUpload}>
            <button
              className="close"
              type="button"
              onClick={cancelUpload}
              aria-label="Close upload dialog"
            >
              ✕
            </button>

            <h2>Upload documents</h2>

            <p className="muted">
              {pendingFiles.length} file(s) selected
            </p>

            <div className="pending-files">
              {pendingFiles.map((file, index) => (
                <p key={`${file.name}-${index}`}>
                  📄 {file.name}
                </p>
              ))}
            </div>

            {uploadError && (
              <p className="empty" role="alert">
                {uploadError}
              </p>
            )}

            <label htmlFor="document-category">
              Choose an existing category
            </label>

            <select
              id="document-category"
              value={chosenCategory}
              onChange={(event) => {
                setChosenCategory(event.target.value);
                setCustomCategory("");
                setUploadError("");
              }}
            >
              <option value="">Select a category</option>

              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <p className="muted">
              Or create a new category
            </p>

            <input
              className="category-input"
              type="text"
              placeholder="e.g. Travel, Tax Documents"
              value={customCategory}
              onChange={(event) => {
                setCustomCategory(event.target.value);
                setChosenCategory("");
                setUploadError("");
              }}
              maxLength={40}
            />

            <div className="upload-actions">
              <button type="button" onClick={cancelUpload}>
                Cancel
              </button>

              <button
                className="danger-btn"
                type="submit"
                disabled={
                  !chosenCategory && !customCategory.trim()
                }
              >
                Upload documents
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE ACCOUNT MODAL */}
      {showDeleteAccount && (
        <div
          className="modal-backdrop"
          onClick={() =>
            !deletingAccount && setShowDeleteAccount(false)
          }
        >
          <form
            className="modal"
            onSubmit={handleDeleteAccount}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="close"
              type="button"
              disabled={deletingAccount}
              onClick={() => setShowDeleteAccount(false)}
              aria-label="Close account deletion dialog"
            >
              ✕
            </button>

            <h2>Delete your account?</h2>

            <p className="muted">
              This permanently removes your DocuSphere account,
              documents, reminders, categories, and Google Calendar
              connection. This action cannot be undone.
            </p>

            <label style={authLabelStyle}>
              Confirm with your current password

              <input
                type="password"
                value={deleteAccountPassword}
                onChange={(event) =>
                  setDeleteAccountPassword(event.target.value)
                }
                autoComplete="current-password"
                required
                style={authInputStyle}
              />
            </label>

            {deleteAccountError && (
              <p role="alert" style={authErrorStyle}>
                {deleteAccountError}
              </p>
            )}

            <div className="upload-actions">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteAccount(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="danger-btn"
                disabled={deletingAccount}
              >
                {deletingAccount
                  ? "Deleting…"
                  : "Permanently delete account"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DOCUMENT PREVIEW MODAL */}
      {selected && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setSelected(null);
            setEditingCategory(false);
          }}
        >
          <section
            className="modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="close"
              type="button"
              onClick={() => {
                setSelected(null);
                setEditingCategory(false);
              }}
              aria-label="Close document details"
            >
              ✕
            </button>

            <h2>{selected.name}</h2>

            {previewLoading && (
              <p className="muted">
                Loading secure preview…
              </p>
            )}

            {previewError && (
              <p className="empty" role="alert">
                {previewError}
              </p>
            )}

            {previewUrl &&
              (() => {
                const ext = selected.name
                  .split(".")
                  .pop()
                  .toLowerCase();

                if (["png", "jpg", "jpeg"].includes(ext)) {
                  return (
                    <img
                      src={previewUrl}
                      alt={selected.name}
                      style={{
                        maxWidth: "100%",
                        maxHeight: "420px",
                        objectFit: "contain",
                      }}
                    />
                  );
                }

                if (ext === "pdf") {
                  return (
                    <iframe
                      title={selected.name}
                      src={previewUrl}
                      style={{
                        width: "100%",
                        height: "420px",
                        border: 0,
                      }}
                    />
                  );
                }

                return (
                  <p className="muted">
                    Preview is unavailable for this file type.
                    Use Open / download file below.
                  </p>
                );
              })()}

            <div className="category-edit-section">
              <p>
                <strong>Category:</strong> {selected.category}
              </p>

              {categoryEditError && (
                <p className="empty" role="alert">
                  {categoryEditError}
                </p>
              )}

              {!editingCategory ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(true);
                    setEditCategoryChoice(selected.category);
                    setEditCustomCategory("");
                  }}
                >
                  Edit category
                </button>
              ) : (
                <div className="category-edit-form">
                  <label htmlFor="edit-category">
                    Choose a category
                  </label>

                  <select
                    id="edit-category"
                    value={editCategoryChoice}
                    onChange={(event) => {
                      setEditCategoryChoice(event.target.value);
                      setEditCustomCategory("");
                    }}
                  >
                    <option value="">Select category</option>

                    {categories.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>

                  <input
                    className="category-input"
                    placeholder="Or create a new category"
                    value={editCustomCategory}
                    maxLength={40}
                    onChange={(event) => {
                      setEditCustomCategory(event.target.value);
                      setEditCategoryChoice("");
                    }}
                  />

                  <div className="upload-actions">
                    <button
                      type="button"
                      disabled={savingCategory}
                      onClick={() => {
                        setEditingCategory(false);
                        setCategoryEditError("");
                      }}
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      className="danger-btn"
                      disabled={
                        savingCategory ||
                        (!editCategoryChoice &&
                          !editCustomCategory.trim())
                      }
                      onClick={saveEditedCategory}
                    >
                      {savingCategory
                        ? "Saving..."
                        : "Save category"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <p>
              <strong>File size:</strong> {selected.size}
            </p>

            <p>
              <strong>Date added:</strong> {selected.date}
            </p>

            <p className="muted">
              This document is managed by the DocuSphere backend.
            </p>

            <button
              type="button"
              onClick={async () => {
                try {
                  const result = await getDocumentUrl(selected.id);

                  const url =
                    result instanceof Blob
                      ? URL.createObjectURL(result)
                      : result?.url || result;

                  if (typeof url !== "string" || !url) {
                    throw new Error(
                      "Could not open this document."
                    );
                  }

                  const opened = window.open(
                    url,
                    "_blank",
                    "noopener,noreferrer"
                  );

                  if (!opened) {
                    const link = document.createElement("a");

                    link.href = url;
                    link.download = selected.name;
                    link.click();
                  }
                } catch (error) {
                  setApiError(
                    error.message ||
                    "Could not open this document."
                  );
                }
              }}
            >
              Open / download file
            </button>

            <button
              type="button"
              className="danger-btn"
              onClick={() => deleteDoc(selected.id)}
            >
              Delete document
            </button>
          </section>
        </div>
      )}
    </main>
  );
}









