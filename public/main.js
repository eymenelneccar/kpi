// داخل الملف main.js أعلى التعريفات
const feedbackForm = document.getElementById('feedbackForm');
const referralBlock = document.getElementById('referralBlock');
const referralForm = document.getElementById('referralForm');
const msg = document.getElementById('msg');
const refMsg = document.getElementById('refMsg');
const submitBtn = document.getElementById('submitBtn');
const shareUrl = document.getElementById('shareUrl');
// أعلى الملف: التعريفات
const ratingStarsEl = document.getElementById('ratingStars');
const ratingInput = document.getElementById('ratingInput');
const ratingHint = document.getElementById('ratingHint');
const projectNameInput = document.getElementById('projectName');

const hints = {
  1: 'ضعيف',
  2: 'مقبول',
  3: 'جيد',
  4: 'جيد جداً',
  5: 'ممتاز'
};

// تعريفات NPS (0-10)
const npsStarsEl = document.getElementById('npsStars');
const npsInput = document.getElementById('npsInput');
const npsHintEl = document.getElementById('npsHint');
const npsHints = {
  0:'مستحيل أنصح', 1:'ضعيف جداً', 2:'ضعيف', 3:'ضعيف+', 4:'تحت الوسط',
  5:'متوسط', 6:'فوق المتوسط', 7:'جيّد', 8:'جيّد جداً', 9:'ممتاز',
  10:'أنصح بقوة'
};

function paintStars(value, hoverOnly = false) {
  if (!ratingStarsEl) return;
  const stars = ratingStarsEl.querySelectorAll('.star');
  stars.forEach((s, idx) => {
    const on = idx < value;
    s.classList.toggle('hover', hoverOnly && on);
    if (!hoverOnly) s.classList.toggle('active', on);
  });
  if (ratingHint) ratingHint.textContent = value ? hints[value] : '';
}

if (ratingStarsEl) {
  const stars = ratingStarsEl.querySelectorAll('.star');
  stars.forEach((star) => {
    star.addEventListener('mouseenter', () => {
      const val = Number(star.dataset.value);
      paintStars(val, true);
    });
    star.addEventListener('mouseleave', () => {
      paintStars(Number(ratingInput.value || 0), false);
    });
    star.addEventListener('click', () => {
      const val = Number(star.dataset.value);
      ratingInput.value = String(val);
      paintStars(val, false);
      // بوب خفيفة عند الاختيار
      star.classList.remove('pop'); void star.offsetWidth; star.classList.add('pop');
    });
  });
  // تهيئة
  paintStars(0, false);
}

// تهيئة ومعالجة نجوم NPS (0-10)
function paintNps(value, hoverOnly = false) {
  if (!npsStarsEl) return;
  const stars = npsStarsEl.querySelectorAll('.star');
  stars.forEach((s) => {
    const starVal = Number(s.dataset.value);
    const on = starVal <= value; // من 0 إلى القيمة
    s.classList.toggle('hover', hoverOnly && on);
    if (!hoverOnly) s.classList.toggle('active', on);
  });
  if (npsHintEl) npsHintEl.textContent = (value !== null && value !== undefined)
    ? (npsHints[value] ?? String(value))
    : '';
}

if (npsStarsEl) {
  const stars = npsStarsEl.querySelectorAll('.star');
  stars.forEach((star) => {
    star.addEventListener('mouseenter', () => {
      const val = Number(star.dataset.value);
      paintNps(val, true);
    });
    star.addEventListener('mouseleave', () => {
      const current = (npsInput && npsInput.value !== '') ? Number(npsInput.value) : null;
      paintNps(current, false);
    });
    star.addEventListener('click', () => {
      const val = Number(star.dataset.value);
      if (npsInput) npsInput.value = String(val);
      paintNps(val, false);
      // بوب خفيفة عند الاختيار
      star.classList.remove('pop'); void star.offsetWidth; star.classList.add('pop');
    });
  });
  // تهيئة
  paintNps(null, false);
}

let lastCustomerEmail = null;

function shake(el){
  if (!el) return;
  el.classList.remove('shake');
  // إعادة التشغيل للأنيميشن
  void el.offsetWidth;
  el.classList.add('shake');
}

feedbackForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  msg.innerHTML = '';
  refMsg.innerHTML = '';
  submitBtn.disabled = true;

  // تحقق من وجود تقييم نجمي
  if (!ratingInput.value) {
    msg.innerHTML = `<div class="error">رجاءً اختر التقييم بالنجوم.</div>`;
    shake(ratingStarsEl);
    submitBtn.disabled = false;
    return;
  }
  // تحقق من اسم المشروع (إجباري)
  if (!projectNameInput || !projectNameInput.value.trim()) {
    msg.innerHTML = `<div class="error">رجاءً اكتب اسم مشروعك.</div>`;
    projectNameInput?.focus();
    submitBtn.disabled = false;
    return;
  }

  const formData = new FormData(feedbackForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'حدث خطأ أثناء الإرسال');
    }
    msg.innerHTML = `<div class="success">شكراً لمشاركتك! تم حفظ تقييمك.</div>`;

    // عرض وإبراز قسم الإحالة
    const referralCard = document.getElementById('referralCard');
    if (referralCard) {
      referralCard.style.display = 'block';
      referralCard.classList.add('highlight-blink');
      setTimeout(()=> referralCard.classList.remove('highlight-blink'), 1200);
    }
    referralBlock.style.display = 'block';
    referralBlock.scrollIntoView({ behavior:'smooth', block:'start' });

    // حفظ إيميل الزبون لو موجود لاستخدامه بالترشيح
    lastCustomerEmail = payload.email || null;
    // استخدام رابط الإنستغرام كثابت للمشاركة
    const url = INSTAGRAM_REEL_LINK;
    if (shareUrl) {
      shareUrl.textContent = url;
      shareUrl.setAttribute('href', url);
    }
  } catch (err) {
    msg.innerHTML = `<div class="error">${err.message}</div>`;
  } finally {
    submitBtn.disabled = false;
  }
});

referralForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  refMsg.innerHTML = '';

  const formData = new FormData(referralForm);
  const payload = Object.fromEntries(formData.entries());
  if (lastCustomerEmail) {
    payload.customerEmail = lastCustomerEmail;
  }

  try {
    const res = await fetch('/api/referrals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'خطأ أثناء إرسال الترشيح');

    refMsg.innerHTML = `<div class="success">تم استلام الترشيح. شكراً!</div>`;
    referralForm.reset();
  } catch (err) {
    refMsg.innerHTML = `<div class="error">${err.message}</div>`;
  }
});
// إضافة مستمع لزر "انسخ الرابط" مع فallback
// تعريفات عناصر الأزرار لضمان الأمان حتى لو تم حذفها من الـ DOM
const copyShareBtn = document.getElementById('copyShareBtn');
const shareBtn = document.getElementById('shareBtn');
const whatsAppBtn = document.getElementById('whatsAppBtn');
const instagramBtn = document.getElementById('instagramBtn');
if (copyShareBtn) {
  const getShareLink = () => shareUrl?.getAttribute('href') || shareUrl?.textContent || INSTAGRAM_REEL_LINK;
  copyShareBtn.addEventListener('click', async () => {
    const link = getShareLink();
    let ok = false;
    try {
      await navigator.clipboard.writeText(link);
      ok = true;
    } catch (_) {
      try {
        const ta = document.createElement('textarea');
        ta.value = link;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (_) { ok = false; }
    }
    const original = copyShareBtn.textContent;
    copyShareBtn.textContent = ok ? 'تم النسخ!' : 'تعذّر النسخ';
    copyShareBtn.disabled = true;
    setTimeout(() => {
      copyShareBtn.textContent = original;
      copyShareBtn.disabled = false;
    }, 1200);
  });
}

// مشاركة عبر واجهة النظام (تظهر إنستغرام وواتساب على الأجهزة الداعمة)
if (shareBtn) {
  shareBtn.addEventListener('click', async () => {
    const link = shareUrl?.getAttribute('href') || INSTAGRAM_REEL_LINK;
    const shareData = {
      title: 'شارك هذا الريل',
      text: 'شوف هذا الريل 👇',
      url: link
    };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch (_) {}
    } else {
      // فالباك: افتح واتساب بنص جاهز
      const wa = `https://wa.me/?text=${encodeURIComponent(`${shareData.text} ${link}`)}`;
      window.open(wa, '_blank', 'noopener');
    }
  });
}

// مشاركة مباشرة على واتساب
if (whatsAppBtn) {
  whatsAppBtn.addEventListener('click', () => {
    const link = shareUrl?.getAttribute('href') || INSTAGRAM_REEL_LINK;
    const wa = `https://wa.me/?text=${encodeURIComponent(`شوف هذا الريل 👇 ${link}`)}`;
    window.open(wa, '_blank', 'noopener');
  });
}

// زر إنستغرام: يفتح الرابط (المشاركة التلقائية عبر الويب غير مدعومة، فالأفضل Web Share أعلاه)
if (instagramBtn) {
  instagramBtn.addEventListener('click', () => {
    const link = shareUrl?.getAttribute('href') || INSTAGRAM_REEL_LINK;
    window.open(link, '_blank', 'noopener');
  });
}
// سرّ: 5 نقرات على الهيدر/النافبار تفتح لوحة الإدارة
(() => {
  const nav = document.querySelector('.app-header'); // عنصر الهيدر كنافبار
  if (!nav) return;

  let clicks = 0;
  let timer = null;
  const windowMs = 2500; // المدة اللي لازم تصير بيها الـ 5 نقرات

  nav.addEventListener('click', () => {
    clicks++;
    if (!timer) {
      timer = setTimeout(() => {
        clicks = 0;
        timer = null;
      }, windowMs);
    }
    if (clicks >= 5) {
      clearTimeout(timer);
      timer = null;
      clicks = 0;
      // افتح لوحة الإدارة (لو غير مسجّل، بيتحوّل تلقائياً لصفحة تسجيل الدخول)
      window.location.href = '/admin';
    }
  });
})();
const INSTAGRAM_REEL_LINK = 'https://www.instagram.com/reel/DLp7K2dIWkA/?igsh=YWRrYnp3cmE1NG9v';