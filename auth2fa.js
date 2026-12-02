// ============================================================================
// Single-Admin Two-Factor Authentication (SHA-256 + Salt & Google Authenticator)
// Locked to ONE permanent admin credential — no public setup or reset allowed.
// ============================================================================

(function () {
  const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const STORAGE_LOCK_KEY = 'nadtasit-cms-lock-v2';
  const SESSION_AUTH_KEY = 'nadtasit-cms-session-v2';
  const MAX_ATTEMPTS = 5;
  const LOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutes

  // Locked Single Admin Credential (Password stored ONLY as salted SHA-256 hash)
  const LOCKED_ADMIN = Object.freeze({
    salt: 'E6YNEQJPPBSA',
    passwordHash: 'cd03b9d0212decd0895a06ce4d24c785052731637edc88be277a2e2d355bd6e1',
    totpSecret: 'EFIJDTKO3FVXSTEOC75F'
  });

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function base32ToBytes(base32) {
    const clean = base32.toUpperCase().replace(/[^A-Z2-7]/g, '');
    let bits = '';
    for (let i = 0; i < clean.length; i++) {
      const val = BASE32_ALPHABET.indexOf(clean[i]);
      if (val >= 0) bits += val.toString(2).padStart(5, '0');
    }
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
      bytes.push(parseInt(bits.slice(i, i + 8), 2));
    }
    return new Uint8Array(bytes);
  }

  async function generateTOTP(secretBase32, windowOffset = 0) {
    const keyBytes = base32ToBytes(secretBase32);
    const counter = Math.floor(Date.now() / 1000 / 30) + windowOffset;
    const counterBuf = new ArrayBuffer(8);
    const view = new DataView(counterBuf);
    view.setUint32(4, counter >>> 0, false);
    view.setUint32(0, Math.floor(counter / 0x100000000), false);

    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyBytes,
      { name: 'HMAC', hash: 'SHA-1' },
      false,
      ['sign']
    );
    const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, counterBuf));
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binary =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    return (binary % 1000000).toString().padStart(6, '0');
  }

  async function verifyTOTP(secretBase32, inputCode) {
    const code = (inputCode || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(code)) return false;
    for (const offset of [-1, 0, 1]) {
      const expected = await generateTOTP(secretBase32, offset);
      if (expected === code) return true;
    }
    return false;
  }

  function getLockState() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_LOCK_KEY) || '{"fails":0,"until":0}');
    } catch (_) {
      return { fails: 0, until: 0 };
    }
  }

  function recordFailedAttempt() {
    const st = getLockState();
    st.fails = (st.fails || 0) + 1;
    if (st.fails >= MAX_ATTEMPTS) {
      st.until = Date.now() + LOCK_DURATION_MS;
      st.fails = 0;
    }
    localStorage.setItem(STORAGE_LOCK_KEY, JSON.stringify(st));
    return st;
  }

  function resetLockState() {
    localStorage.removeItem(STORAGE_LOCK_KEY);
  }

  function isSessionValid() {
    try {
      return Number(sessionStorage.getItem(SESSION_AUTH_KEY) || '0') > Date.now();
    } catch (_) {
      return false;
    }
  }

  function grantSession() {
    sessionStorage.setItem(SESSION_AUTH_KEY, String(Date.now() + 30 * 60 * 1000));
  }

  function closeAuthModal() {
    const m = document.getElementById('auth-modal');
    m.classList.add('hidden');
    m.classList.remove('flex');
    m.style.display = 'none';
    document.body.style.overflow = '';
  }

  function showAuthModal(title, html) {
    document.getElementById('auth-modal-title').textContent = title;
    document.getElementById('auth-modal-body').innerHTML = html;
    const m = document.getElementById('auth-modal');
    m.classList.remove('hidden');
    m.classList.add('flex');
    m.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    if (window.lucide) lucide.createIcons();
  }

  function renderLoginScreen() {
    const lock = getLockState();
    const now = Date.now();
    if (lock.until && lock.until > now) {
      const mins = Math.ceil((lock.until - now) / 60000);
      showAuthModal(
        'ระงับการเข้าสู่ระบบชั่วคราว',
        `
          <div class="text-center space-y-3 py-4">
            <div class="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center">
              <i data-lucide="shield-alert" class="w-6 h-6"></i>
            </div>
            <div class="text-sm font-bold text-slate-900 dark:text-white">กรอกรหัสผ่านผิดเกิน ${MAX_ATTEMPTS} ครั้ง</div>
            <p class="text-xs text-slate-600 dark:text-slate-400">กรุณารออีกประมาณ <b>${mins} นาที</b> แล้วลองใหม่อีกครั้ง</p>
          </div>
        `
      );
      return;
    }

    showAuthModal(
      'เข้าสู่ระบบส่วนตัว (ยืนยันตัวตน 2 ชั้น)',
      `
        <form id="login-2fa-form" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">ชั้นที่ 1: รหัสผ่านหลัก</label>
            <input id="login-pass" type="password" required autocomplete="current-password" placeholder="กรอกรหัสผ่านหลัก"
              class="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">ชั้นที่ 2: รหัส OTP 6 หลัก (Google Authenticator)</label>
            <input id="login-otp" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required placeholder="000000"
              class="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-center font-mono text-lg tracking-[0.4em] font-bold" />
          </div>

          <div id="login-error" class="hidden text-xs font-semibold text-rose-600 dark:text-rose-400"></div>

          <button type="submit"
            class="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition">
            ยืนยันตัวตนและเข้าสู่ระบบแก้ไข
          </button>
        </form>
      `
    );

    document.getElementById('login-2fa-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('login-error');
      errEl.classList.add('hidden');

      const pass = document.getElementById('login-pass').value;
      const otp = document.getElementById('login-otp').value.trim();

      const hash = await sha256Hex(`${LOCKED_ADMIN.salt}:${pass}`);
      const okPass = hash === LOCKED_ADMIN.passwordHash;
      const okOtp = await verifyTOTP(LOCKED_ADMIN.totpSecret, otp);

      if (!okPass || !okOtp) {
        const st = recordFailedAttempt();
        if (st.until && st.until > Date.now()) {
          renderLoginScreen();
          return;
        }
        errEl.textContent = `รหัสผ่านหรือรหัส Google Authenticator ไม่ถูกต้อง (เหลือสิทธิ์อีก ${MAX_ATTEMPTS - st.fails} ครั้ง)`;
        errEl.classList.remove('hidden');
        return;
      }

      resetLockState();
      grantSession();
      closeAuthModal();
      if (window.openAdminCMS) window.openAdminCMS();
    });
  }

  window.openPrivateAccess = function () {
    if (isSessionValid()) {
      if (window.openAdminCMS) window.openAdminCMS();
      return;
    }
    renderLoginScreen();
  };

  document.addEventListener('DOMContentLoaded', () => {
    const closeBtn = document.getElementById('close-auth-modal');
    const modal = document.getElementById('auth-modal');
    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target.id === 'auth-modal') closeAuthModal();
      });
    }
  });
})();
