
# 📂 DocuSphere
### Your Personal AI-Powered Document Management System

**DocuSphere** is an AI-powered document management platform designed to make storing, organizing, searching, and managing important documents easier and smarter.

People often store important documents across different folders and devices, making it difficult to find specific information or remember important dates such as warranty expirations, renewal deadlines, and document validity periods.

DocuSphere addresses this problem by combining centralized document storage, AI-powered information extraction, document search, and smart reminders into a single platform.

Instead of manually reading through documents to find important details, users can use AI to extract relevant information and keep track of important dates.

---

## 🎯 Problem Statement

Managing personal documents manually can become difficult over time.

Some common problems include:

- Important documents are scattered across multiple folders.
- Finding specific information inside lengthy documents takes time.
- Users may forget warranty expiration dates and renewal deadlines.
- Manually tracking important dates requires additional effort.
- Important information can be overlooked when documents are not organized properly.

## 💡 Our Solution

DocuSphere provides a centralized platform where users can upload and manage their documents.

It integrates Google Gemini AI to analyze uploaded documents and extract useful information, helping users understand and organize their documents more efficiently.

The platform also includes a reminder system that helps users keep track of important dates associated with their documents.

The goal is to transform traditional document storage into a smarter document management experience.

---

## ✨ Key Features

### 1. 📄 Document Upload and Storage

Users can upload their important documents and maintain them in one centralized location.

- Upload and store documents.
- Access previously uploaded documents.
- Keep important files organized.
- Reduce the need to search through multiple folders manually.

### 2. 🤖 AI-Powered Information Extraction

DocuSphere integrates Google Gemini AI to extract meaningful information from uploaded documents.

For example, consider a laptop purchase invoice.

The AI can help identify information such as:

- Product name
- Purchase date
- Purchase amount
- Warranty duration
- Warranty expiration date

This reduces the effort required to manually read and understand documents.

### 3. ⏰ Smart Reminder System

Important dates can easily be forgotten.

DocuSphere helps users track important dates associated with their documents.

Examples include:

- Product warranty expiration.
- Subscription renewal dates.
- Document renewal deadlines.
- Other important document-related dates.

Users can use reminders to stay informed about upcoming deadlines and avoid missing important dates.

### 4. 🔍 Document Search

Finding a particular document among many uploaded files can be time-consuming.

DocuSphere provides document search functionality to help users locate their stored documents more easily.

### 5. 📊 Centralized Dashboard

The dashboard provides a centralized view of document-related information.

It helps users access their documents and manage important information without navigating through multiple locations.

---

## 🔄 How DocuSphere Works

The application follows a simple document management workflow:

1. **Upload:** The user uploads a document through the frontend.
2. **Processing:** The backend receives and processes the uploaded document.
3. **AI Analysis:** Google Gemini AI analyzes the document and extracts relevant information.
4. **Storage:** Document information and associated metadata are stored in the database.
5. **Management:** Users can access, search, and manage their stored documents.
6. **Reminders:** Important dates are used to help users keep track of upcoming deadlines.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Building the frontend interface |
| Vite | Frontend development and build tooling |
| Python | Backend programming |
| FastAPI | Building REST APIs |
| SQLite | Storing document metadata and application data |
| Google Gemini API | AI-powered document analysis and information extraction |
| CSS | Frontend styling |

### Why These Technologies?

- **React.js:** Provides a component-based approach to building an interactive user interface.
- **Vite:** Offers a fast development environment for the frontend.
- **FastAPI:** Provides a lightweight and efficient framework for building backend APIs.
- **SQLite:** Provides persistent relational data storage without requiring a separate database server.
- **Google Gemini:** Enables AI-based document understanding and information extraction.

---

## 🏗️ System Architecture

DocuSphere follows a frontend-backend architecture.

```text
              USER
                |
                v
       +------------------+
       |   React + Vite   |
       |     Frontend     |
       +------------------+
                |
                | HTTP Requests
                v
       +------------------+
       |     FastAPI      |
       |      Backend     |
       +------------------+
                |
          +-----+------+
          |            |
          v            v
   +-------------+  +----------------+
   | Google      |  |    SQLite      |
   | Gemini API  |  |    Database    |
   +-------------+  +----------------+
          |
          v
   Extracted Information
          |
          v
   Document Management
   and Reminder System
```

---

## 📁 Project Structure

```text
DocuSphere/
│
├── backend/
│   ├── app/
│   │   └── ...
│   ├── storage/
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── index.html
│
├── .gitignore
└── README.md
```

---

## 🚀 Installation and Setup

Follow these steps to run DocuSphere locally.

### Prerequisites

Make sure you have installed:

- Python
- Node.js and npm
- Git
- A Google Gemini API key

### Step 1: Clone the Repository

```bash
git clone https://github.com/notsneha22/DocuSphere.git
```

Navigate into the project directory:

```bash
cd DocuSphere
```

### Step 2: Configure the Backend

Navigate to the backend directory:

```bash
cd backend
```

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate the environment on Windows:

```powershell
.venv\Scripts\activate
```

Install the required dependencies:

```bash
pip install -r requirements.txt
```

### Step 3: Configure Environment Variables

Create a `.env` file inside the backend directory.

Add your Gemini API key using the environment variable name expected by your application.

**Example:**

```env
GEMINI_API_KEY=your_api_key_here
```

Never upload your actual API key or `.env` file to GitHub.

### Step 4: Start the Backend Server

From the backend directory, run:

```bash
uvicorn app.main:app --reload
```

The backend should be available at:

```text
http://127.0.0.1:8000
```

### Step 5: Configure the Frontend

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in your terminal to access DocuSphere.

---

## 🔐 Security and Data Management

DocuSphere uses environment variables to manage sensitive API credentials.

Important security practices:

- API keys should never be committed to GitHub.
- Environment configuration files should remain local.
- The database should not be committed if it contains personal information.
- Uploaded documents should be protected from unauthorized access.
- The `.gitignore` file excludes sensitive and unnecessary local files.

---

## 🔮 Future Improvements

Potential enhancements for DocuSphere include:

- Semantic search across uploaded documents.
- Retrieval-Augmented Generation (RAG) for document-based question answering.
- Automated document categorization.
- Advanced reminder notifications.
- Support for additional document formats.
- Document expiry prediction and tracking.
- Improved privacy and access controls.

---

## 🎯 Project Objective

The objective of DocuSphere is to simplify personal document management through the integration of artificial intelligence and backend technologies.

By combining document storage, AI-powered information extraction, search, and reminders, DocuSphere aims to provide a more organized and intelligent way of managing important personal documents.

---

## 👩‍💻 Developer

**GitHub:** [@notsneha22](https://github.com/notsneha22)

---

### DocuSphere
**Store Smarter. Stay Organized. Never Miss What Matters.**
