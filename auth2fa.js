// ============================================================================
// Two-Factor Authentication Module (SHA-256 + Salt & Google Authenticator TOTP)
// Implements RFC 6238 TOTP via Web Crypto API (HMAC-SHA1) + Brute-force Lockout
// ============================================================================

(function () {
  const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const STORAGE_SEC_KEY = 'nadtasit-cms-security-v1';
  const STORAGE_LOCK_KEY = 'nadtasit-cms-lock-v1';
  const SESSION_AUTH_KEY = 'nadtasit-cms-session-v1';
  const MAX_ATTEMPTS = 5;
  const LOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutes

  // ---------- Crypto Helpers ----------
  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function randomBase32(length = 20) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => BASE32_ALPHABET[b % 32]).join('');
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

  // ---------- Security Config Storage ----------
  function getSecurityConfig() {
    if (PORTFOLIO_DATA && PORTFOLIO_DATA.security && PORTFOLIO_DATA.security.passwordHash && PORTFOLIO_DATA.security.totpSecret) {
      return PORTFOLIO_DATA.security;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_SEC_KEY) || 'null');
      if (saved && saved.passwordHash && saved.totpSecret) return saved;
    } catch (_) {}
    return null;
  }

  function saveSecurityConfig(cfg) {
    PORTFOLIO_DATA.security = cfg;
    localStorage.setItem(STORAGE_SEC_KEY, JSON.stringify(cfg));
  }

  // ---------- Lockout Helpers ----------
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

  // ---------- Session Helpers ----------
  function isSessionValid() {
    try {
      const exp = Number(sessionStorage.getItem(SESSION_AUTH_KEY) || '0');
      return exp > Date.now();
    } catch (_) {
      return false;
    }
  }

  function grantSession() {
    sessionStorage.setItem(SESSION_AUTH_KEY, String(Date.now() + 30 * 60 * 1000)); // 30 min
  }

  // ---------- Modal Control ----------
  function closeAuthModal() {
    const m = document.getElementById('auth-modal');
    m.classList.add('hidden');
    m.classList.remove('flex');
    document.body.style.overflow = '';
  }

  function showAuthModal(title, html) {
    document.getElementById('auth-modal-title').textContent = title;
    document.getElementById('auth-modal-body').innerHTML = html;
    const m = document.getElementById('auth-modal');
    m.classList.remove('hidden');
    m.classList.add('flex');
    document.body.style.overflow = 'hidden';
    if (window.lucide) lucide.createIcons();
  }

  // ---------- First-Time 2FA Setup Screen ----------
  function renderFirstTimeSetup() {
    const secret = randomBase32(20);
    const otpauthUrl = `otpauth://totp/Nadtasit.PH:Admin?secret=${secret}&issuer=Nadtasit.PH&algorithm=SHA1&digits=6&period=30`;
    const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=${encodeURIComponent(otpauthUrl)}`;

    showAuthModal(
      'ตั้งค่ารหัสผ่าน 2 ชั้นครั้งแรก (Google Authenticator)',
      `
        <form id="setup-2fa-form" class="space-y-4">
          <div class="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
            <strong>ตั้งค่าความปลอดภัย 2 ชั้นครั้งแรก:</strong> กำหนดรหัสผ่านหลัก แล้วเปิดแอป <b>Google Authenticator</b> บนมือถือสแกน QR Code ด้านล่างเพื่อผูก OTP 6 หลัก
          </div>

          <div class="space-y-2.5">
            <div>
              <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">1. ตั้งรหัสผ่านหลัก (อย่างน้อย 8 ตัวอักษร)</label>
              <input id="setup-pass" type="password" required minlength="8" autocomplete="new-password" placeholder="กรอกรหัสผ่านที่จำได้และรัดกุม"
                class="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">ยืนยันรหัสผ่านหลักอีกครั้ง</label>
              <input id="setup-pass2" type="password" required minlength="8" autocomplete="new-password" placeholder="กรอกรหัสผ่านเดิมอีกครั้ง"
                class="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
            </div>
          </div>

          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-center space-y-2.5">
            <div class="text-xs font-bold text-slate-700 dark:text-slate-200">2. สแกน QR Code ด้วยแอป Google Authenticator</div>
            <img src="${qrImg}" alt="Google Authenticator QR Code" class="w-44 h-44 mx-auto rounded-xl bg-white p-1.5 border border-slate-200 shadow-sm" />
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              หรือกรอกรหัส Setup Key ด้วยตนเอง:
              <div class="mt-1 font-mono font-bold text-xs text-blue-700 dark:text-blue-300 select-all bg-white dark:bg-slate-900 py-1 px-2 rounded-lg border border-slate-200 dark:border-slate-700">${secret}</div>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">3. กรอกรหัส OTP 6 หลักจากแอปเพื่อยืนยัน</label>
            <input id="setup-otp" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required placeholder="000000"
              class="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-center font-mono text-lg tracking-[0.4em] font-bold" />
          </div>

          <div id="setup-error" class="hidden text-xs font-semibold text-rose-600 dark:text-rose-400"></div>

          <button type="submit"
            class="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition">
            บันทึกการตั้งค่า 2FA และเข้าสู่ระบบแก้ไข
          </button>
        </form>
      `
    );

    document.getElementById('setup-2fa-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('setup-error');
      errEl.classList.add('hidden');

      const p1 = document.getElementById('setup-pass').value;
      const p2 = document.getElementById('setup-pass2').value;
      const otp = document.getElementById('setup-otp').value.trim();

      if (p1 !== p2) {
        errEl.textContent = 'รหัสผ่านทั้งสองช่องไม่ตรงกันครับ';
        errEl.classList.remove('hidden');
        return;
      }

      const okOtp = await verifyTOTP(secret, otp);
      if (!okOtp) {
        errEl.textContent = 'รหัส OTP 6 หลักไม่ถูกต้อง กรุณาตรวจสอบรหัสล่าสุดใน Google Authenticator';
        errEl.classList.remove('hidden');
        return;
      }

      const salt = randomBase32(12);
      const passwordHash = await sha256Hex(`${salt}:${p1}`);
      saveSecurityConfig({
        passwordHash,
        salt,
        totpSecret: secret,
        updatedAt: new Date().toISOString()
      });
      resetLockState();
      grantSession();
      closeAuthModal();
      if (window.showPortfolioToast) window.showPortfolioToast('ตั้งค่า 2FA สำเร็จ! กรุณากดเผยแพร่ขึ้น GitHub เพื่อบันทึกถาวร');
      if (window.openAdminCMS) window.openAdminCMS();
    });
  }

  // ---------- Standard 2FA Login Screen ----------
  function renderLoginScreen(cfg) {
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
            <p class="text-xs text-slate-600 dark:text-slate-400">เพื่อความปลอดภัย กรุณารออีกประมาณ <b>${mins} นาที</b> แล้วลองใหม่อีกครั้ง</p>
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
            ยืนยันตัวตนและเปิดหน้าแก้ไขข้อมูล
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

      const hash = await sha256Hex(`${cfg.salt}:${pass}`);
      const okPass = hash === cfg.passwordHash;
      const okOtp = await verifyTOTP(cfg.totpSecret, otp);

      if (!okPass || !okOtp) {
        const st = recordFailedAttempt();
        if (st.until && st.until > Date.now()) {
          renderLoginScreen(cfg);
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

  // ---------- Public Entry Points ----------
  window.openPrivateAccess = function () {
    const cfg = getSecurityConfig();
    if (!cfg) {
      renderFirstTimeSetup();
      return;
    }
    if (isSessionValid()) {
      if (window.openAdminCMS) window.openAdminCMS();
      return;
    }
    renderLoginScreen(cfg);
  };

  window.resetAdmin2FA = function () {
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    localStorage.removeItem(STORAGE_SEC_KEY);
    delete PORTFOLIO_DATA.security;
    renderFirstTimeSetup();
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
