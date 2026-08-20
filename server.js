// CodeAlpha - Task 1: Simple URL Shortener
// Pure Node.js (http) + built-in node:sqlite — no external dependencies needed.

const http = require('http');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'urls.db');

// ---------- Database setup ----------
const db = new DatabaseSync(DB_FILE);
db.exec(`
  CREATE TABLE IF NOT EXISTS urls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    short_code TEXT UNIQUE NOT NULL,
    original_url TEXT NOT NULL,
    clicks INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

const insertStmt = db.prepare('INSERT INTO urls (short_code, original_url) VALUES (?, ?)');
const findByCodeStmt = db.prepare('SELECT * FROM urls WHERE short_code = ?');
const findByUrlStmt = db.prepare('SELECT * FROM urls WHERE original_url = ?');
const allStmt = db.prepare('SELECT * FROM urls ORDER BY created_at DESC');
const bumpClicksStmt = db.prepare('UPDATE urls SET clicks = clicks + 1 WHERE short_code = ?');

function generateShortCode(len = 6) {
  return crypto.randomBytes(8).toString('base64url').slice(0, len);
}

function isValidUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// ---------- Helpers ----------
function sendJSON(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function serveFile(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

// ---------- Server ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const { pathname } = url;

  // CORS (handy for testing with a separate frontend)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // Serve simple frontend
  if (req.method === 'GET' && pathname === '/') {
    return serveFile(res, path.join(__dirname, 'public', 'index.html'), 'text/html');
  }

  // POST /api/shorten  { url: "https://..." }
  if (req.method === 'POST' && pathname === '/api/shorten') {
    try {
      const raw = await readBody(req);
      const { url: longUrl, customCode } = JSON.parse(raw || '{}');

      if (!longUrl || !isValidUrl(longUrl)) {
        return sendJSON(res, 400, { error: 'Please provide a valid http/https URL.' });
      }

      // If it's already shortened, return existing entry
      const existing = findByUrlStmt.get(longUrl);
      if (existing) {
        return sendJSON(res, 200, {
          shortCode: existing.short_code,
          shortUrl: `${url.origin}/${existing.short_code}`,
          originalUrl: existing.original_url,
        });
      }

      let code = customCode && /^[a-zA-Z0-9_-]{3,20}$/.test(customCode) ? customCode : generateShortCode();

      // Ensure uniqueness
      while (findByCodeStmt.get(code)) {
        code = generateShortCode();
      }

      insertStmt.run(code, longUrl);

      return sendJSON(res, 201, {
        shortCode: code,
        shortUrl: `${url.origin}/${code}`,
        originalUrl: longUrl,
      });
    } catch (err) {
      return sendJSON(res, 500, { error: 'Server error', details: err.message });
    }
  }

  // GET /api/urls -> list all shortened urls
  if (req.method === 'GET' && pathname === '/api/urls') {
    const rows = allStmt.all();
    return sendJSON(res, 200, rows);
  }

  // GET /:code -> redirect to original
  const codeMatch = pathname.match(/^\/([a-zA-Z0-9_-]{3,20})$/);
  if (req.method === 'GET' && codeMatch) {
    const code = codeMatch[1];
    const row = findByCodeStmt.get(code);
    if (!row) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Short URL not found.');
    }
    bumpClicksStmt.run(code);
    res.writeHead(302, { Location: row.original_url });
    return res.end();
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`🚀 URL Shortener running at http://localhost:${PORT}`);
});
