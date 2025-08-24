import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import feedbackRoutes from './routes/feedback.js';
import session from 'express-session';

// ... أعلى الملف: حمّل متغيرات البيئة قبل استخدام process.env
import dotenv from 'dotenv';
dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev_secret_change_me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
  }
}));

// مسار الملفات الثابتة (الواجهة)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, '..', 'public')));

// تقديم مجلد media على /media
app.use('/media', express.static(path.join(__dirname, '..', 'media')));

// تقديم مجلد font على /font
app.use('/font', express.static(path.join(__dirname, '..', 'font')));

// مسارات الدخول/الخروج
app.get('/login', (req, res) => {
  // إذا كان مسجل دخول، ودِّه للإدارة
  if (req.session?.user?.isAdmin) {
    return res.redirect('/admin');
  }
  res.sendFile(path.join(__dirname, '..', 'public', 'login.html'));
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const u = process.env.ADMIN_USERNAME;
    const plain = process.env.ADMIN_PASSWORD;
    const hash = process.env.ADMIN_PASSWORD_HASH;

    if (!username || !password || !u) {
      return res.status(400).json({ error: 'missing credentials' });
    }

    let ok = false;
    if (hash) {
      const { compareSync } = await import('bcryptjs');
      ok = username === u && compareSync(password, hash);
    } else {
      ok = username === u && plain && password === plain;
    }

    if (!ok) {
      return res.status(401).json({ error: 'invalid username or password' });
    }

    req.session.user = { username: u, isAdmin: true };
    return res.json({ message: 'ok' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'login failed' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'logged_out' });
  });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ isAdmin: !!req.session?.user?.isAdmin });
});

// مسارات API
app.use('/api', feedbackRoutes);

// صفحة رئيسية + لوحة إدارية
app.get('/admin', (req, res) => {
  if (!req.session?.user?.isAdmin) {
    return res.redirect('/login');
  }
  res.sendFile(path.join(__dirname, '..', 'public', 'admin.html'));
});

export default app;