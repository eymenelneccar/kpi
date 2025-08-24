import dotenv from 'dotenv';
dotenv.config();
import app from './app.js';
import { pool } from './db.js';

const PORT = process.env.PORT || 3000;

app.listen(PORT, async () => {
  try {
    // تحقق سريع من الاتصال
    await pool.query('SELECT 1');
    console.log(`Server running on http://localhost:${PORT}`);
  } catch (err) {
    console.error('DB connection failed:', err.message);
  }
});