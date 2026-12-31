# Maryam AI

A complete, ChatGPT-style AI chatbot with a 3D glassmorphic interface powered by Express, Three.js, and **Google Gemini** (or optional **Groq**).

## Features
- **Google Sign-In / Sign-Up** (via official Google Identity Services) + **Email & Password** accounts
- **Private Per-User Chat History**: each friend/family member gets their own synced chats stored on the server (`data/chats/`)
- **Live SSE Streaming** with stop/abort support and retryable errors
- **Rich Markdown Rendering** (headings, bold/italic, lists, task lists, blockquotes, tables, safe links, and fenced code blocks with one-click **Copy**)
- **Thinking Process** collapsible view for Gemini 3.x models
- **Multimodal Attachments**: attach images, PDFs, and code/text files via paperclip, drag-and-drop, or paste
- **Voice Input & Read Aloud** (Web Speech API)
- **Full Chat Management**: date-grouped history, search, pin/unpin, inline rename, delete, clear all, and export to Markdown (`.md`), JSON (`.json`), or clipboard
- **Message Actions**: copy, edit & resend user prompts, regenerate replies, delete individual messages
- **Settings Modal**: switch provider/model, Gemini thinking level (`low`/`medium`/`high`), temperature, custom system prompt, 4 accent themes (`Cosmic`, `Ocean`, `Rose`, `Emerald`), and 3D motion/tilt toggles
- **Keyboard Shortcuts**: `Enter` to send, `Shift+Enter` for newline, `Ctrl+K` for new chat, `Esc` to close modals/cancel

## Setup
1. Install Node.js LTS from [nodejs.org](https://nodejs.org)
2. Copy `.env.example` to `.env` and add your API key:
   - **Gemini (default):** get a key from [Google AI Studio](https://aistudio.google.com/apikey) and set `PROVIDER=gemini` and `GEMINI_API_KEY=...`
   - **Groq (optional):** get a key from [Groq Console](https://console.groq.com/keys) and set `PROVIDER=groq` and `GROQ_API_KEY=...`
3. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
4. Start the server:
   ```bash
   npm start
   ```
   (or `npm run dev` for auto-reload with nodemon)
5. Open **http://localhost:3000** in your browser.

## Enabling Google Sign-In / Sign-Up (Free, ~2 minutes)
Email & Password sign-up works immediately. To turn on **Continue with Google**:
1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) and create/select a project.
2. Configure the **OAuth consent screen** (External → add app name "Maryam AI" → your email).
3. Click **Create Credentials → OAuth client ID → Web application**.
   - Under **Authorized JavaScript origins**, add:
     - `http://localhost:3000` (for local testing)
     - Your deployed HTTPS URL (e.g. `https://maryam-ai.onrender.com`) when sharing with friends & family
4. Copy the generated **Client ID** (ends with `.apps.googleusercontent.com`) into `.env`:
   ```env
   GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
   ```
5. Restart `npm start` — the official Google Sign-In / Sign-Up button appears automatically!

## Notes
- Your API keys stay strictly on the server inside `.env` — never exposed to the browser.
- User accounts (`data/users.json`) and private chat histories (`data/chats/`) stay on the server and are ignored by Git.
