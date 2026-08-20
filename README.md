# CodeAlpha_URLShortener

Simple URL Shortener backend — CodeAlpha Internship, Task 1.

## Tech Stack
- Node.js (built-in `http` module — no framework dependency needed)
- Built-in `node:sqlite` (SQLite) for storage
- Vanilla HTML/JS frontend

## Features
- `POST /api/shorten` — accepts a long URL (optionally a custom short code) and returns a unique short code
- `GET /:code` — redirects to the original long URL and tracks click count
- `GET /api/urls` — lists all shortened URLs
- Simple web UI at `/` to shorten links and view recent history

## Run it
```bash
node server.js
```
Then open **http://localhost:3000** in your browser.
(Requires Node.js 22+ for built-in SQLite support.)

## API Examples
```bash
# Shorten a URL
curl -X POST http://localhost:3000/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com/very/long/link"}'

# List all URLs
curl http://localhost:3000/api/urls
```

## Project Structure
```
CodeAlpha_URLShortener/
├── server.js        # Backend server + API + redirect logic
├── public/
│   └── index.html   # Frontend UI
├── urls.db          # SQLite database (auto-created on first run)
└── README.md
```

---
Submitted as part of the **CodeAlpha Backend Development Internship**.
