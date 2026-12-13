# WhatsAppWrap

**Your conversations. Your year. Your story.**

WhatsAppWrap is a privacy-first web application that turns exported WhatsApp `.txt` conversations into 30 collectible green Wrapped cards viewable in **Story**, **List**, or **Grid** mode.

> WhatsAppWrap is an independent browser-local tool and is not affiliated with or endorsed by WhatsApp.

---

## User Journey

1. **Landing**: Clean hero introducing WhatsAppWrap with sample card previews.
2. **Import WhatsApp Chat (`/import`)**: Drag and drop or browse a `.txt` export, validate locally, and inspect a compact summary of participants, messages, date range, and active days.
3. **Choose Conversation Type (`/choose-type`)**: Select **Personal Wrapped** (30 cards) or **Group Wrapped** (30 cards) — automatically recommended from participant count while remaining freely selectable.
4. **Generate Wrapped (`/analysis`)**: Deterministic JavaScript analytics run locally inside a Web Worker; optional Groq AI interpretation runs via `/api/groq` only when enabled with explicit user consent.
5. **Explore & Export (`/wrapped`)**: Switch seamlessly between **Story**, **List**, and **Grid** views, download any card as a **2160 × 2700 PNG**, or download all 30 cards as one **30-page PDF** (`WhatsAppWrap_Personal_Wrapped.pdf` or `WhatsAppWrap_Group_Wrapped.pdf`).

---

## Tech Stack

- **React 19** + **JavaScript (`.js` / `.jsx`)**
- **Vite** + **Tailwind CSS** (Space Grotesk + Inter)
- **React Router**, **Framer Motion**, **Zustand**, **Recharts**, **Lucide React**, **Zod**, **Dexie (IndexedDB)**
- **html-to-image** + **jsPDF**
- **Vercel Serverless Function** (`/api/groq` → `https://api.groq.com/openai/v1/chat/completions`)
- **Vitest** + **React Testing Library**

---

## Local Development

1. Install dependencies:

```bash
npm install
```

2. Configure `.env.local` (never commit `.env.local`):

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.3-70b-versatile
VITE_APP_NAME=WhatsAppWrap
VITE_APP_ENV=development
```

> Leave `GROQ_API_KEY` and `GROQ_MODEL` empty to run purely in offline deterministic mode.

3. Run locally:

```bash
npm run dev
npm run lint
npm run test
npm run build
```

---

## Environment Configuration

Root template [.env.example](.env.example):

```env
GROQ_API_KEY=
GROQ_MODEL=
VITE_APP_NAME=WhatsAppWrap
VITE_APP_ENV=production
```

- `GROQ_API_KEY` and `GROQ_MODEL` are **server-only** variables read by `api/groq.js`.
- Never prefix `GROQ_API_KEY` with `VITE_` and never commit `.env.local`.

---

## Vercel Deployment

[vercel.json](vercel.json) routes `/api/(.*)` to serverless functions and all frontend routes to `/index.html`.

1. Push repository to GitHub.
2. Import into **Vercel** with the **Vite** framework preset (`npm run build`, output directory `dist`).
3. Add Vercel Environment Variables:
   - `GROQ_API_KEY`
   - `GROQ_MODEL` (e.g. `llama-3.3-70b-versatile`)
   - `VITE_APP_NAME=WhatsAppWrap`
   - `VITE_APP_ENV=production`
4. Deploy and verify `GET /api/groq` and direct navigation across `/import`, `/choose-type`, and `/wrapped`.
