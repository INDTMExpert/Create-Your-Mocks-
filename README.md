# Create Your Mock

**Create Your Mock** is an intelligent, AI-powered study companion that transforms unstructured study materials—like PDFs, images of past exam papers, and personal notes—into interactive, structured Multiple Choice Question (MCQ) quizzes. 

By leveraging the **Gemini API** for advanced document processing and **Firebase** for cloud persistence, this application bridges the gap between passive reading and active recall.

---

## 🎯 Why This Project Exists

Students and professionals often have gigabytes of PDFs, lecture notes, and scanned past papers. Extracting questions from these materials manually is tedious. **Create Your Mock** automates this process.

Instead of just "extracting text", it intelligently identifies questions, extracts options, determines correct answers, and can even generate entirely new quizzes based on your study notes.

### Core Concepts

| Concept | How It Works | Benefit |
| :--- | :--- | :--- |
| **Paper Scanner** | Upload PDFs or images of existing exams. The AI parses the layout, extracting the exact questions, options, and answer keys. | Digitize old physical exams or unstructured PDFs instantly. |
| **Notes to MCQ** | Upload your study notes. The AI understands the core concepts and synthesizes a brand-new MCQ quiz to test your comprehension. | Generate infinite practice material from a single textbook chapter. |
| **Active Review** | Answer questions in an interactive UI. Get immediate feedback with clear explanations for why an option is correct or incorrect. | Reinforce learning through immediate correction. |

---

## 🚀 Key Features

* **Dual-Mode AI Engine:** Switch seamlessly between "Paper Scanner" (extracting existing questions) and "Notes to MCQ" (generating new questions).
* **Multi-Format Support:** Upload images (`.png`, `.jpg`) or `.pdf` documents directly.
* **Detailed Analytics Dashboard:** Track your accuracy, review correct/incorrect ratios, and assess your confidence across different subjects.
* **Personal Library:** Save your generated tests to your cloud account (via Firebase) and organize them into folders.
* **JSON Export:** Download your parsed or generated questions as structured JSON data for use in other applications (like Anki or Quizlet).

---

## 🏗️ Architecture & Tech Stack

This project is built using a modern, scalable web stack:

* **Frontend:** React 19, TypeScript, Vite
* **Styling:** Tailwind CSS (v4), Lucide React Icons
* **Animations:** Motion (Framer Motion)
* **Backend / AI:** `@google/genai` (Gemini API)
* **Database & Auth:** Firebase Authentication (Google Sign-In) & Firestore

### Flow Diagram: How a Document Becomes a Quiz

```mermaid
graph LR
    A[Upload PDF/Image] --> B{Choose Mode}
    B -->|Paper Scanner| C[Gemini AI: Layout & Text Analysis]
    B -->|Notes to MCQ| D[Gemini AI: Concept Synthesis]
    C --> E[Structured JSON Output]
    D --> E
    E --> F[Interactive Quiz UI]
    F --> G[Analytics & Cloud Save]
```

> **Note:** The document processing happens entirely in the cloud using the Gemini API. Your files are processed securely and structured into a highly predictable schema.

---

## 💻 Getting Started (Local Development)

Follow these steps to run the project locally on your machine.

### 1. Prerequisites

* **Node.js** (v18 or higher recommended)
* **npm** or **yarn**
* A **Google Gemini API Key** (Get one from [Google AI Studio](https://aistudio.google.com/))
* A **Firebase Project** (with Authentication and Firestore enabled)

### 2. Installation

Clone the repository and install the dependencies:

```bash
git clone https://github.com/your-username/create-your-mock.git
cd create-your-mock
npm install
```

### 3. Environment Variables

Create a `.env` file in the root directory. You will need to provide your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

To configure Firebase, ensure your `firebase-applet-config.json` contains your Firebase project credentials.

### 4. Run the Development Server

Start the Vite development server:

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

---



*Built with precision to make studying smarter, not harder.*
