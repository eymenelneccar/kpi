import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

// وسيط حماية لمسارات الإدارة
function requireAdmin(req, res, next) {
  if (req.session?.user?.isAdmin) return next();
  return res.status(401).json({ error: 'unauthorized' });
}

// POST /api/feedback
// داخل router.post('/feedback', ...)
router.post('/feedback', async (req, res) => {
  const { name, email, phone, rating, liked, suggestions, nps, projectName } = req.body || {};
  try {
    // تحقق من القيم الأساسية
    const ratingNum = Number(rating);
    if (!ratingNum || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ error: 'rating must be between 1 and 5' });
    }
    // تحقق من اسم المشروع (مطلوب)
    if (!projectName || !String(projectName).trim()) {
      return res.status(400).json({ error: 'projectName is required' });
    }
    let npsNum = null;
    if (nps !== undefined && nps !== null && nps !== '') {
      const tmp = Number(nps);
      if (Number.isNaN(tmp) || tmp < 0 || tmp > 10) {
        return res.status(400).json({ error: 'nps must be between 0 and 10' });
      }
      npsNum = tmp;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // إن وجد إيميل، نسوي upsert عميل
      let customerId = null;
      if (email && email.trim()) {
        const upsert = await client.query(
          `
          INSERT INTO customers (name, email, phone)
          VALUES ($1, $2, $3)
          ON CONFLICT (email)
          DO UPDATE SET name = COALESCE(EXCLUDED.name, customers.name),
                        phone = COALESCE(EXCLUDED.phone, customers.phone)
          RETURNING id
          `,
          [name || null, email.trim().toLowerCase(), phone || null]
        );
        customerId = upsert.rows[0]?.id || null;
      }

      // إدخال الرد + اسم المشروع
      let ins;
      try {
        ins = await client.query(
          `
          INSERT INTO feedback_responses (customer_id, rating, liked, suggestions, nps, project_name)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING id, created_at
          `,
          [customerId, ratingNum, liked || null, suggestions || null, npsNum, String(projectName).trim()]
        );
      } catch (e) {
        // إذا العمود project_name غير موجود (undefined_column: 42703)
        if (e && e.code === '42703' && /project_name/i.test(e.message || '')) {
          // 1) إنهاء الترانزاكشن الفاشلة
          await client.query('ROLLBACK');
          // 2) إضافة العمود خارج الترانزاكشن
          await pool.query(`ALTER TABLE feedback_responses ADD COLUMN IF NOT EXISTS project_name TEXT;`);
          // 3) بدء ترانزاكشن جديدة وإعادة العملية كاملة (بضمنها upsert للزبون)
          await client.query('BEGIN');

          // إعادة upsert للزبون لأن الترانزاكشن السابقة اتلفت
          customerId = null;
          if (email && email.trim()) {
            const upsert2 = await client.query(
              `
              INSERT INTO customers (name, email, phone)
              VALUES ($1, $2, $3)
              ON CONFLICT (email)
              DO UPDATE SET name = COALESCE(EXCLUDED.name, customers.name),
                            phone = COALESCE(EXCLUDED.phone, customers.phone)
              RETURNING id
              `,
              [name || null, email.trim().toLowerCase(), phone || null]
            );
            customerId = upsert2.rows[0]?.id || null;
          }

          // إعادة محاولة إدخال الرد بعد إضافة العمود
          ins = await client.query(
            `
            INSERT INTO feedback_responses (customer_id, rating, liked, suggestions, nps, project_name)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id, created_at
            `,
            [customerId, ratingNum, liked || null, suggestions || null, npsNum, String(projectName).trim()]
          );
        } else {
          throw e;
        }
      }

      await client.query('COMMIT');
      return res.status(201).json({
        message: 'Feedback saved',
        feedbackId: ins.rows[0].id,
        createdAt: ins.rows[0].created_at,
        customerId,
      });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      const isDev = process.env.NODE_ENV !== 'production';
      return res.status(500).json({ error: isDev ? `Failed to save feedback: ${e.message}` : 'Failed to save feedback' });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/referrals
router.post('/referrals', async (req, res) => {
  const { customerEmail, customerId, friendName, friendEmail, friendPhone, source } = req.body || {};
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      let custId = customerId || null;
      if (!custId && customerEmail && customerEmail.trim()) {
        const upsert = await client.query(
          `
          INSERT INTO customers (email)
          VALUES ($1)
          ON CONFLICT (email) DO UPDATE SET email = customers.email
          RETURNING id
          `,
          [customerEmail.trim().toLowerCase()]
        );
        custId = upsert.rows[0]?.id || null;
      }

      const ins = await client.query(
        `
        INSERT INTO referrals (customer_id, friend_name, friend_email, friend_phone, source)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, created_at
        `,
        [
          custId,
          friendName || null,
          friendEmail ? friendEmail.trim().toLowerCase() : null,
          friendPhone || null,
          source || 'form',
        ]
      );

      await client.query('COMMIT');
      return res.status(201).json({
        message: 'Referral saved',
        referralId: ins.rows[0].id,
        createdAt: ins.rows[0].created_at,
      });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      return res.status(500).json({ error: 'Failed to save referral' });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/feedback
router.get('/feedback', requireAdmin, async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Number(req.query.offset) || 0;
  try {
    const result = await pool.query(
      `
      SELECT fr.id, fr.rating, fr.liked, fr.suggestions, fr.nps, fr.created_at,
             c.name as customer_name, c.email as customer_email, c.phone as customer_phone
      FROM feedback_responses fr
      LEFT JOIN customers c ON c.id = fr.customer_id
      ORDER BY fr.created_at DESC
      LIMIT $1 OFFSET $2
      `,
      [limit, offset]
    );
    res.json({ items: result.rows, limit, offset });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// GET /api/referrals
router.get('/referrals', requireAdmin, async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Number(req.query.offset) || 0;
  try {
    const result = await pool.query(
      `
      SELECT r.id, r.friend_name, r.friend_email, r.friend_phone, r.source, r.created_at,
             c.name as customer_name, c.email as customer_email
      FROM referrals r
      LEFT JOIN customers c ON c.id = r.customer_id
      ORDER BY r.created_at DESC
      LIMIT $1 OFFSET $2
      `,
      [limit, offset]
    );
    res.json({ items: result.rows, limit, offset });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch referrals' });
  }
});

// GET /api/stats/summary (NPS + متوسط التقييم + العدد)
router.get('/stats/summary', requireAdmin, async (_req, res) => {
  try {
    const stats = await pool.query(`
      WITH base AS (
        SELECT rating, nps
        FROM feedback_responses
      ),
      nps_buckets AS (
        SELECT
          COUNT(*) FILTER (WHERE nps IS NOT NULL) AS total_nps,
          COUNT(*) FILTER (WHERE nps BETWEEN 9 AND 10) AS promoters,
          COUNT(*) FILTER (WHERE nps BETWEEN 7 AND 8) AS passives,
          COUNT(*) FILTER (WHERE nps BETWEEN 0 AND 6) AS detractors
        FROM base
      ),
      rating_stats AS (
        SELECT
          COUNT(*) AS total_feedback,
          AVG(rating)::numeric(10,2) AS avg_rating
        FROM base
      )
      SELECT
        rs.total_feedback,
        rs.avg_rating,
        nb.total_nps,
        nb.promoters,
        nb.passives,
        nb.detractors
      FROM rating_stats rs, nps_buckets nb;
    `);

    const row = stats.rows[0] || {};
    const { total_nps = 0, promoters = 0, detractors = 0 } = row;
    let npsScore = null;
    if (total_nps > 0) {
      const p = (promoters / total_nps) * 100;
      const d = (detractors / total_nps) * 100;
      npsScore = Math.round(p - d);
    }

    res.json({
      totalFeedback: Number(row.total_feedback || 0),
      avgRating: row.avg_rating !== null ? Number(row.avg_rating) : null,
      nps: {
        total: Number(total_nps),
        promoters: Number(promoters),
        passives: Number(row.passives || 0),
        detractors: Number(detractors),
        score: npsScore,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to compute summary' });
  }
});

// حذف تقييم معين
router.delete('/feedback/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'invalid id' });
    }
    const result = await pool.query(
      'DELETE FROM feedback_responses WHERE id = $1 RETURNING id',
      [id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'not found' });
    }
    return res.json({ message: 'Deleted', id });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to delete' });
  }
});

// حذف إحالة معينة
router.delete('/referrals/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'invalid id' });
    }
    const result = await pool.query('DELETE FROM referrals WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'not found' });
    }
    return res.json({ message: 'Deleted', id });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to delete' });
  }
});

export default router;