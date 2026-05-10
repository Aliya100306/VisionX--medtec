# MediQueue Full Stack

Full-stack diagnostic test booking system project based on the uploaded MediQueue UI.

## Stack

- Frontend: React + Vite + plain CSS
- Backend: Node.js + Express + SQLite
- Features: Booking, Walk-in Token, Live Queue Dashboard, Delay Notification, QR Check-in, Dynamic Slot Update, AI Prediction, Crowd Heatmap, Voice Assistant, NLP Assistant

## Run backend

```bash
cd backend
npm install
npm run dev
```

## Run frontend

```bash
cd frontend
npm install
npm run dev
```

## Backend env

Create `.env` in backend:

```env
PORT=4000
CLIENT_URL=http://localhost:5173
```

## Notes

- SQLite DB auto-creates on first run.
- QR check-in uses generated booking code / token code.
- AI and NLP are rule-based demo implementations suitable for academic projects and can be extended later.
