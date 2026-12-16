// ============================================================================
// Admin CMS (GitHub Fine-Grained PAT Auth) + Private PDF Builder & Editor
// - Token stored ONLY in RAM + sessionStorage (NEVER localStorage, NEVER hardcoded)
// - Private PDF contact fields are NEVER written into data.js or pushed to GitHub
// ============================================================================

(function () {
  const SESSION_PAT_KEY = 'nadtasit_admin_pat_session';
  const LOG_SHEET_KEY = 'nadtasit_log_sheet_url';

  // In-memory runtime auth state (cleared on logout / tab close)
  let ghSession = { owner: 'non-ph', repo: 'nadtasit-portfolio', branch: 'main', token: '' };
  let cmsLang = 'th';
  let cmsTab = 'pdf'; // Default tab or 'profile'
  const pendingUploads = {};

  // Separate Private PDF Draft State (NEVER merged into PORTFOLIO_DATA or pushed to GitHub)
  let pdfDraft = null;

  function getLangData() {
    return PORTFOLIO_DATA[cmsLang];
  }

  function escapeAttr(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  let toastTimer;
  function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('opacity-0', 'translate-y-2');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('opacity-0', 'translate-y-2'), 2600);
  }

  function setStatus(msg, isError = false) {
    const el = document.getElementById('cms-status-text');
    if (!el) return;
    el.textContent = msg;
    el.className = isError
      ? 'text-xs font-bold text-rose-600'
      : 'text-xs font-semibold text-blue-700';
  }

  // ==========================================================================
  // 1. GITHUB FINE-GRAINED PAT AUTHENTICATION (sessionStorage + RAM ONLY)
  // ==========================================================================
  async function verifyGitHubPat(owner, repo, token) {
    const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json'
      }
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `GitHub API ปฏิเสธสิทธิ์ (HTTP ${res.status})`);
    }
    const repoInfo = await res.json();
    if (repoInfo.permissions && repoInfo.permissions.push === false) {
      throw new Error('Token นี้มีสิทธิ์อ่านอย่างเดียว (ต้องตั้งค่า Contents: Read and write)');
    }
    return repoInfo;
  }

  function enterAdminWorkspace() {
    document.getElementById('pat-login-screen').classList.add('hidden');
    document.getElementById('admin-app-shell').classList.remove('hidden');
    document.getElementById('admin-repo-badge').textContent =
      `Connected: ${ghSession.owner}/${ghSession.repo} (${ghSession.branch})`;
    updateLogSheetShortcut();
    initPdfDraftFromData();
    cmsTab = 'profile';
    renderCmsTabs();
    renderCmsBody();
    if (window.lucide) lucide.createIcons();
    if (cmsTab === 'pdf') {
      bindPdfInlineEdits();
      requestAnimationFrame(() => {
        autoFitA4Sheets();
        const root = document.getElementById('pdf-print-root');
        if (root) {
          root.querySelectorAll('img').forEach((img) => {
            if (!img.complete) img.addEventListener('load', autoFitA4Sheets, { once: true });
          });
        }
      });
    }
  }

  window.adminLogout = function () {
    ghSession = { owner: 'non-ph', repo: 'nadtasit-portfolio', branch: 'main', token: '' };
    sessionStorage.removeItem(SESSION_PAT_KEY);
    const tokInput = document.getElementById('login-gh-token');
    if (tokInput) tokInput.value = '';
    document.getElementById('admin-app-shell').classList.add('hidden');
    document.getElementById('pat-login-screen').classList.remove('hidden');
    showToast('ออกจากระบบและล้าง Token เรียบร้อยแล้ว');
  };

  function updateLogSheetShortcut() {
    const defaultSheetUrl = 'https://docs.google.com/spreadsheets/d/1yCO6dCURk8_z6lfB2awETWoyPeqCiTMfqXSTggHFyLY/edit';
    const saved = sessionStorage.getItem(LOG_SHEET_KEY) || defaultSheetUrl;
    const link = document.getElementById('log-sheet-link');
    if (!link) return;
    if (saved) {
      link.href = saved;
      link.onclick = null;
    } else {
      link.href = '#';
      link.onclick = (e) => {
        e.preventDefault();
        window.cmsEditLogSheetUrl();
      };
    }
  }

  window.cmsEditLogSheetUrl = function () {
    const current = sessionStorage.getItem(LOG_SHEET_KEY) || '';
    const next = prompt('วางลิงก์ Google Sheet สำหรับดูสถิติการเข้าชม (AccessLogs):', current);
    if (next !== null) {
      sessionStorage.setItem(LOG_SHEET_KEY, next.trim());
      updateLogSheetShortcut();
      showToast('อัปเดตลิงก์ Google Sheet สถิติการเข้าชมแล้ว');
    }
  };

  // ==========================================================================
  // 2. IMAGE COMPRESSOR & UPLOAD QUEUE
  // ==========================================================================
  function compressImageFile(file, maxDim = 1280, quality = 0.86, keepPng = false) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!keepPng) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
          }
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = keepPng
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', quality);
          resolve({ dataUrl, base64: dataUrl.split(',')[1] });
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function sanitizeFilename(prefix, ext = 'jpg') {
    const stamp = Date.now().toString(36);
    const clean = (prefix || 'img').toLowerCase().replace(/[^a-z0-9-_]/g, '-').slice(0, 24);
    return `assets/${clean}-${stamp}.${ext}`;
  }

  window.cmsHandleImageUpload = async function (inputEl, targetPathSetter) {
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;
    try {
      setStatus('กำลังย่อขนาดและเตรียมรูปภาพ...');
      const prefix = inputEl.dataset.prefix || 'upload';
      const keepPng = file.type === 'image/png' || prefix.startsWith('logo-');
      const maxDim = prefix.startsWith('logo-') ? 512 : 1280;
      const { dataUrl, base64 } = await compressImageFile(file, maxDim, 0.86, keepPng);
      const repoPath = sanitizeFilename(prefix, keepPng ? 'png' : 'jpg');
      pendingUploads[repoPath] = { base64, dataUrl };
      targetPathSetter(repoPath);
      renderCmsBody();
      setStatus(`เตรียมรูปภาพใหม่และซิงก์ทั้ง TH/EN เรียบร้อย (${repoPath}) — กด "บันทึก & เผยแพร่ขึ้น GitHub" เพื่ออัปขึ้นเว็บจริง`);
    } catch (err) {
      setStatus('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้: ' + err.message, true);
    }
  };

  // Auto-sync uploaded image/logo path to both TH and EN
  window.cmsSetSyncedMedia = function (type, idx, subIdx, path) {
    ['th', 'en'].forEach((l) => {
      const ld = PORTFOLIO_DATA[l];
      if (!ld) return;
      if (type === 'inno' && ld.innovations?.[idx]?.images?.[subIdx]) {
        ld.innovations[idx].images[subIdx].src = path;
      } else if (type === 'field' && ld.publication?.fieldPhotos?.[idx]) {
        ld.publication.fieldPhotos[idx].src = path;
      } else if (type === 'expLogo' && ld.experience?.[idx]) {
        ld.experience[idx].logo = path;
      } else if (type === 'eduLogo' && ld.education?.[idx]?.logos?.[subIdx]) {
        ld.education[idx].logos[subIdx].src = path;
      } else if (type === 'pillar' && ld.primaryCarePillars?.[idx]) {
        ld.primaryCarePillars[idx].image = path;
      } else if (type === 'activity' && ld.activities?.[idx]) {
        ld.activities[idx].image = path;
      } else if (type === 'cert' && ld.certificates?.[idx]) {
        ld.certificates[idx].image = path;
      }
    });
  };

  function cmsEnsureGallery(item) {
    if (!item) return [];
    if (!Array.isArray(item.images) || !item.images.length) {
      item.images = item.image ? [{ src: item.image, caption: '' }] : [];
    } else {
      item.images = item.images.map((im) => (typeof im === 'string' ? { src: im, caption: '' } : im));
    }
    return item.images;
  }

  window.cmsAddGalleryPhotos = async function (inputEl, listKey, idx, prefix) {
    const files = Array.from(inputEl.files || []);
    if (!files.length) return;
    try {
      for (let i = 0; i < files.length; i++) {
        setStatus(`กำลังเตรียมรูปภาพ (${i + 1}/${files.length})...`);
        const file = files[i];
        const keepPng = file.type === 'image/png';
        const { dataUrl, base64 } = await compressImageFile(file, 1280, 0.86, keepPng);
        const repoPath = `assets/${prefix}-${Date.now().toString(36)}-${i}.${keepPng ? 'png' : 'jpg'}`;
        pendingUploads[repoPath] = { base64, dataUrl };
        ['th', 'en'].forEach((l) => {
          const item = PORTFOLIO_DATA[l]?.[listKey]?.[idx];
          if (!item) return;
          const imgs = cmsEnsureGallery(item);
          imgs.push({ src: repoPath, caption: '' });
          item.image = imgs[0].src;
        });
      }
      renderCmsBody();
      setStatus(`เพิ่ม ${files.length} รูปภาพใหม่และซิงก์ทั้ง TH/EN เรียบร้อย — กด "บันทึก & เผยแพร่ขึ้น GitHub" เพื่ออัปขึ้นเว็บจริง`);
    } catch (err) {
      setStatus('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้: ' + err.message, true);
    }
  };

  window.cmsRemoveGalleryPhoto = function (listKey, idx, imgIdx) {
    if (!confirm('ยืนยันการลบรูปภาพนี้ออกจากอัลบั้ม?')) return;
    ['th', 'en'].forEach((l) => {
      const item = PORTFOLIO_DATA[l]?.[listKey]?.[idx];
      if (!item) return;
      const imgs = cmsEnsureGallery(item);
      if (imgIdx >= 0 && imgIdx < imgs.length) imgs.splice(imgIdx, 1);
      item.image = imgs[0] ? imgs[0].src : '';
    });
    renderCmsBody();
  };

  window.cmsSetGalleryCover = function (listKey, idx, imgIdx) {
    ['th', 'en'].forEach((l) => {
      const item = PORTFOLIO_DATA[l]?.[listKey]?.[idx];
      if (!item) return;
      const imgs = cmsEnsureGallery(item);
      if (imgIdx > 0 && imgIdx < imgs.length) {
        const [picked] = imgs.splice(imgIdx, 1);
        imgs.unshift(picked);
        item.image = imgs[0].src;
      }
    });
    renderCmsBody();
  };

  function previewSrc(path) {
    return pendingUploads[path] ? pendingUploads[path].dataUrl : path;
  }

  // ==========================================================================
  // 3. PRIVATE PDF BUILDER & EDITOR STATE (LOCAL BROWSER ONLY — NEVER PUSHED)
  // ==========================================================================
  const PDF_SECTION_DEFS = [
    { id: 'objective', label: 'เป้าหมายทางอาชีพ' },
    { id: 'highlights', label: '4 สถิติเด่น' },
    { id: 'primaryCare', label: '🏥 4 มิติ รพ.สต.' },
    { id: 'experience', label: 'ประสบการณ์การทำงาน' },
    { id: 'education', label: 'ประวัติการศึกษา' },
    { id: 'skills', label: 'ทักษะความสามารถ' },
    { id: 'trainings', label: 'การอบรมเฉพาะทาง' },
    { id: 'innovations', label: 'นวัตกรรม & ทรัพย์สินทางปัญญา' },
    { id: 'publication', label: 'ผลงานตีพิมพ์ WESR & SRRT' },
    { id: 'evidence', label: 'ภาพหลักฐานสำคัญ (เกียรติบัตร)' },
    { id: 'activities', label: 'ภาพกิจกรรมเด่น (เลือกได้)' },
    { id: 'closingFooter', label: 'คติประจำใจ & ความพร้อม' }
  ];

  function initPdfDraftFromData() {
    const d = getLangData();
    const en = cmsLang === 'en';
    pdfDraft = {
      lang: cmsLang,
      nameTh: d.profile.nameTh,
      nameEn: d.profile.nameEn,
      targetRole: `${d.profile.role} • ${d.profile.subtitle}`,
      objective: d.profile.careerObjective,
      page2Title: en
        ? 'Innovations, Skills, WESR Publication & Key Evidence'
        : 'ด้านหลัง: นวัตกรรมดิจิทัล ทักษะเฉพาะทาง ผลงานตีพิมพ์ (WESR) และหลักฐานสำคัญ',
      mottoText: d.profile.motto || '',
      availabilityText: en
        ? 'Availability: Ready to start immediately • Military Service Exempted • Valid Driver’s License • Original documents available for verification'
        : 'ความพร้อมปฏิบัติงาน: พร้อมเริ่มปฏิบัติงานได้ทันที • ผ่านการเกณฑ์ทหารแล้ว • มีใบอนุญาตขับรถยนต์ส่วนบุคคล • เอกสารฉบับจริงพร้อมแสดง',
      // Private-only fields (NEVER saved to data.js / GitHub)
      privatePhone: '',
      privateLineId: '',
      privateFullLicense: '',
      privateFullAddress: '',
      email: d.profile.contact.email || 'mr.nadtasit01@gmail.com',
      // Tracking QR ?ref=
      refTag: '',
      // Per-section page placement: 0 = Hide, 1 = Page 1 (Front), 2 = Page 2 (Back)
      sectionOrder: PDF_SECTION_DEFS.map((s) => s.id),
      sectionPages: {
        objective: 1,
        highlights: 1,
        primaryCare: 1,
        experience: 1,
        education: 1,
        skills: 2,
        trainings: 0,
        innovations: 2,
        publication: 2,
        evidence: 2,
        activities: 2,
        closingFooter: 2
      },
      // Sub-options & Visual Formatting (all saved in exported .json)
      includePillarPhotos: true,
      includeImpactInInno: true,
      bannerTheme: 'ocean', // 'ocean' | 'navy' | 'emerald' | 'indigo'
      pageMargin: 'normal', // 'narrow' | 'normal' | 'wide'
      sectionGap: 8,        // 5 | 8 | 12 (px)
      fontScale: 100,       // 85 - 115 (%)
      // A4 Fit Density: 'normal' | 'compact' | 'ultra' + Shrink-only Auto-Fit
      density: 'compact',
      autoFit: true,
      // Persisted inline click-to-edit text overrides (key -> innerHTML)
      inlineEdits: {},
      // Per-item toggles
      enabledExpIds: d.experience.map((_, i) => i),
      enabledPillarIds: (d.primaryCarePillars || []).map((p) => p.id),
      enabledInnoIds: d.innovations.map((x) => x.id),
      enabledSkillIds: d.skills.map((_, i) => i),
      enabledActIds: (d.activities || []).slice(0, 4).map((a) => a.id),
      enabledCertIds: ['cert-license', 'cert-degree', 'cert-patent', 'cert-dip-483181', 'cert-mra', 'cert-envocc-officer', 'cert-gcp', 'cert-cyber'].filter((id) =>
        d.certificates.some((c) => c.id === id)
      )
    };
  }

  window.pdfSetSectionPage = function (secId, pageNum) {
    if (!pdfDraft.sectionPages) pdfDraft.sectionPages = {};
    pdfDraft.sectionPages[secId] = pageNum;
    renderCmsBody();
  };

  window.pdfMoveSection = function (secId, delta) {
    const order = pdfDraft.sectionOrder || PDF_SECTION_DEFS.map((s) => s.id);
    const idx = order.indexOf(secId);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= order.length) return;
    const tmp = order[idx];
    order[idx] = order[target];
    order[target] = tmp;
    pdfDraft.sectionOrder = order;
    renderCmsBody();
  };

  window.pdfApplyPreset = function (preset) {
    const d = PORTFOLIO_DATA[pdfDraft.lang] || PORTFOLIO_DATA.th;
    pdfDraft.sectionOrder = PDF_SECTION_DEFS.map((s) => s.id);
    if (preset === 'compact-1page') {
      pdfDraft.sectionPages = {
        objective: 1,
        highlights: 1,
        primaryCare: 1,
        experience: 1,
        education: 1,
        skills: 0,
        trainings: 0,
        innovations: 0,
        publication: 0,
        evidence: 0,
        activities: 0,
        closingFooter: 1
      };
      pdfDraft.includePillarPhotos = true;
      pdfDraft.density = 'compact';
    } else if (preset === 'shph-duplex') {
      pdfDraft.sectionPages = {
        objective: 1,
        highlights: 1,
        primaryCare: 1,
        experience: 1,
        education: 1,
        skills: 2,
        trainings: 0,
        innovations: 2,
        publication: 2,
        evidence: 2,
        activities: 2,
        closingFooter: 2
      };
      pdfDraft.includePillarPhotos = true;
      pdfDraft.includeImpactInInno = true;
      pdfDraft.enabledPillarIds = (d.primaryCarePillars || []).map((p) => p.id);
      pdfDraft.density = 'compact';
    }
    renderCmsBody();
    showToast('ปรับชุดจัดหน้า A4 เรียบร้อยแล้ว');
  };

  window.pdfSelectAllCerts = function (mode) {
    const d = PORTFOLIO_DATA[pdfDraft.lang] || PORTFOLIO_DATA.th;
    if (mode === 'all') {
      pdfDraft.enabledCertIds = d.certificates.map((c) => c.id);
    } else if (mode === 'none') {
      pdfDraft.enabledCertIds = [];
    } else {
      const top8 = ['cert-license', 'cert-degree', 'cert-patent', 'cert-dip-483181', 'cert-mra', 'cert-envocc-officer', 'cert-gcp', 'cert-cyber'];
      pdfDraft.enabledCertIds = top8.filter((id) => d.certificates.some((c) => c.id === id));
    }
    renderCmsBody();
  };

  window.pdfSelectAllActs = function (mode) {
    const d = PORTFOLIO_DATA[pdfDraft.lang] || PORTFOLIO_DATA.th;
    const acts = d.activities || [];
    if (mode === 'all') {
      pdfDraft.enabledActIds = acts.map((a) => a.id);
    } else if (mode === 'none') {
      pdfDraft.enabledActIds = [];
    } else {
      pdfDraft.enabledActIds = acts.slice(0, 4).map((a) => a.id);
    }
    renderCmsBody();
  };

  window.pdfResetFromDataJs = function () {
    initPdfDraftFromData();
    renderCmsBody();
    showToast('โหลดข้อมูลตั้งต้นจาก data.js ใหม่แล้ว');
  };

  function captureAllPdfInlineEdits() {
    const root = document.getElementById('pdf-print-root');
    if (!root || !pdfDraft) return;
    if (!pdfDraft.inlineEdits) pdfDraft.inlineEdits = {};
    root.querySelectorAll('[data-edit-key]').forEach((el) => {
      const k = el.getAttribute('data-edit-key');
      if (k && el.dataset.edited === '1') {
        pdfDraft.inlineEdits[k] = el.innerHTML;
      }
    });
  }

  function bindPdfInlineEdits() {
    const root = document.getElementById('pdf-print-root');
    if (!root || !pdfDraft) return;
    if (!pdfDraft.inlineEdits) pdfDraft.inlineEdits = {};
    root.querySelectorAll('[data-sec-block]').forEach((block) => {
      const blockId = block.getAttribute('data-sec-block');
      const editables = block.querySelectorAll('[contenteditable="true"]');
      editables.forEach((el, idx) => {
        const key = `${blockId}::${idx}`;
        el.setAttribute('data-edit-key', key);
        if (Object.prototype.hasOwnProperty.call(pdfDraft.inlineEdits, key)) {
          el.innerHTML = pdfDraft.inlineEdits[key];
          el.dataset.edited = '1';
        }
        el.addEventListener('input', () => {
          el.dataset.edited = '1';
          pdfDraft.inlineEdits[key] = el.innerHTML;
        });
      });
    });
  }

  window.pdfClearInlineEdits = function () {
    if (!confirm('ล้างข้อความที่คลิกแก้บนหน้ากระดาษทั้งหมดกลับเป็นค่าเดิม?')) return;
    pdfDraft.inlineEdits = {};
    renderPdfPreviewOnly();
    showToast('ล้างข้อความที่แก้บนหน้ากระดาษแล้ว');
  };

  window.pdfExportJson = function () {
    captureAllPdfInlineEdits();
    const payload = Object.assign({ _schemaVersion: 2, _exportedAt: new Date().toISOString() }, pdfDraft);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nadtasit-cv-draft-${pdfDraft.refTag || 'local'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ส่งออกไฟล์ตั้งค่า PDF (.json) ครบทั้งรูปแบบ ข้อความที่แก้ และการจัดหน้าแล้ว');
  };

  window.pdfImportJson = function (inputEl) {
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        // Merge cleanly while preserving nested objects (sectionPages, inlineEdits)
        const nextDraft = Object.assign({}, pdfDraft, parsed);
        if (parsed.sectionPages) nextDraft.sectionPages = Object.assign({}, pdfDraft.sectionPages, parsed.sectionPages);
        if (parsed.inlineEdits) nextDraft.inlineEdits = Object.assign({}, parsed.inlineEdits);
        pdfDraft = nextDraft;
        renderCmsBody();
        showToast('นำเข้าไฟล์ตั้งค่า PDF (.json) ครบทั้งการจัดหน้า รูปแบบ และข้อความที่แก้แล้ว');
      } catch (err) {
        alert('ไฟล์ .json ไม่ถูกต้อง: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  window.pdfToggleListItem = function (key, val, checked) {
    const arr = pdfDraft[key] || [];
    if (checked && !arr.includes(val)) arr.push(val);
    if (!checked) pdfDraft[key] = arr.filter((x) => x !== val);
    renderPdfPreviewOnly();
  };

  function buildPdfPreviewHtml() {
    const d = PORTFOLIO_DATA[pdfDraft.lang] || PORTFOLIO_DATA.th;
    const en = pdfDraft.lang === 'en';
    const basePortfolioUrl = `https://${ghSession.owner}.github.io/${ghSession.repo}/`;
    const qrTargetUrl = pdfDraft.refTag
      ? `${basePortfolioUrl}?ref=${encodeURIComponent(pdfDraft.refTag.trim())}`
      : basePortfolioUrl;
    const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=4&data=${encodeURIComponent(qrTargetUrl)}`;

    const expList = d.experience.filter((_, i) => pdfDraft.enabledExpIds.includes(i));
    const innoList = d.innovations.filter((item) => pdfDraft.enabledInnoIds.includes(item.id));
    const skillList = d.skills.filter((_, i) => pdfDraft.enabledSkillIds.includes(i));
    const allPillars = Array.isArray(d.primaryCarePillars) ? d.primaryCarePillars : [];
    const enabledPillarIds = Array.isArray(pdfDraft.enabledPillarIds) ? pdfDraft.enabledPillarIds : allPillars.map((p) => p.id);
    const pillarList = allPillars.filter((p) => enabledPillarIds.includes(p.id));

    const selectedCertIds = Array.isArray(pdfDraft.enabledCertIds)
      ? pdfDraft.enabledCertIds
      : d.certificates.slice(0, 8).map((c) => c.id);
    const evidenceCerts = d.certificates.filter((c) => selectedCertIds.includes(c.id));

    const licenseDisplay = pdfDraft.privateFullLicense.trim() || d.profile.license.number;
    const contactParts = [
      `${en ? 'License:' : 'ใบประกอบวิชาชีพ:'} <b>${escapeAttr(licenseDisplay)}</b>`,
      pdfDraft.privatePhone.trim() ? `${en ? 'Tel:' : 'โทร:'} ${escapeAttr(pdfDraft.privatePhone.trim())}` : '',
      pdfDraft.privateLineId.trim() ? `LINE: ${escapeAttr(pdfDraft.privateLineId.trim())}` : '',
      pdfDraft.email.trim() ? escapeAttr(pdfDraft.email.trim()) : ''
    ].filter(Boolean);

    const densityClass =
      pdfDraft.density === 'ultra'
        ? 'a4-density-ultra'
        : pdfDraft.density === 'compact'
          ? 'a4-density-compact'
          : '';

    const pillarColors = {
      emerald: { bg: '#ecfdf5', border: '#6ee7b7', bar: '#10b981', title: '#065f46', sub: '#047857' },
      sky: { bg: '#f0f9ff', border: '#7dd3fc', bar: '#0284c7', title: '#075985', sub: '#0369a1' },
      rose: { bg: '#fff1f2', border: '#fda4af', bar: '#f43f5e', title: '#9f1239', sub: '#be123c' },
      violet: { bg: '#f5f3ff', border: '#c4b5fd', bar: '#7c3aed', title: '#5b21b6', sub: '#6d28d9' }
    };
    const fallbackColors = ['emerald', 'sky', 'rose', 'violet'];
    const ed = 'contenteditable="true" spellcheck="false"';

    const secPages = pdfDraft.sectionPages || {
      objective: 1, highlights: 1, primaryCare: 1, experience: 1, education: 1,
      skills: 2, trainings: 0, innovations: 2, publication: 2, evidence: 2, activities: 2, closingFooter: 2
    };
    const secOrder = Array.isArray(pdfDraft.sectionOrder) ? pdfDraft.sectionOrder : PDF_SECTION_DEFS.map((s) => s.id);

    // Modular Section Renderers (all inline-editable with contenteditable)
    const sectionRenderers = {
      objective: () => `
        <div class="cv-avoid-break" style="padding: 6px 10px; border-left: 3px solid #0284c7; background: #f8fafc; border-radius: 0 7px 7px 0;">
          <div ${ed} style="font-size: 7.8pt; font-weight: 700; color: #0369a1; text-transform: uppercase; margin-bottom: 1.5px;">${en ? 'Career Objective' : 'เป้าหมายทางอาชีพ'}</div>
          <div ${ed} style="font-size: 8pt; color: #1e293b; line-height: 1.36;">${escapeAttr(pdfDraft.objective)}</div>
        </div>
      `,
      highlights: () => `
        <div class="cv-avoid-break" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;">
          ${d.highlights
            .slice(0, 4)
            .map(
              (h) => `
            <div class="cv-chip" style="padding: 5px 7px; border-radius: 7px; background: #eff6ff; border: 1px solid #bfdbfe;">
              <div ${ed} style="font-size: 10pt; font-weight: 800; color: #1d4ed8; line-height: 1.1;">${h.value}</div>
              <div ${ed} style="font-size: 7.4pt; font-weight: 700; color: #0f172a; margin-top: 1px;">${h.label}</div>
              <div ${ed} style="font-size: 6.4pt; color: #475569; line-height: 1.22;">${h.sub}</div>
            </div>
          `
            )
            .join('')}
        </div>
      `,
      primaryCare: () => {
        if (!pillarList.length) return '';
        return `
          <div class="cv-avoid-break">
            <div ${ed} style="font-size: 9pt; font-weight: 800; color: #065f46; border-bottom: 1.5px solid #10b981; padding-bottom: 2px; margin-bottom: 5px;">
              ${en ? '4 Pillars of Primary Health Care (Promotion • Prevention • Treatment • Rehab) — SHPH' : 'ผลงานสาธารณสุขปฐมภูมิ 4 มิติ (ส่งเสริม • ป้องกัน • รักษา • ฟื้นฟู) — รพ.สต.'}
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
              ${pillarList
                .map((p, idx) => {
                  const col = pillarColors[p.color] || pillarColors[fallbackColors[idx % fallbackColors.length]];
                  return `
                  <div class="cv-pillar-card" style="border: 1px solid ${col.border}; border-top: 2.5px solid ${col.bar}; border-radius: 7px; background: ${col.bg}; padding: 5px 7px; display: flex; flex-direction: column; gap: 3px;">
                    <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 4px;">
                      <div ${ed} style="font-size: 8pt; font-weight: 800; color: ${col.title}; line-height: 1.15;">#${p.number || String(idx + 1).padStart(2, '0')} ${escapeAttr(p.pillar)}</div>
                      <div ${ed} style="font-size: 6.3pt; font-weight: 600; color: ${col.sub};">${escapeAttr(p.place || '')}</div>
                    </div>
                    <div style="display: flex; gap: 6px; align-items: flex-start;">
                      ${
                        pdfDraft.includePillarPhotos && p.image
                          ? `<img src="${previewSrc(p.image)}" alt="${escapeAttr(p.pillar)}" style="width: 48px; height: 68px; object-fit: cover; border-radius: 4px; border: 1px solid #cbd5e1; background: #fff; flex-shrink: 0;" />`
                          : ''
                      }
                      <ul ${ed} style="margin: 0; padding-left: 11px; font-size: 6.8pt; color: #1e293b; line-height: 1.28;">
                        ${(p.items || []).map((it) => `<li style="margin-bottom: 1.5px;">${escapeAttr(it)}</li>`).join('')}
                      </ul>
                    </div>
                  </div>
                `;
                })
                .join('')}
            </div>
          </div>
        `;
      },
      experience: () => {
        if (!expList.length) return '';
        return `
          <div class="cv-avoid-break">
            <div ${ed} style="font-size: 9pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #2563eb; padding-bottom: 1.5px; margin-bottom: 4.5px;">
              ${en ? 'Work Experience' : 'ประสบการณ์การทำงาน'}
            </div>
            ${expList
              .map(
                (exp) => `
              <div style="margin-bottom: 5.5px;">
                <div style="display: flex; justify-content: space-between; font-weight: 700; font-size: 8.1pt; gap: 6px;">
                  <span ${ed}>${exp.role} — ${exp.organization}</span>
                  <span ${ed} style="color: #1d4ed8; font-size: 7.3pt; flex-shrink: 0;">${exp.period}</span>
                </div>
                <div ${ed} style="font-size: 7.2pt; color: #475569; margin-bottom: 1.5px;">${exp.department}</div>
                <ul ${ed} style="margin: 0; padding-left: 13px; font-size: 7.4pt; color: #334155; line-height: 1.3;">
                  ${exp.duties.map((duty) => `<li style="margin-bottom: 1.2px;">${duty}</li>`).join('')}
                </ul>
              </div>
            `
              )
              .join('')}
          </div>
        `;
      },
      education: () => `
        <div class="cv-avoid-break">
          <div ${ed} style="font-size: 9pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #2563eb; padding-bottom: 1.5px; margin-bottom: 4.5px;">
            ${en ? 'Education' : 'ประวัติการศึกษา'}
          </div>
          <div style="display: grid; grid-template-columns: repeat(${Math.min(d.education.length, 3)}, 1fr); gap: 6px;">
            ${d.education
              .map(
                (edu) => `
              <div style="padding: 4.5px 6.5px; border: 1px solid #e2e8f0; border-radius: 6px; background: #f8fafc;">
                <div ${ed} style="font-size: 7.6pt; font-weight: 700; line-height: 1.22; color: #0f172a;">${edu.degree}</div>
                <div ${ed} style="font-size: 6.9pt; color: #334155; margin-top: 1px;">${edu.institution} (${edu.period})</div>
                ${edu.detail ? `<div ${ed} style="font-size: 6.6pt; color: #1d4ed8; font-weight: 600; margin-top: 1px;">${edu.detail}</div>` : ''}
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `,
      skills: () => {
        if (!skillList.length) return '';
        return `
          <div class="cv-avoid-break">
            <div ${ed} style="font-size: 8.8pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #2563eb; padding-bottom: 1.5px; margin-bottom: 4.5px;">
              ${en ? 'Core Skills & Digital Capabilities' : 'ทักษะและความสามารถพิเศษ'}
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 5.5px;">
              ${skillList
                .map(
                  (sk) => `
                <div style="padding: 4.5px 7px; border: 1px solid #dbeafe; border-radius: 6px; background: #f8fbff;">
                  <div ${ed} style="font-size: 7.7pt; font-weight: 700; color: #1e3a8a;">${sk.title}</div>
                  <div ${ed} style="font-size: 6.9pt; color: #334155; margin-top: 1px;">${sk.tags.join(' • ')}</div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      },
      trainings: () => `
        <div class="cv-avoid-break">
          <div ${ed} style="font-size: 8.8pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #2563eb; padding-bottom: 1.5px; margin-bottom: 4.5px;">
            ${en ? 'Key Specialized Trainings & Certifications' : 'การอบรมเฉพาะทางและการพัฒนาศักยภาพสำคัญ'}
          </div>
          <div ${ed} style="display: grid; grid-template-columns: 1fr 1fr; gap: 3px 9px; font-size: 7pt; color: #1e293b; line-height: 1.28;">
            ${d.certificates
              .filter((c) => !['cert-license', 'cert-degree', 'cert-patent'].includes(c.id))
              .slice(0, 6)
              .map(
                (c) => `
              <div style="display: flex; align-items: flex-start; gap: 3px;">
                <span style="color: #1d4ed8; font-weight: 700;">•</span>
                <span><b>${c.title}</b> <span style="color: #475569;">(${c.date})</span></span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `,
      innovations: () => {
        if (!innoList.length) return '';
        return `
          <div class="cv-avoid-break">
            <div ${ed} style="font-size: 8.8pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #2563eb; padding-bottom: 1.5px; margin-bottom: 5px;">
              ${en ? 'Digital Innovations & Intellectual Property' : 'นวัตกรรมดิจิทัลและทรัพย์สินทางปัญญา'}
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 5.5px;">
              ${innoList
                .map(
                  (item) => `
                <div style="display: flex; gap: 6px; padding: 5px; border: 1px solid #cbd5e1; border-radius: 7px; background: #ffffff; align-items: flex-start;">
                  <img src="${previewSrc(item.images[0].src)}" alt="${item.title}" style="width: 58px; height: 42px; object-fit: contain; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 5px; flex-shrink: 0;" />
                  <div style="min-width: 0;">
                    <div ${ed} style="font-size: 7.7pt; font-weight: 700; color: #0f172a; line-height: 1.18;">${item.title}</div>
                    <div ${ed} style="font-size: 6.6pt; font-weight: 700; color: #1d4ed8; margin: 1px 0;">${item.badge}</div>
                    <div ${ed} style="font-size: 6.5pt; color: #334155; line-height: 1.24;">${item.summary}</div>
                    ${
                      pdfDraft.includeImpactInInno && item.impactMetrics
                        ? `<div ${ed} style="margin-top: 2px; padding: 1.5px 4px; border-radius: 4px; background: #ecfdf5; border: 1px solid #a7f3d0; font-size: 6.3pt; color: #065f46; font-weight: 600;">✓ ${item.impactMetrics.result}</div>`
                        : ''
                    }
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      },
      publication: () => `
        <div class="cv-avoid-break" style="padding: 5.5px 9px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 7px;">
          <div ${ed} style="font-size: 7.6pt; font-weight: 700; color: #1e40af;">${en ? 'National Publication (WESR) & SRRT:' : 'ผลงานตีพิมพ์ระดับชาติ (WESR) และทีมสอบสวนโรค (SRRT):'}</div>
          <div ${ed} style="font-size: 7.6pt; font-weight: 700; color: #0f172a; margin-top: 1px;">“${d.publication.title}”</div>
          <div ${ed} style="font-size: 6.9pt; color: #334155;">${d.publication.journal}</div>
        </div>
      `,
      evidence: () => {
        if (!evidenceCerts.length) return '';
        return `
          <div class="cv-avoid-break">
            <div ${ed} style="font-size: 8.8pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #1d4ed8; padding-bottom: 1.5px; margin-bottom: 5px;">
              ${en ? `Official Licenses, Patent & Key Certificates (${evidenceCerts.length} Selected)` : `ภาพหลักฐานสำคัญ: ใบประกอบวิชาชีพ ปริญญาบัตร อนุสิทธิบัตร ลิขสิทธิ์ และเกียรติบัตร (${evidenceCerts.length} ฉบับ)`}
            </div>
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px;">
              ${evidenceCerts
                .map(
                  (c) => `
                <div style="border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; background: #fff; display: flex; flex-direction: column;">
                  <div style="height: 66px; background: #f8fafc; display: flex; align-items: center; justify-content: center; padding: 2px; border-bottom: 1px solid #e2e8f0;">
                    <img src="${previewSrc(c.image)}" alt="${c.title}" style="max-width: 100%; max-height: 100%; object-fit: contain;" />
                  </div>
                  <div style="padding: 2.5px 4px; font-size: 6pt; line-height: 1.18;">
                    <div ${ed} style="font-weight: 700; color: #0f172a; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${c.title}</div>
                    <div ${ed} style="color: #1d4ed8; margin-top: 0.5px;">${c.date}</div>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      },
      activities: () => {
        const allActs = d.activities || [];
        const selIds = Array.isArray(pdfDraft.enabledActIds) ? pdfDraft.enabledActIds : allActs.slice(0, 4).map((a) => a.id);
        const chosenActs = allActs.filter((a) => selIds.includes(a.id));
        if (!chosenActs.length) return '';
        const cols = chosenActs.length <= 2 ? chosenActs.length : chosenActs.length === 3 ? 3 : 4;
        return `
          <div class="cv-avoid-break">
            <div ${ed} style="font-size: 8.8pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #1d4ed8; padding-bottom: 1.5px; margin-bottom: 5px;">
              ${en ? `Fieldwork, Innovation Showcases & Leadership Highlights (${chosenActs.length} Photos)` : `ประมวลภาพกิจกรรมเด่น การนำเสนอนวัตกรรม และภาคสนาม (${chosenActs.length} ภาพ)`}
            </div>
            <div style="display: grid; grid-template-columns: repeat(${cols}, 1fr); gap: 5px;">
              ${chosenActs
                .map(
                  (act) => `
                <div style="border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; background: #fff; display: flex; flex-direction: column;">
                  <div style="height: 76px; background: #f8fafc; display: flex; align-items: center; justify-content: center; padding: 2px; border-bottom: 1px solid #e2e8f0;">
                    <img src="${previewSrc(act.image)}" alt="${act.title}" style="max-width: 100%; max-height: 100%; object-fit: contain;" />
                  </div>
                  <div style="padding: 2.5px 4px; font-size: 6pt; line-height: 1.18;">
                    <div ${ed} style="font-weight: 700; color: #0f172a; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${act.title}</div>
                    <div ${ed} style="color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${act.place}</div>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      },
      closingFooter: () => `
        <div class="cv-avoid-break" style="margin-top: auto; padding: 5.5px 9px; border-radius: 7px; background: #f8fafc; border: 1px solid #cbd5e1; font-size: 7pt;">
          <div ${ed} style="font-weight: 700; color: #1e3a8a;">${escapeAttr(pdfDraft.mottoText || d.profile.motto)}</div>
          <div ${ed} style="color: #475569; margin-top: 1px;">${escapeAttr(pdfDraft.availabilityText || '')}</div>
        </div>
      `
    };

    const page1Ids = secOrder.filter((id) => secPages[id] === 1 && id !== 'closingFooter');
    const page2Ids = secOrder.filter((id) => secPages[id] === 2 && id !== 'closingFooter');
    const footerPage = secPages.closingFooter || 0;

    const bannerGradients = {
      ocean: 'linear-gradient(120deg, #0284c7 0%, #2563eb 55%, #0d9488 100%)',
      navy: 'linear-gradient(120deg, #0f172a 0%, #1e3a8a 55%, #1d4ed8 100%)',
      emerald: 'linear-gradient(120deg, #065f46 0%, #059669 55%, #0d9488 100%)',
      indigo: 'linear-gradient(120deg, #312e81 0%, #4f46e5 55%, #0284c7 100%)'
    };
    const bannerBg = bannerGradients[pdfDraft.bannerTheme || 'ocean'] || bannerGradients.ocean;
    const marginMap = { narrow: '6.5mm 8.5mm', normal: '8.5mm 10.5mm', wide: '11mm 13mm' };
    const sheetPadding = marginMap[pdfDraft.pageMargin || 'normal'] || marginMap.normal;
    const secGap = Number(pdfDraft.sectionGap || 8);
    const fontScale = Math.max(85, Math.min(115, Number(pdfDraft.fontScale || 100)));

    const wrapSec = (id) => {
      const innerHtml = sectionRenderers[id] ? sectionRenderers[id]() : '';
      return innerHtml ? `<div data-sec-block="${id}">${innerHtml}</div>` : '';
    };

    const sheets = [];

    // ===== SHEET 1 (FRONT OF A4) =====
    sheets.push(`
      <div class="a4-sheet-inner" style="font-size: ${fontScale}%; gap: ${secGap}px;">
        <div class="a4-sheet-main" style="gap: ${secGap}px;">
          <div data-sec-block="banner" class="cv-banner" style="background: ${bannerBg}; color: #fff; border-radius: 10px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 11px;">
              <img src="${previewSrc(d.profile.photo)}" alt="${escapeAttr(pdfDraft.nameTh)}" style="width: 60px; height: 74px; object-fit: cover; object-position: top; border-radius: 7px; border: 2px solid rgba(255,255,255,0.85); background: #fff;" />
              <div>
                <div ${ed} style="font-size: 14.5pt; font-weight: 700; line-height: 1.12;">${escapeAttr(pdfDraft.nameTh)}</div>
                <div ${ed} style="font-size: 8.2pt; font-weight: 600; color: #e0f2fe; letter-spacing: 0.04em; margin-top: 1.5px;">${escapeAttr(pdfDraft.nameEn)}</div>
                <div ${ed} style="font-size: 8.2pt; color: #f0f9ff; margin-top: 1.5px;">${escapeAttr(pdfDraft.targetRole)}</div>
                <div ${ed} style="font-size: 7.6pt; color: #ffffff; margin-top: 3px;">${contactParts.join(' &nbsp;|&nbsp; ')}</div>
                ${
                  pdfDraft.privateFullAddress.trim()
                    ? `<div ${ed} style="font-size: 7.2pt; color: #e0f2fe; margin-top: 1.5px;">${en ? 'Address:' : 'ที่อยู่:'} ${escapeAttr(pdfDraft.privateFullAddress.trim())}</div>`
                    : ''
                }
              </div>
            </div>
            <div style="text-align: center; background: #fff; padding: 4px; border-radius: 7px; flex-shrink: 0;">
              <img src="${qrSrc}" alt="QR" style="width: 52px; height: 52px; display: block; margin: 0 auto;" />
              <div style="font-size: 6pt; color: #1e3a8a; font-weight: 700; margin-top: 1.5px;">Online Portfolio</div>
              ${pdfDraft.refTag ? `<div style="font-size: 5.5pt; color: #64748b;">ref: ${escapeAttr(pdfDraft.refTag)}</div>` : ''}
            </div>
          </div>
          ${page1Ids.map((id) => wrapSec(id)).join('')}
        </div>
        ${footerPage === 1 ? wrapSec('closingFooter') : ''}
      </div>
    `);

    // ===== SHEET 2 (BACK OF A4 — SHOWN ONLY IF AT LEAST 1 SECTION IS ASSIGNED TO PAGE 2) =====
    if (page2Ids.length > 0 || footerPage === 2) {
      sheets.push(`
        <div class="a4-sheet-inner" style="font-size: ${fontScale}%; gap: ${secGap}px;">
          <div class="a4-sheet-main" style="gap: ${secGap}px;">
            <div data-sec-block="page2head" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #1d4ed8; padding-bottom: 3.5px;">
              <div ${ed} style="font-size: 9.8pt; font-weight: 700; color: #1e3a8a;">
                ${escapeAttr(pdfDraft.page2Title || (en ? 'Back Page' : 'ด้านหลัง: ผลงานและหลักฐานสำคัญ'))}
              </div>
              <div ${ed} style="font-size: 7.8pt; color: #475569; font-weight: 600;">${escapeAttr(pdfDraft.nameTh)} (${escapeAttr(licenseDisplay)})</div>
            </div>
            ${page2Ids.map((id) => wrapSec(id)).join('')}
          </div>
          ${footerPage === 2 ? wrapSec('closingFooter') : ''}
        </div>
      `);
    }

    const total = sheets.length;
    return sheets
      .map(
        (html, idx) => `
        <div class="a4-sheet ${densityClass}" style="font-family: 'IBM Plex Sans Thai', sans-serif; color: #0f172a; padding: ${sheetPadding};">
          <span class="a4-sheet-badge no-print" data-sheet-label="${idx === 0 ? 'ด้านหน้า' : 'ด้านหลัง'} • หน้า ${idx + 1} / ${total} • A4">${idx === 0 ? 'ด้านหน้า' : 'ด้านหลัง'} • หน้า ${idx + 1} / ${total} • A4</span>
          ${html}
        </div>
      `
      )
      .join('');
  }

  // Shrink-only Auto-Fit: never stretches sparse pages awkwardly, only prevents overflow past 297mm
  function autoFitA4Sheets() {
    const root = document.getElementById('pdf-print-root');
    if (!root) return;
    const sheets = root.querySelectorAll('.a4-sheet');
    const enabled = pdfDraft && pdfDraft.autoFit !== false;

    sheets.forEach((sheet) => {
      const inner = sheet.querySelector('.a4-sheet-inner');
      const badge = sheet.querySelector('.a4-sheet-badge');
      if (!inner) return;

      inner.style.zoom = '1';
      const cs = window.getComputedStyle(sheet);
      const availH = sheet.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 2;
      if (!enabled || availH <= 0) {
        if (badge && badge.dataset.sheetLabel) badge.textContent = badge.dataset.sheetLabel;
        return;
      }

      const naturalH = inner.scrollHeight;
      let scale = 1;
      if (naturalH > availH) {
        scale = Math.max(0.72, (availH / naturalH) * 0.985);
        inner.style.zoom = scale.toFixed(3);
      }

      if (badge && badge.dataset.sheetLabel) {
        const pct = Math.round(scale * 100);
        badge.textContent = scale < 1 ? `${badge.dataset.sheetLabel} • ย่อพอดีหน้า ${pct}%` : `${badge.dataset.sheetLabel} • พอดีหน้า 100%`;
      }
    });
  }

  function renderPdfPreviewOnly() {
    const el = document.getElementById('pdf-print-root');
    if (el) {
      el.innerHTML = buildPdfPreviewHtml();
      bindPdfInlineEdits();
      requestAnimationFrame(() => {
        autoFitA4Sheets();
        // Re-fit after images finish loading
        el.querySelectorAll('img').forEach((img) => {
          if (!img.complete) img.addEventListener('load', autoFitA4Sheets, { once: true });
        });
      });
    }
  }

  window.addEventListener('beforeprint', () => {
    autoFitA4Sheets();
  });

  window.pdfFieldUpdate = function (field, val) {
    pdfDraft[field] = val;
    renderPdfPreviewOnly();
  };

  window.pdfDraftDensity = function (val) {
    pdfDraft.density = val;
    renderCmsBody();
  };

  window.pdfStyleUpdate = function (field, val) {
    pdfDraft[field] = val;
    renderCmsBody();
  };

  // ==========================================================================
  // 4. TABS & BODY RENDERER
  // ==========================================================================
  window.toggleCmsLang = function () {
    cmsLang = cmsLang === 'th' ? 'en' : 'th';
    document.getElementById('cms-lang-btn').textContent =
      cmsLang === 'th' ? 'กำลังแก้: ภาษาไทย (TH)' : 'Editing: English (EN)';
    initPdfDraftFromData();
    renderCmsBody();
  };

  window.switchCmsTab = function (tab) {
    cmsTab = tab;
    renderCmsTabs();
    renderCmsBody();
  };

  function renderCmsTabs() {
    const tabs = [
      { id: 'profile', label: '1. ประวัติ & หน้าแรก' },
      { id: 'innovations', label: '2. นวัตกรรม & Impact (+/-)' },
      { id: 'publication', label: '3. ตีพิมพ์ & ภาคสนาม' },
      { id: 'career', label: '4. ประสบการณ์ / การศึกษา / ทักษะ' },
      { id: 'pillars', label: '🏥 4 มิติ รพ.สต. (+/-)' },
      { id: 'activities', label: '5. กิจกรรมเด่น (+/-)' },
      { id: 'certificates', label: '6. เกียรติบัตร (+/-)' },
      { id: 'layout', label: '7. ส่วนหัว / หัวข้อ / ส่วนล่าง' },
      { id: 'pdf', label: '📄 จัดการและส่งออกประวัติย่อ (PDF)' }
    ];

    document.getElementById('cms-tabs').innerHTML = tabs
      .map(
        (t) => `
        <button type="button" onclick="switchCmsTab('${t.id}')"
          class="whitespace-nowrap min-h-[38px] px-3.5 rounded-xl text-xs font-bold border transition ${
            cmsTab === t.id
              ? t.id === 'pdf'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-blue-600 text-white border-blue-600 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:border-blue-500'
          }">${t.label}</button>
      `
      )
      .join('');

    const bar = document.getElementById('cms-publish-bar');
    if (bar) bar.classList.toggle('hidden', cmsTab === 'pdf');
  }

  function fieldInput(label, val, assignExpr) {
    return `
      <div>
        <label class="block text-xs font-semibold text-slate-500 mb-1">${label}</label>
        <input value="${escapeAttr(val)}" oninput="${assignExpr} = this.value"
          class="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900" />
      </div>
    `;
  }

  function fieldTextarea(label, val, assignExpr, extraClass = '') {
    return `
      <div class="${extraClass}">
        <label class="block text-xs font-semibold text-slate-500 mb-1">${label}</label>
        <textarea rows="3" oninput="${assignExpr} = this.value"
          class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900">${escapeAttr(val)}</textarea>
      </div>
    `;
  }

  function renderCmsBody() {
    const d = getLangData();
    const body = document.getElementById('cms-body');

    if (cmsTab === 'pdf') {
      if (!pdfDraft) initPdfDraftFromData();
      body.innerHTML = `
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <!-- Left: PDF Controls & Private Contact Fields (No-Print) -->
          <div class="no-print xl:col-span-5 space-y-4">
            <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5">
              <div class="font-bold text-sm">📄 จัดการและส่งออกประวัติย่อ (PDF Builder &amp; Editor)</div>
              <p>แก้ไขข้อความและใส่ข้อมูลส่วนตัวเฉพาะสำหรับฉบับพิมพ์ PDF ได้อิสระ <b>ข้อมูลในหน้านี้ทำงานเฉพาะฝั่งเบราว์เซอร์และไม่ถูกบันทึกลง GitHub เด็ดขาด</b></p>
              <div class="flex flex-wrap gap-2 pt-2">
                <button type="button" onclick="window.print()"
                  class="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm">
                  <i data-lucide="printer" class="w-4 h-4"></i>
                  <span>พิมพ์ / ส่งออก Vector PDF (A4)</span>
                </button>
                <button type="button" onclick="pdfExportJson()"
                  class="min-h-[40px] px-3 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold">
                  ส่งออกตั้งค่า (.json)
                </button>
                <label class="inline-flex items-center min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer">
                  <span>นำเข้าตั้งค่า (.json)</span>
                  <input type="file" accept=".json" onchange="pdfImportJson(this)" class="hidden" />
                </label>
                <button type="button" onclick="pdfResetFromDataJs()"
                  class="min-h-[40px] px-3 rounded-xl bg-white border border-slate-300 text-slate-600 text-xs font-semibold">
                  รีเซ็ตจาก data.js
                </button>
              </div>
            </div>

            <!-- Private-Only Contact Details -->
            <div class="p-4 rounded-2xl bg-white border border-rose-200 shadow-sm space-y-3">
              <div class="flex items-center gap-2 text-xs font-bold text-rose-700">
                <i data-lucide="shield-alert" class="w-4 h-4"></i>
                <span>ข้อมูลส่วนตัวเฉพาะตอนออก PDF (ไม่บันทึกลง GitHub)</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block text-[11px] font-semibold text-slate-500 mb-1">เบอร์โทรศัพท์</label>
                  <input value="${escapeAttr(pdfDraft.privatePhone)}" oninput="pdfFieldUpdate('privatePhone', this.value)" placeholder="เช่น 094-xxx-xxxx"
                    class="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-slate-500 mb-1">LINE ID</label>
                  <input value="${escapeAttr(pdfDraft.privateLineId)}" oninput="pdfFieldUpdate('privateLineId', this.value)" placeholder="เช่น nadtasit2546"
                    class="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-slate-500 mb-1">เลขใบประกอบวิชาชีพฉบับเต็ม</label>
                  <input value="${escapeAttr(pdfDraft.privateFullLicense)}" oninput="pdfFieldUpdate('privateFullLicense', this.value)" placeholder="เช่น สธช. 35502"
                    class="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-slate-500 mb-1">รหัสติดตาม QR Code (?ref=)</label>
                  <input value="${escapeAttr(pdfDraft.refTag)}" oninput="pdfFieldUpdate('refTag', this.value)" placeholder="เช่น hosp-roiet หรือ ddc-69"
                    class="w-full min-h-[40px] px-3 rounded-xl border border-blue-300 bg-blue-50/40 font-mono text-xs" />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-[11px] font-semibold text-slate-500 mb-1">ที่อยู่ฉบับเต็ม (ถ้าต้องการแสดงใน PDF)</label>
                  <input value="${escapeAttr(pdfDraft.privateFullAddress)}" oninput="pdfFieldUpdate('privateFullAddress', this.value)" placeholder="บ้านเลขที่ / ตำบล / อำเภอ / จังหวัด"
                    class="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs" />
                </div>
              </div>
            </div>

            <!-- Custom Text Override for Target Job -->
            <div class="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-blue-800">✏️ แก้ไขข้อความเฉพาะฉบับพิมพ์ (ไม่กระทบหน้าเว็บหลัก)</span>
              </div>
              <div class="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span>💡 <b>คลิกแก้บนหน้ากระดาษได้เลย:</b> ข้อความที่คลิกแก้บนกระดาษจะถูกบันทึกรวมในไฟล์ <code>.json</code> ด้วย!</span>
                ${
                  pdfDraft.inlineEdits && Object.keys(pdfDraft.inlineEdits).length
                    ? `<button type="button" onclick="pdfClearInlineEdits()" class="shrink-0 px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-rose-600 font-bold text-[10px]">ล้างที่แก้ (${Object.keys(pdfDraft.inlineEdits).length})</button>`
                    : ''
                }
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label class="block text-[11px] font-semibold text-slate-500 mb-1">ชื่อ-นามสกุล</label>
                  <input value="${escapeAttr(pdfDraft.nameTh)}" oninput="pdfFieldUpdate('nameTh', this.value)"
                    class="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 text-xs" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-slate-500 mb-1">ชื่อภาษาอังกฤษ</label>
                  <input value="${escapeAttr(pdfDraft.nameEn)}" oninput="pdfFieldUpdate('nameEn', this.value)"
                    class="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 text-xs" />
                </div>
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-500 mb-1">ตำแหน่งที่สมัคร / คำบรรยายใต้ชื่อ</label>
                <input value="${escapeAttr(pdfDraft.targetRole)}" oninput="pdfFieldUpdate('targetRole', this.value)"
                  class="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-500 mb-1">เป้าหมายทางอาชีพ (ฉบับยื่นสมัคร)</label>
                <textarea rows="2" oninput="pdfFieldUpdate('objective', this.value)"
                  class="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs">${escapeAttr(pdfDraft.objective)}</textarea>
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-500 mb-1">หัวกระดาษด้านหลัง (หน้า 2)</label>
                <input value="${escapeAttr(pdfDraft.page2Title || '')}" oninput="pdfFieldUpdate('page2Title', this.value)"
                  class="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-500 mb-1">คติประจำใจ (ท้ายหน้า)</label>
                <input value="${escapeAttr(pdfDraft.mottoText || '')}" oninput="pdfFieldUpdate('mottoText', this.value)"
                  class="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-slate-500 mb-1">ข้อความความพร้อมปฏิบัติงาน (ท้ายหน้า)</label>
                <input value="${escapeAttr(pdfDraft.availabilityText || '')}" oninput="pdfFieldUpdate('availabilityText', this.value)"
                  class="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-300 text-xs" />
              </div>
            </div>

            <!-- Per-Section Page Assignment & Ordering (ซ่อน / หน้า 1 / หน้า 2) -->
            <div class="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3 text-xs">
              <div class="font-bold text-blue-800">ชุดจัดหน้า A4 หน้า-หลัง (บังคับไม่เกิน 2 หน้า A4)</div>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="pdfApplyPreset('shph-duplex')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold">🏥 A4 หน้า-หลัง (2 หน้า — ยื่น รพ.สต.)</button>
                <button type="button" onclick="pdfApplyPreset('compact-1page')" class="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold">📄 กระชับ 1 หน้า A4</button>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span class="font-semibold text-slate-600">ธีมสีหัวกระดาษ:</span>
                <div class="flex flex-wrap items-center gap-1">
                  ${[
                    ['ocean', 'ฟ้า-มิ้นต์'],
                    ['navy', 'กรมท่าทางการ'],
                    ['emerald', 'เขียวมรกต'],
                    ['indigo', 'ม่วง-คราม']
                  ]
                    .map(
                      ([val, lbl]) => `
                    <button type="button" onclick="pdfStyleUpdate('bannerTheme','${val}')"
                      class="px-2 py-1 rounded-lg text-[10px] font-bold border ${
                        (pdfDraft.bannerTheme || 'ocean') === val
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-300'
                      }">${lbl}</button>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <div class="flex items-center justify-between gap-1">
                  <span class="font-semibold text-slate-600 text-[11px]">ขอบกระดาษ:</span>
                  <div class="flex gap-1">
                    ${[
                      ['narrow', 'แคบ'],
                      ['normal', 'กลาง'],
                      ['wide', 'กว้าง']
                    ]
                      .map(
                        ([val, lbl]) => `
                      <button type="button" onclick="pdfStyleUpdate('pageMargin','${val}')"
                        class="px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                          (pdfDraft.pageMargin || 'normal') === val
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-600 border-slate-300'
                        }">${lbl}</button>
                    `
                      )
                      .join('')}
                  </div>
                </div>
                <div class="flex items-center justify-between gap-1">
                  <span class="font-semibold text-slate-600 text-[11px]">ช่องว่างหมวด:</span>
                  <div class="flex gap-1">
                    ${[
                      [5, 'แน่น'],
                      [8, 'ปกติ'],
                      [12, 'โปร่ง']
                    ]
                      .map(
                        ([val, lbl]) => `
                      <button type="button" onclick="pdfStyleUpdate('sectionGap',${val})"
                        class="px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                          Number(pdfDraft.sectionGap || 8) === val
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-600 border-slate-300'
                        }">${lbl}</button>
                    `
                      )
                      .join('')}
                  </div>
                </div>
                <div class="sm:col-span-2 flex items-center justify-between gap-2">
                  <span class="font-semibold text-slate-600 text-[11px]">ขนาดตัวอักษร (${pdfDraft.fontScale || 100}%):</span>
                  <input type="range" min="85" max="115" step="5" value="${pdfDraft.fontScale || 100}"
                    oninput="pdfStyleUpdate('fontScale', Number(this.value))" class="flex-1 accent-blue-600" />
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <label class="inline-flex items-center gap-2 font-bold text-emerald-700 cursor-pointer">
                  <input type="checkbox" ${pdfDraft.autoFit !== false ? 'checked' : ''} onchange="pdfFieldUpdate('autoFit', this.checked)" class="accent-emerald-600 w-4 h-4" />
                  <span>ย่ออัตโนมัติเฉพาะเมื่อล้นหน้า A4</span>
                </label>
                <div class="flex items-center gap-1">
                  ${[
                    ['normal', 'ปกติ'],
                    ['compact', 'กะทัดรัด'],
                    ['ultra', 'แน่น']
                  ]
                    .map(
                      ([val, lbl]) => `
                    <button type="button" onclick="pdfDraftDensity('${val}')"
                      class="px-2 py-1 rounded-lg text-[11px] font-bold border ${
                        (pdfDraft.density || 'compact') === val
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-300'
                      }">${lbl}</button>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <div class="pt-2 border-t border-slate-100 space-y-1.5">
                <div class="font-bold text-blue-800">เลือกหน้าและจัดลำดับแต่ละหมวด (ซ่อน / หน้า 1 / หน้า 2)</div>
                <div class="space-y-1.5">
                  ${(pdfDraft.sectionOrder || PDF_SECTION_DEFS.map((s) => s.id))
                    .map((secId) => {
                      const def = PDF_SECTION_DEFS.find((s) => s.id === secId);
                      if (!def) return '';
                      const curP = (pdfDraft.sectionPages && pdfDraft.sectionPages[secId]) || 0;
                      return `
                    <div class="flex items-center justify-between gap-1.5 p-1.5 rounded-xl border border-slate-200 bg-slate-50/70">
                      <div class="flex items-center gap-1 min-w-0">
                        <button type="button" onclick="pdfMoveSection('${secId}', -1)" class="w-5 h-6 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-slate-100 shrink-0" title="เลื่อนขึ้น">▲</button>
                        <button type="button" onclick="pdfMoveSection('${secId}', 1)" class="w-5 h-6 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-slate-100 shrink-0" title="เลื่อนลง">▼</button>
                        <span class="font-semibold text-slate-800 truncate pl-1">${def.label}</span>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        ${[
                          [0, 'ซ่อน', 'bg-slate-600 text-white border-slate-600'],
                          [1, 'หน้า 1', 'bg-emerald-600 text-white border-emerald-600'],
                          [2, 'หน้า 2', 'bg-blue-600 text-white border-blue-600']
                        ]
                          .map(
                            ([pVal, pLbl, activeCls]) => `
                          <button type="button" onclick="pdfSetSectionPage('${secId}', ${pVal})"
                            class="px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                              curP === pVal ? activeCls : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                            }">${pLbl}</button>
                        `
                          )
                          .join('')}
                      </div>
                    </div>
                  `;
                    })
                    .join('')}
                </div>
                <div class="flex flex-wrap gap-3 pt-1.5">
                  <label class="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-700">
                    <input type="checkbox" ${pdfDraft.includePillarPhotos ? 'checked' : ''} onchange="pdfFieldUpdate('includePillarPhotos', this.checked)" class="accent-emerald-600 w-3.5 h-3.5" />
                    <span>แสดงภาพ Canva ใน 4 มิติ</span>
                  </label>
                  <label class="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-700">
                    <input type="checkbox" ${pdfDraft.includeImpactInInno ? 'checked' : ''} onchange="pdfFieldUpdate('includeImpactInInno', this.checked)" class="accent-blue-600 w-3.5 h-3.5" />
                    <span>แสดงผลลัพธ์จริง (Impact)</span>
                  </label>
                </div>
              </div>

              ${
                Array.isArray(d.primaryCarePillars) && d.primaryCarePillars.length
                  ? `
                <div class="pt-2 border-t border-slate-100 space-y-1.5">
                  <div class="font-semibold text-emerald-700">เลือกมิติ รพ.สต. ที่จะแสดง (${(pdfDraft.enabledPillarIds || []).length}/${d.primaryCarePillars.length}):</div>
                  <div class="grid grid-cols-2 gap-1.5">
                    ${d.primaryCarePillars
                      .map(
                        (p) => `
                      <label class="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" ${(pdfDraft.enabledPillarIds || []).includes(p.id) ? 'checked' : ''}
                          onchange="pdfToggleListItem('enabledPillarIds', '${p.id}', this.checked)" class="accent-emerald-600 w-4 h-4 shrink-0" />
                        <span class="truncate">${p.pillar}</span>
                      </label>
                    `
                      )
                      .join('')}
                  </div>
                </div>
              `
                  : ''
              }

              <div class="pt-2 border-t border-slate-100 space-y-1.5">
                <div class="font-semibold text-slate-600">เลือกประสบการณ์การทำงานที่จะแสดง:</div>
                ${d.experience
                  .map(
                    (exp, i) => `
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" ${pdfDraft.enabledExpIds.includes(i) ? 'checked' : ''}
                      onchange="pdfToggleListItem('enabledExpIds', ${i}, this.checked)" class="accent-blue-600 w-4 h-4 shrink-0" />
                    <span class="truncate">${exp.organization} (${exp.period})</span>
                  </label>
                `
                  )
                  .join('')}
              </div>

              <div class="pt-2 border-t border-slate-100 space-y-1.5">
                <div class="font-semibold text-slate-600">เลือกนวัตกรรมที่จะแสดงใน PDF:</div>
                ${d.innovations
                  .map(
                    (it) => `
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" ${pdfDraft.enabledInnoIds.includes(it.id) ? 'checked' : ''}
                      onchange="pdfToggleListItem('enabledInnoIds', '${it.id}', this.checked)" class="accent-blue-600 w-4 h-4" />
                    <span class="truncate">${it.title}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>

              <div class="pt-2 border-t border-slate-100 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <span class="font-semibold text-slate-600">เลือกภาพกิจกรรมเด่นที่จะแสดง (${(pdfDraft.enabledActIds || []).length}/${(d.activities || []).length} ภาพ):</span>
                  <div class="flex items-center gap-1.5 text-[11px]">
                    <button type="button" onclick="pdfSelectAllActs('all')" class="text-blue-600 font-bold hover:underline">เลือกทั้งหมด</button>
                    <span class="text-slate-300">|</span>
                    <button type="button" onclick="pdfSelectAllActs('top4')" class="text-blue-600 font-semibold hover:underline">4 ภาพแรก</button>
                    <span class="text-slate-300">|</span>
                    <button type="button" onclick="pdfSelectAllActs('none')" class="text-rose-600 font-semibold hover:underline">ล้าง</button>
                  </div>
                </div>
                <div class="max-h-36 overflow-y-auto pr-1 space-y-1.5 border border-slate-100 rounded-xl p-2 bg-slate-50/70">
                  ${(d.activities || [])
                    .map(
                      (a) => `
                    <label class="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" ${(pdfDraft.enabledActIds || []).includes(a.id) ? 'checked' : ''}
                        onchange="pdfToggleListItem('enabledActIds', '${a.id}', this.checked)" class="accent-amber-600 w-4 h-4 shrink-0" />
                      <span class="truncate">${a.title}</span>
                    </label>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <div class="pt-2 border-t border-slate-100 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <span class="font-semibold text-slate-600">เลือกภาพหลักฐานสำคัญ (${(pdfDraft.enabledCertIds || []).length}/${d.certificates.length} ใบ — เลือกมากกว่า 8 ใบได้):</span>
                  <div class="flex items-center gap-1.5 text-[11px]">
                    <button type="button" onclick="pdfSelectAllCerts('all')" class="text-blue-600 font-bold hover:underline">เลือกทั้งหมด</button>
                    <span class="text-slate-300">|</span>
                    <button type="button" onclick="pdfSelectAllCerts('top8')" class="text-blue-600 font-semibold hover:underline">8 ใบเด่น</button>
                    <span class="text-slate-300">|</span>
                    <button type="button" onclick="pdfSelectAllCerts('none')" class="text-rose-600 font-semibold hover:underline">ล้าง</button>
                  </div>
                </div>
                <div class="max-h-44 overflow-y-auto pr-1 space-y-1.5 border border-slate-100 rounded-xl p-2 bg-slate-50/70">
                  ${d.certificates
                    .map(
                      (c) => `
                    <label class="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" ${(pdfDraft.enabledCertIds || []).includes(c.id) ? 'checked' : ''}
                        onchange="pdfToggleListItem('enabledCertIds', '${c.id}', this.checked)" class="accent-blue-600 w-4 h-4 shrink-0" />
                      <span class="truncate">${c.title}</span>
                    </label>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </div>
          </div>

          <!-- Right: Live A4 Preview Sheet (Also the Print Root) -->
          <div class="xl:col-span-7">
            <div class="no-print flex items-center justify-between mb-2 text-xs text-slate-500">
              <span class="font-bold text-slate-700">ตัวอย่างเอกสารก่อนพิมพ์ (Live A4 Vector Preview)</span>
              <span>แนะนำติ๊ก "Background graphics" ตอนบันทึก PDF</span>
            </div>
            <div id="pdf-print-root" class="a4-preview-paper">
              ${buildPdfPreviewHtml()}
            </div>
          </div>
        </div>
      `;
    } else if (cmsTab === 'layout') {
      const u = d.ui;
      if (!Array.isArray(u.certCategories)) u.certCategories = [];
      body.innerHTML = `
        <div class="space-y-5">
          <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
            <h4 class="text-sm font-bold text-blue-800">ส่วนหัว (Header &amp; เมนู 5 หมวด)</h4>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${fieldInput('อักษรย่อโลโก้', u.brandInitials || 'NS', `PORTFOLIO_DATA['${cmsLang}'].ui.brandInitials`)}
              ${fieldInput('ชื่อแบรนด์หัวเว็บ', u.brandName || 'Nadtasit.PH', `PORTFOLIO_DATA['${cmsLang}'].ui.brandName`)}
              ${fieldInput('คำบรรยายใต้แบรนด์', u.brandSub, `PORTFOLIO_DATA['${cmsLang}'].ui.brandSub`)}
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
              ${fieldInput('เมนู 1', u.nav.about, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.about`)}
              ${fieldInput('เมนู 2', u.nav.innovations, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.innovations`)}
              ${fieldInput('เมนู 3', u.nav.experience, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.experience`)}
              ${fieldInput('เมนู 4', u.nav.certificates, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.certificates`)}
              ${fieldInput('เมนู 5', u.nav.contact, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.contact`)}
            </div>
          </div>

          <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
            <h4 class="text-sm font-bold text-blue-800">ป้ายและปุ่มหน้าแรก (Hero) &amp; หัวข้อทุกหมวด</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${fieldInput('คำนำหน้าใบประกอบวิชาชีพ', u.hero.licensePrefix, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.licensePrefix`)}
              ${fieldInput('ป้ายระดับการศึกษา', u.hero.gradBadge, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.gradBadge`)}
              ${fieldInput('หัวข้อเป้าหมายทางอาชีพ', u.hero.objectiveLabel || '', `PORTFOLIO_DATA['${cmsLang}'].ui.hero.objectiveLabel`)}
              ${fieldInput('ปุ่มหลัก (Primary CTA)', u.hero.ctaInno, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.ctaInno`)}
              ${fieldInput('ปุ่มรอง 1 (Live Demo)', u.hero.ctaDemo, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.ctaDemo`)}
              ${fieldInput('ปุ่มรอง 2 (ติดต่อ)', u.hero.ctaContact || '', `PORTFOLIO_DATA['${cmsLang}'].ui.hero.ctaContact`)}
              ${fieldInput('หัวข้อหมวดนวัตกรรม', u.sections.innoTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.innoTitle`)}
              ${fieldInput('คำอธิบายหมวดนวัตกรรม', u.sections.innoDesc, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.innoDesc`)}
              ${fieldInput('หัวข้อหมวดตีพิมพ์ & SRRT', u.sections.pubTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.pubTitle`)}
              ${fieldInput('หัวข้อหมวดประสบการณ์/การศึกษา/ทักษะ', u.sections.careerTitle || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.careerTitle`)}
              ${fieldInput('หัวข้อย่อย: ประสบการณ์ทำงาน', u.sections.expTitle || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.expTitle`)}
              ${fieldInput('หัวข้อย่อย: ประวัติการศึกษา', u.sections.eduTitle || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.eduTitle`)}
              ${fieldInput('หัวข้อย่อย: ทักษะความสามารถ', u.sections.skillsTitle || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.skillsTitle`)}
              ${fieldInput('หัวข้อหมวดกิจกรรมเด่น', u.sections.actTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.actTitle`)}
              ${fieldInput('คำอธิบายหมวดกิจกรรมเด่น', u.sections.actDesc || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.actDesc`)}
              ${fieldInput('หัวข้อหมวดเกียรติบัตร', u.sections.certTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.certTitle`)}
              ${fieldInput('คำอธิบายหมวดเกียรติบัตร', u.sections.certDesc || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.certDesc`)}
              ${fieldInput('หมายเหตุท้ายเกียรติบัตร', u.sections.certFootnote || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.certFootnote`)}
              ${fieldInput('ป้ายกล่องติดต่อ', u.sections.contactBadge, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.contactBadge`)}
              ${fieldInput('ข้อความปุ่มส่งอีเมลโดยตรง', u.sections.sendEmailDirect || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.sendEmailDirect`)}
              ${fieldInput('หัวข้อ QR Code', u.sections.qrTitle || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.qrTitle`)}
              ${fieldInput('ข้อความใต้ QR Code', u.sections.qrSub, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.qrSub`)}
              ${fieldInput('ข้อความส่วนล่าง (Footer ซ้าย)', u.sections.footerLeft, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.footerLeft`)}
              ${fieldInput('ข้อความส่วนล่างขวา (เว้นว่างได้)', u.sections.footerRight || '', `PORTFOLIO_DATA['${cmsLang}'].ui.sections.footerRight`)}
            </div>
          </div>

          <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-blue-800">หมวดหมู่ปุ่มกรองเกียรติบัตร (${u.certCategories.length} หมวด)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].ui.certCategories.push({id:'cat-'+Date.now().toString(36),label:'หมวดใหม่'}); renderCmsBody()"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มหมวดหมู่กรอง</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${u.certCategories
                .map(
                  (cat, idx) => `
                <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center gap-2">
                  <input value="${escapeAttr(cat.id)}" oninput="PORTFOLIO_DATA['${cmsLang}'].ui.certCategories[${idx}].id=this.value" placeholder="รหัสหมวด (id)"
                    class="w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs" />
                  <input value="${escapeAttr(cat.label)}" oninput="PORTFOLIO_DATA['${cmsLang}'].ui.certCategories[${idx}].label=this.value" placeholder="ชื่อปุ่มที่แสดง"
                    class="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" />
                  ${
                    cat.id === 'all'
                      ? '<span class="text-[10px] font-bold text-slate-400 px-1.5">หลัก</span>'
                      : `<button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].ui.certCategories.splice(${idx},1); renderCmsBody()" class="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold shrink-0">ลบ</button>`
                  }
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    } else if (cmsTab === 'profile') {
      if (!Array.isArray(d.profile.personal)) d.profile.personal = [];
      body.innerHTML = `
        <div class="p-5 rounded-2xl bg-white border border-slate-200 space-y-5">
          <div class="flex flex-wrap items-center gap-4 p-4 rounded-2xl border border-slate-200 bg-slate-50">
            <img src="${previewSrc(d.profile.photo)}" alt="Profile" class="w-20 h-24 rounded-xl object-cover border bg-white" />
            <div class="space-y-2 flex-1 min-w-[200px]">
              <div class="text-xs font-bold text-slate-700">รูปโปรไฟล์ทางการ (${escapeAttr(d.profile.photo)})</div>
              <input type="file" accept="image/*" data-prefix="profile"
                onchange="cmsHandleImageUpload(this, (p) => { PORTFOLIO_DATA.th.profile.photo = p; PORTFOLIO_DATA.en.profile.photo = p; })"
                class="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-blue-600 file:text-white file:font-semibold" />
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${fieldInput('ชื่อ-นามสกุล', d.profile.nameTh, `PORTFOLIO_DATA['${cmsLang}'].profile.nameTh`)}
            ${fieldInput('ชื่อภาษาอังกฤษ', d.profile.nameEn, `PORTFOLIO_DATA['${cmsLang}'].profile.nameEn`)}
            ${fieldInput('ตำแหน่ง', d.profile.role, `PORTFOLIO_DATA['${cmsLang}'].profile.role`)}
            ${fieldInput('หน่วยงาน', d.profile.subtitle, `PORTFOLIO_DATA['${cmsLang}'].profile.subtitle`)}
            ${fieldInput('เลขใบประกอบวิชาชีพ (แบบปิดบังสำหรับหน้าสาธารณะ เช่น สธช. 355xx)', d.profile.license.number, `PORTFOLIO_DATA['${cmsLang}'].profile.license.number`)}
            ${fieldInput('อีเมลสาธารณะ (PDPA-Safe)', d.profile.contact.email, `PORTFOLIO_DATA['${cmsLang}'].profile.contact.email`)}
            ${fieldInput('คติประจำใจ', d.profile.motto, `PORTFOLIO_DATA['${cmsLang}'].profile.motto`, 'md:col-span-2')}
            ${fieldTextarea('เป้าหมายทางอาชีพ', d.profile.careerObjective, `PORTFOLIO_DATA['${cmsLang}'].profile.careerObjective`, 'md:col-span-2')}
          </div>

          <!-- Personal Public Info (+/-) -->
          <div class="space-y-3 pt-3 border-t border-slate-200">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-slate-900">ข้อมูลส่วนตัวสาธารณะใต้รูปโปรไฟล์ (${d.profile.personal.length} รายการ)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].profile.personal.push({label:'หัวข้อใหม่',value:'รายละเอียด',icon:'info'}); renderCmsBody()"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มข้อมูลส่วนตัว</button>
            </div>
            <div class="space-y-2">
              ${d.profile.personal
                .map(
                  (item, idx) => `
                <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input value="${escapeAttr(item.label)}" oninput="PORTFOLIO_DATA['${cmsLang}'].profile.personal[${idx}].label=this.value" placeholder="หัวข้อ (เช่น ที่อยู่ปัจจุบัน)"
                    class="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold" />
                  <input value="${escapeAttr(item.value)}" oninput="PORTFOLIO_DATA['${cmsLang}'].profile.personal[${idx}].value=this.value" placeholder="รายละเอียด"
                    class="sm:col-span-6 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" />
                  <input value="${escapeAttr(item.icon || 'info')}" oninput="PORTFOLIO_DATA['${cmsLang}'].profile.personal[${idx}].icon=this.value" placeholder="ไอคอน (เช่น map-pin)"
                    class="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs" />
                  <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].profile.personal.splice(${idx},1); renderCmsBody()"
                    class="sm:col-span-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold">ลบ</button>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="space-y-3 pt-3 border-t border-slate-200">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-slate-900">กล่องตัวเลขผลงานเด่น (${d.highlights.length} ช่อง)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].highlights.push({value:'NEW',label:'หัวข้อใหม่',sub:'คำอธิบายสั้น',accent:'sky'}); renderCmsBody()"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มกล่องตัวเลข</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${d.highlights
                .map(
                  (h, idx) => `
                <div class="p-3 rounded-xl border border-slate-200 space-y-2">
                  <div class="flex justify-between">
                    <span class="text-[11px] font-bold text-blue-700">ช่องที่ ${idx + 1}</span>
                    <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].highlights.splice(${idx},1); renderCmsBody()" class="text-xs text-rose-600 font-bold">ลบ</button>
                  </div>
                  <input value="${escapeAttr(h.value)}" oninput="PORTFOLIO_DATA['${cmsLang}'].highlights[${idx}].value=this.value" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold" />
                  <input value="${escapeAttr(h.label)}" oninput="PORTFOLIO_DATA['${cmsLang}'].highlights[${idx}].label=this.value" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
                  <input value="${escapeAttr(h.sub)}" oninput="PORTFOLIO_DATA['${cmsLang}'].highlights[${idx}].sub=this.value" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    } else if (cmsTab === 'innovations') {
      body.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h4 class="text-sm font-bold text-slate-900">จัดการผลงานนวัตกรรมและ Impact Metrics (${d.innovations.length} รายการ)</h4>
          <button type="button" onclick="cmsAddInnovation()" class="min-h-[40px] px-4 rounded-xl bg-blue-600 text-white text-xs font-bold">+ เพิ่มผลงานนวัตกรรมใหม่</button>
        </div>
        <div class="space-y-4">
          ${d.innovations
            .map((item, idx) => {
              if (!Array.isArray(item.features)) item.features = [];
              if (!Array.isArray(item.techStack)) item.techStack = [];
              if (!Array.isArray(item.images)) item.images = [];
              return `
            <div class="p-5 rounded-2xl bg-white border border-slate-200 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-sm font-bold text-blue-800">#${idx + 1} ${escapeAttr(item.title)}</span>
                <div class="flex items-center gap-1.5">
                  <button type="button" onclick="cmsMoveItem('innovations',${idx},-1)" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold" title="เลื่อนขึ้น">▲</button>
                  <button type="button" onclick="cmsMoveItem('innovations',${idx},1)" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold" title="เลื่อนลง">▼</button>
                  <button type="button" onclick="if(confirm('ยืนยันการลบผลงานนี้?')){PORTFOLIO_DATA['${cmsLang}'].innovations.splice(${idx},1); renderCmsBody();}" class="px-3 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold">ลบผลงาน</button>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                ${fieldInput('ชื่อผลงาน', item.title, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].title`)}
                ${fieldInput('ป้ายกำกับ (Badge)', item.badge, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].badge`)}
                ${fieldInput('คำบรรยายรอง', item.subtitle, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].subtitle`)}
                ${fieldInput('หมวดหมู่ (Category)', item.category || '', `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].category`)}
                ${fieldInput('ลิงก์ระบบจริง (demoUrl)', item.demoUrl || '', `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].demoUrl`)}
                <div class="flex items-end pb-1">
                  <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input type="checkbox" ${item.hasLiveDemo ? 'checked' : ''} onchange="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].hasLiveDemo=this.checked" class="w-4 h-4 accent-blue-600" />
                    <span>เปิดปุ่มทดลองใช้งาน (Live Demo)</span>
                  </label>
                </div>
                ${fieldTextarea('คำอธิบายผลงาน', item.summary, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].summary`, 'sm:col-span-2')}
              </div>

              <!-- Impact Metrics (+/-) -->
              ${
                item.impactMetrics
                  ? `
                <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-blue-800">กล่องผลลัพธ์เชิงตัวเลข (Impact Metrics)</span>
                    <button type="button" onclick="delete PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].impactMetrics; renderCmsBody()" class="text-xs text-rose-600 font-bold">ลบกล่อง Impact</button>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    ${fieldInput('สถานะ/พื้นที่ใช้งานจริง', item.impactMetrics.status || '', `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].impactMetrics.status`)}
                    ${fieldInput('ปัญหาที่แก้ไข', item.impactMetrics.problem || '', `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].impactMetrics.problem`)}
                    ${fieldInput('ผลลัพธ์เชิงตัวเลข (Impact)', item.impactMetrics.result || '', `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].impactMetrics.result`)}
                  </div>
                </div>
              `
                  : `<button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].impactMetrics={status:'',problem:'',result:''}; renderCmsBody()"
                      class="px-3 py-1.5 rounded-xl border border-dashed border-blue-400 text-blue-700 bg-blue-50/40 text-xs font-bold">+ เพิ่มกล่อง Impact Metrics</button>`
              }

              <!-- Features (+/-) -->
              <div class="space-y-2 pt-2 border-t border-slate-100">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-700">จุดเด่น / ฟีเจอร์หลัก (${item.features.length} ข้อ)</span>
                  <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].features.push('จุดเด่นข้อใหม่'); renderCmsBody()"
                    class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">+ เพิ่มจุดเด่น</button>
                </div>
                <div class="space-y-1.5">
                  ${item.features
                    .map(
                      (f, fIdx) => `
                    <div class="flex items-center gap-2">
                      <input value="${escapeAttr(f)}" oninput="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].features[${fIdx}]=this.value"
                        class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs" />
                      <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].features.splice(${fIdx},1); renderCmsBody()"
                        class="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold shrink-0">ลบ</button>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <!-- Tech Stack Tags (+/-) -->
              <div class="space-y-2 pt-2 border-t border-slate-100">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-700">แท็กเทคโนโลยี / เครื่องมือ (${item.techStack.length} แท็ก)</span>
                  <button type="button" onclick="const v=prompt('ชื่อเทคโนโลยี / เครื่องมือ:'); if(v&&v.trim()){PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].techStack.push(v.trim()); renderCmsBody();}"
                    class="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 text-xs font-bold border border-sky-200">+ เพิ่มแท็ก</button>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  ${item.techStack
                    .map(
                      (tag, tIdx) => `
                    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">
                      <span>${escapeAttr(tag)}</span>
                      <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].techStack.splice(${tIdx},1); renderCmsBody()" class="text-rose-500 hover:text-rose-700 font-bold">×</button>
                    </span>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <!-- Images (+/-) -->
              <div class="space-y-2 pt-2 border-t border-slate-100">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-700">รูปภาพประกอบผลงาน (${item.images.length} รูป)</span>
                  <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].images.push({src:'assets/placeholder.jpg',caption:'ภาพประกอบใหม่'}); renderCmsBody()"
                    class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">+ เพิ่มรูปภาพ</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  ${item.images
                    .map(
                      (img, imgIdx) => `
                    <div class="p-2.5 rounded-xl border border-slate-200 space-y-2">
                      <div class="flex items-center justify-between">
                        <span class="text-[11px] font-bold text-slate-500">รูปที่ ${imgIdx + 1}</span>
                        <button type="button" onclick="if(confirm('ลบรูปภาพนี้?')){PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].images.splice(${imgIdx},1); renderCmsBody();}" class="text-[11px] text-rose-600 font-bold">ลบรูป</button>
                      </div>
                      <div class="flex items-center gap-2">
                        <img src="${previewSrc(img.src)}" class="w-16 h-12 rounded-lg object-contain bg-slate-100 border shrink-0" />
                        <input value="${escapeAttr(img.caption)}" oninput="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].images[${imgIdx}].caption=this.value" placeholder="คำบรรยายภาพ" class="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs" />
                      </div>
                      <input type="file" accept="image/*" data-prefix="inno-${idx}"
                        onchange="cmsHandleImageUpload(this, (p) => cmsSetSyncedMedia('inno', ${idx}, ${imgIdx}, p))"
                        class="text-[11px] w-full file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white" />
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </div>
          `;
            })
            .join('')}
        </div>
      `;
    } else if (cmsTab === 'publication') {
      if (!Array.isArray(d.publication.fieldPhotos)) d.publication.fieldPhotos = [];
      body.innerHTML = `
        <div class="p-5 rounded-2xl bg-white border border-slate-200 space-y-4">
          ${fieldInput('ป้ายกำกับผลงานตีพิมพ์', d.publication.badge, `PORTFOLIO_DATA['${cmsLang}'].publication.badge`)}
          ${fieldTextarea('ชื่อบทความวิชาการ', d.publication.title, `PORTFOLIO_DATA['${cmsLang}'].publication.title`)}
          ${fieldInput('ชื่อวารสาร / หน่วยงาน', d.publication.journal, `PORTFOLIO_DATA['${cmsLang}'].publication.journal`)}
          ${fieldTextarea('สรุปภารกิจ SRRT และภาคสนาม', d.publication.fieldworkSummary, `PORTFOLIO_DATA['${cmsLang}'].publication.fieldworkSummary`)}
          <div class="pt-3 border-t border-slate-200 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-slate-900">ภาพประกอบการลงพื้นที่ภาคสนาม (${d.publication.fieldPhotos.length} ภาพ)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].publication.fieldPhotos.push({src:'assets/placeholder.jpg',caption:'ภาพปฏิบัติงานภาคสนามใหม่'}); renderCmsBody()"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มภาพภาคสนาม</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${d.publication.fieldPhotos
                .map(
                  (p, idx) => `
                <div class="p-3 rounded-xl border border-slate-200 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-blue-700">ภาพที่ ${idx + 1}</span>
                    <button type="button" onclick="if(confirm('ลบภาพนี้?')){PORTFOLIO_DATA['${cmsLang}'].publication.fieldPhotos.splice(${idx},1); renderCmsBody();}" class="text-xs text-rose-600 font-bold">ลบภาพ</button>
                  </div>
                  <img src="${previewSrc(p.src)}" class="w-full h-28 rounded-lg object-contain bg-slate-100 border" />
                  <input value="${escapeAttr(p.caption)}" oninput="PORTFOLIO_DATA['${cmsLang}'].publication.fieldPhotos[${idx}].caption=this.value" placeholder="คำบรรยายภาพ" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
                  <input type="file" accept="image/*" data-prefix="field"
                    onchange="cmsHandleImageUpload(this, (path) => cmsSetSyncedMedia('field', ${idx}, 0, path))"
                    class="text-[11px] w-full file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white" />
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    } else if (cmsTab === 'career') {
      if (!Array.isArray(d.education)) d.education = [];
      body.innerHTML = `
        <div class="space-y-6">
          <!-- 1. Work Experience (+/- & Duties +/- & Org Logo) -->
          <div class="p-5 rounded-2xl bg-white border border-slate-200 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-blue-800">ประสบการณ์การทำงาน (${d.experience.length} แห่ง)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].experience.unshift({period:'2569',role:'ตำแหน่งใหม่',organization:'หน่วยงาน',department:'กลุ่มงาน',current:false,logo:'',duties:['รายละเอียดหน้าที่ความรับผิดชอบ']}); renderCmsBody()"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มประสบการณ์</button>
            </div>
            ${d.experience
              .map((exp, idx) => {
                if (!Array.isArray(exp.duties)) exp.duties = [];
                return `
              <div class="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-bold text-blue-700">#${idx + 1} ${escapeAttr(exp.organization)}</span>
                  <div class="flex items-center gap-2">
                    <label class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                      <input type="checkbox" ${exp.current ? 'checked' : ''} onchange="PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].current=this.checked" class="w-4 h-4 accent-emerald-600" />
                      <span>งานปัจจุบัน</span>
                    </label>
                    <button type="button" onclick="if(confirm('ลบประสบการณ์นี้?')){PORTFOLIO_DATA['${cmsLang}'].experience.splice(${idx},1); renderCmsBody();}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold">ลบ</button>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200">
                  ${exp.logo ? `<img src="${previewSrc(exp.logo)}" class="w-12 h-12 rounded-xl object-contain border p-1 bg-white shrink-0" />` : '<div class="w-12 h-12 rounded-xl bg-slate-100 border flex items-center justify-center text-[10px] text-slate-400 shrink-0">ไม่มีโลโก้</div>'}
                  <div class="flex-1 min-w-[180px] space-y-1">
                    <div class="text-[11px] font-bold text-slate-600">โลโก้หน่วยงาน (${escapeAttr(exp.logo || 'ยังไม่ระบุ')})</div>
                    <input type="file" accept="image/*" data-prefix="logo-org"
                      onchange="cmsHandleImageUpload(this, (p) => cmsSetSyncedMedia('expLogo', ${idx}, 0, p))"
                      class="text-[11px] w-full file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white" />
                  </div>
                  ${exp.logo ? `<button type="button" onclick="cmsSetSyncedMedia('expLogo', ${idx}, 0, ''); renderCmsBody()" class="text-xs text-rose-600 font-bold">ลบโลโก้</button>` : ''}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  ${fieldInput('ตำแหน่ง', exp.role, `PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].role`)}
                  ${fieldInput('ช่วงเวลา', exp.period, `PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].period`)}
                  ${fieldInput('หน่วยงาน', exp.organization, `PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].organization`)}
                  ${fieldInput('กลุ่มงาน / แผนก', exp.department, `PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].department`)}
                </div>
                <div class="space-y-1.5 pt-2 border-t border-slate-200/70">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-slate-700">หน้าที่ความรับผิดชอบ (${exp.duties.length} ข้อ)</span>
                    <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].duties.push('รายละเอียดหน้าที่ใหม่'); renderCmsBody()"
                      class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">+ เพิ่มหน้าที่</button>
                  </div>
                  ${exp.duties
                    .map(
                      (duty, dIdx) => `
                    <div class="flex items-center gap-2">
                      <input value="${escapeAttr(duty)}" oninput="PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].duties[${dIdx}]=this.value"
                        class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs" />
                      <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].duties.splice(${dIdx},1); renderCmsBody()"
                        class="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold shrink-0">ลบ</button>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>
            `;
              })
              .join('')}
          </div>

          <!-- 2. Education (+/- & Institution Logos +/-) -->
          <div class="p-5 rounded-2xl bg-white border border-slate-200 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-purple-800">ประวัติการศึกษา (${d.education.length} ระดับ)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].education.unshift({period:'2569',degree:'ระดับการศึกษาใหม่',institution:'ชื่อสถานศึกษา',detail:'',current:false,theme:'blue',logos:[]}); renderCmsBody()"
                class="px-3 py-1.5 rounded-xl bg-purple-600 text-white text-xs font-semibold">+ เพิ่มประวัติการศึกษา</button>
            </div>
            ${d.education
              .map((edu, idx) => {
                if (!Array.isArray(edu.logos)) edu.logos = [];
                return `
              <div class="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-bold text-purple-700">#${idx + 1} ${escapeAttr(edu.degree)}</span>
                  <div class="flex items-center gap-2">
                    <label class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                      <input type="checkbox" ${edu.current ? 'checked' : ''} onchange="PORTFOLIO_DATA['${cmsLang}'].education[${idx}].current=this.checked" class="w-4 h-4 accent-blue-600" />
                      <span>กำลังศึกษา</span>
                    </label>
                    <button type="button" onclick="if(confirm('ลบประวัติการศึกษานี้?')){PORTFOLIO_DATA['${cmsLang}'].education.splice(${idx},1); renderCmsBody();}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold">ลบ</button>
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  ${fieldInput('วุฒิการศึกษา / ระดับชั้น', edu.degree, `PORTFOLIO_DATA['${cmsLang}'].education[${idx}].degree`)}
                  ${fieldInput('ช่วงปีการศึกษา', edu.period, `PORTFOLIO_DATA['${cmsLang}'].education[${idx}].period`)}
                  ${fieldInput('ชื่อสถานศึกษา', edu.institution, `PORTFOLIO_DATA['${cmsLang}'].education[${idx}].institution`)}
                  ${fieldInput('รายละเอียดเพิ่มเติม / เกรดเฉลี่ย (GPAX)', edu.detail || '', `PORTFOLIO_DATA['${cmsLang}'].education[${idx}].detail`)}
                </div>
                <div class="space-y-2 pt-2 border-t border-slate-200/70">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-slate-700">โลโก้สถานศึกษา (${edu.logos.length} ตรา)</span>
                    <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].education[${idx}].logos.push({src:'',alt:'โลโก้สถานศึกษา'}); renderCmsBody()"
                      class="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 text-xs font-bold border border-purple-200">+ เพิ่มโลโก้</button>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${edu.logos
                      .map(
                        (lg, lIdx) => `
                      <div class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <div class="flex items-center gap-2">
                          ${lg.src ? `<img src="${previewSrc(lg.src)}" class="w-10 h-10 rounded-lg object-contain border p-0.5 shrink-0" />` : '<div class="w-10 h-10 rounded-lg bg-slate-100 border shrink-0"></div>'}
                          <input value="${escapeAttr(lg.alt || '')}" oninput="PORTFOLIO_DATA['${cmsLang}'].education[${idx}].logos[${lIdx}].alt=this.value" placeholder="ชื่อสถาบัน" class="flex-1 min-w-0 px-2 py-1 rounded-lg border border-slate-300 text-xs" />
                          <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].education[${idx}].logos.splice(${lIdx},1); renderCmsBody()" class="text-xs text-rose-600 font-bold shrink-0">ลบ</button>
                        </div>
                        <input type="file" accept="image/*" data-prefix="logo-edu"
                          onchange="cmsHandleImageUpload(this, (p) => cmsSetSyncedMedia('eduLogo', ${idx}, ${lIdx}, p))"
                          class="text-[11px] w-full file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-purple-600 file:text-white" />
                      </div>
                    `
                      )
                      .join('')}
                  </div>
                </div>
              </div>
            `;
              })
              .join('')}
          </div>

          <!-- 3. Skills (+/- & Sub-Skill Tags +/-) -->
          <div class="p-5 rounded-2xl bg-white border border-slate-200 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-emerald-800">ทักษะความสามารถ (${d.skills.length} หมวด)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].skills.push({title:'หมวดทักษะใหม่',icon:'sparkles',tags:['ทักษะ 1'],desc:'คำอธิบาย'}); renderCmsBody()"
                class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold">+ เพิ่มหมวดทักษะ</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${d.skills
                .map((sk, idx) => {
                  if (!Array.isArray(sk.tags)) sk.tags = [];
                  return `
                <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2.5">
                  <div class="flex justify-between">
                    <span class="text-xs font-bold text-emerald-700">หมวดที่ ${idx + 1}</span>
                    <button type="button" onclick="if(confirm('ลบหมวดทักษะนี้?')){PORTFOLIO_DATA['${cmsLang}'].skills.splice(${idx},1); renderCmsBody();}" class="text-xs text-rose-600 font-bold">ลบหมวด</button>
                  </div>
                  ${fieldInput('ชื่อหมวดทักษะ', sk.title, `PORTFOLIO_DATA['${cmsLang}'].skills[${idx}].title`)}
                  ${fieldTextarea('คำอธิบาย', sk.desc, `PORTFOLIO_DATA['${cmsLang}'].skills[${idx}].desc`)}
                  <div class="space-y-1.5 pt-1">
                    <div class="flex items-center justify-between">
                      <span class="text-[11px] font-bold text-slate-600">ทักษะย่อย (${sk.tags.length} แท็ก)</span>
                      <button type="button" onclick="const v=prompt('ชื่อทักษะย่อยใหม่:'); if(v&&v.trim()){PORTFOLIO_DATA['${cmsLang}'].skills[${idx}].tags.push(v.trim()); renderCmsBody();}"
                        class="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">+ เพิ่มทักษะย่อย</button>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      ${sk.tags
                        .map(
                          (tag, tIdx) => `
                        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                          <span>${escapeAttr(tag)}</span>
                          <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].skills[${idx}].tags.splice(${tIdx},1); renderCmsBody()" class="text-rose-500 hover:text-rose-700 font-bold">×</button>
                        </span>
                      `
                        )
                        .join('')}
                    </div>
                  </div>
                </div>
              `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;
    } else if (cmsTab === 'pillars') {
      if (!Array.isArray(d.primaryCarePillars)) d.primaryCarePillars = [];
      body.innerHTML = `
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-sm font-bold text-emerald-800">จัดการผลงานสาธารณสุขปฐมภูมิ 4 มิติ รพ.สต. (${d.primaryCarePillars.length} มิติ)</h4>
            <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars.push({id:'pillar-'+Date.now().toString(36),number:String(PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars.length+1).padStart(2,'0'),pillar:'มิติใหม่',subtitle:'Primary Care',color:'emerald',icon:'heart-pulse',place:'รพ.สต.',image:'assets/pillar-promotion.jpg',items:['รายละเอียดผลงานข้อที่ 1']}); renderCmsBody()"
              class="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold">+ เพิ่มมิติใหม่</button>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            ${d.primaryCarePillars
              .map((p, idx) => {
                if (!Array.isArray(p.items)) p.items = [];
                const pImgs = cmsEnsureGallery(p);
                return `
              <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-emerald-700">#${idx + 1} ${escapeAttr(p.pillar)}</span>
                  <div class="flex items-center gap-1.5">
                    <button type="button" onclick="cmsMoveItem('primaryCarePillars',${idx},-1)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold">▲</button>
                    <button type="button" onclick="cmsMoveItem('primaryCarePillars',${idx},1)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold">▼</button>
                    <button type="button" onclick="if(confirm('ลบมิตินี้?')){PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars.splice(${idx},1); renderCmsBody();}" class="px-2.5 py-0.5 rounded bg-rose-50 text-xs text-rose-600 font-bold">ลบ</button>
                  </div>
                </div>
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold text-slate-700">อัลบั้มรูปภาพ (${pImgs.length} รูป • รูปแรกคือภาพปก)</span>
                    <label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer">
                      <span>+ เพิ่มรูป (เลือกได้หลายรูป)</span>
                      <input type="file" accept="image/*" multiple onchange="cmsAddGalleryPhotos(this, 'primaryCarePillars', ${idx}, 'pillar')" class="hidden" />
                    </label>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${pImgs
                      .map(
                        (im, imgIdx) => `
                      <div class="p-2 rounded-lg bg-white border border-slate-200 space-y-1.5">
                        <div class="flex items-center gap-2">
                          <img src="${previewSrc(im.src)}" class="w-12 h-12 rounded-md object-cover bg-slate-100 border shrink-0" />
                          <div class="flex-1 min-w-0 space-y-1">
                            <div class="flex items-center justify-between gap-1">
                              <span class="text-[10px] font-bold ${imgIdx === 0 ? 'text-emerald-700' : 'text-slate-500'}">${imgIdx === 0 ? '★ ภาพปก' : `รูปที่ ${imgIdx + 1}`}</span>
                              <div class="flex items-center gap-1">
                                ${imgIdx > 0 ? `<button type="button" onclick="cmsSetGalleryCover('primaryCarePillars', ${idx}, ${imgIdx})" class="text-[10px] text-blue-600 font-bold hover:underline">ตั้งเป็นปก</button>` : ''}
                                <button type="button" onclick="cmsRemoveGalleryPhoto('primaryCarePillars', ${idx}, ${imgIdx})" class="text-[10px] text-rose-600 font-bold">ลบ</button>
                              </div>
                            </div>
                            <input value="${escapeAttr(im.caption || '')}" oninput="PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars[${idx}].images[${imgIdx}].caption=this.value" placeholder="คำบรรยายภาพ (ไม่บังคับ)"
                              class="w-full px-2 py-1 rounded border border-slate-300 text-[11px]" />
                          </div>
                        </div>
                      </div>
                    `
                      )
                      .join('')}
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  ${fieldInput('ชื่อมิติ (เช่น ส่งเสริมสุขภาพ)', p.pillar, `PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars[${idx}].pillar`)}
                  ${fieldInput('คำบรรยายรอง (EN/TH)', p.subtitle || '', `PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars[${idx}].subtitle`)}
                </div>
                ${fieldInput('หน่วยงาน / พื้นที่ปฏิบัติงาน', p.place || '', `PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars[${idx}].place`)}
                <div class="space-y-1.5 pt-2 border-t border-slate-100">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-slate-700">รายการผลงานย่อย (${p.items.length} ข้อ)</span>
                    <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars[${idx}].items.push('รายละเอียดผลงานใหม่'); renderCmsBody()"
                      class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">+ เพิ่มข้อ</button>
                  </div>
                  ${p.items
                    .map(
                      (it, iIdx) => `
                    <div class="flex items-center gap-2">
                      <input value="${escapeAttr(it)}" oninput="PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars[${idx}].items[${iIdx}]=this.value"
                        class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs" />
                      <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].primaryCarePillars[${idx}].items.splice(${iIdx},1); renderCmsBody()"
                        class="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold shrink-0">ลบ</button>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>
            `;
              })
              .join('')}
          </div>
        </div>
      `;
    } else if (cmsTab === 'activities') {
      body.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h4 class="text-sm font-bold">จัดการกิจกรรมเด่น (${d.activities.length} รายการ)</h4>
          <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].activities.unshift({id:'act-'+Date.now().toString(36),title:'กิจกรรมใหม่',category:'กิจกรรมเด่น',place:'สถานที่',date:'2569',image:'assets/activity-new.jpg'}); renderCmsBody()" class="min-h-[40px] px-4 rounded-xl bg-blue-600 text-white text-xs font-bold">+ เพิ่มกิจกรรมใหม่</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${d.activities
            .map((act, idx) => {
              const aImgs = cmsEnsureGallery(act);
              return `
            <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-blue-700">#${idx + 1} (${aImgs.length} รูป)</span>
                <div class="flex items-center gap-1.5">
                  <button type="button" onclick="cmsMoveItem('activities',${idx},-1)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold" title="เลื่อนขึ้น">▲</button>
                  <button type="button" onclick="cmsMoveItem('activities',${idx},1)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold" title="เลื่อนลง">▼</button>
                  <button type="button" onclick="if(confirm('ลบกิจกรรมนี้?')){PORTFOLIO_DATA['${cmsLang}'].activities.splice(${idx},1); renderCmsBody();}" class="px-2.5 py-0.5 rounded bg-rose-50 text-xs text-rose-600 font-bold">ลบ</button>
                </div>
              </div>
              <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-[11px] font-bold text-slate-600">อัลบั้มภาพกิจกรรม (${aImgs.length} รูป)</span>
                  <label class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer">
                    <span>+ เพิ่มรูป (เลือกหลายรูปได้)</span>
                    <input type="file" accept="image/*" multiple onchange="cmsAddGalleryPhotos(this, 'activities', ${idx}, 'activity')" class="hidden" />
                  </label>
                </div>
                <div class="grid grid-cols-1 gap-1.5">
                  ${aImgs
                    .map(
                      (im, imgIdx) => `
                    <div class="p-1.5 rounded-lg bg-white border border-slate-200 flex items-center gap-2">
                      <img src="${previewSrc(im.src)}" class="w-12 h-10 rounded object-cover bg-slate-100 border shrink-0" />
                      <div class="flex-1 min-w-0 space-y-1">
                        <div class="flex items-center justify-between gap-1">
                          <span class="text-[10px] font-bold ${imgIdx === 0 ? 'text-blue-700' : 'text-slate-500'}">${imgIdx === 0 ? '★ ภาพปก' : `รูปที่ ${imgIdx + 1}`}</span>
                          <div class="flex items-center gap-1.5">
                            ${imgIdx > 0 ? `<button type="button" onclick="cmsSetGalleryCover('activities', ${idx}, ${imgIdx})" class="text-[10px] text-blue-600 font-bold hover:underline">ตั้งเป็นปก</button>` : ''}
                            <button type="button" onclick="cmsRemoveGalleryPhoto('activities', ${idx}, ${imgIdx})" class="text-[10px] text-rose-600 font-bold">ลบ</button>
                          </div>
                        </div>
                        <input value="${escapeAttr(im.caption || '')}" oninput="PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].images[${imgIdx}].caption=this.value" placeholder="คำบรรยายภาพ"
                          class="w-full px-2 py-0.5 rounded border border-slate-300 text-[11px]" />
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>
              ${fieldInput('ชื่อกิจกรรม', act.title, `PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].title`)}
              ${fieldInput('หมวดหมู่กิจกรรม', act.category || '', `PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].category`)}
              ${fieldInput('สถานที่', act.place, `PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].place`)}
              ${fieldInput('วันที่', act.date, `PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].date`)}
            </div>
          `;
            })
            .join('')}
        </div>
      `;
    } else if (cmsTab === 'certificates') {
      if (!Array.isArray(d.additionalTrainings)) d.additionalTrainings = [];
      const catOpts = (d.ui && Array.isArray(d.ui.certCategories) ? d.ui.certCategories : []).filter((c) => c.id !== 'all');
      body.innerHTML = `
        <div class="space-y-6">
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold">จัดการเกียรติบัตร &amp; คุณวุฒิ (${d.certificates.length} ใบ)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].certificates.unshift({id:'cert-'+Date.now().toString(36),title:'เกียรติบัตรใหม่',issuer:'หน่วยงาน',date:'2569',category:'tech',categoryLabel:'ดิจิทัล / AI / ไซเบอร์',image:'assets/cert-new.jpg'}); renderCmsBody()" class="min-h-[40px] px-4 rounded-xl bg-blue-600 text-white text-xs font-bold">+ เพิ่มเกียรติบัตรใหม่</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              ${d.certificates
                .map(
                  (c, idx) => `
                <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-blue-700">#${idx + 1}</span>
                    <div class="flex items-center gap-1.5">
                      <button type="button" onclick="cmsMoveItem('certificates',${idx},-1)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold" title="เลื่อนขึ้น">▲</button>
                      <button type="button" onclick="cmsMoveItem('certificates',${idx},1)" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-xs font-bold" title="เลื่อนลง">▼</button>
                      <button type="button" onclick="if(confirm('ลบเกียรติบัตรนี้?')){PORTFOLIO_DATA['${cmsLang}'].certificates.splice(${idx},1); renderCmsBody();}" class="px-2.5 py-0.5 rounded bg-rose-50 text-xs text-rose-600 font-bold">ลบ</button>
                    </div>
                  </div>
                  <img src="${previewSrc(c.image)}" class="w-full h-32 rounded-xl object-contain bg-slate-100 border" />
                  <input type="file" accept="image/*" data-prefix="cert"
                    onchange="cmsHandleImageUpload(this, (p) => cmsSetSyncedMedia('cert', ${idx}, 0, p))"
                    class="block w-full text-[11px] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white" />
                  ${fieldInput('ชื่อเกียรติบัตร', c.title, `PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].title`)}
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="block text-xs font-semibold text-slate-500 mb-1">หมวดหมู่ (สำหรับกรอง)</label>
                      <select onchange="PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].category=this.value; const opt=this.options[this.selectedIndex]; if(opt&&opt.dataset.lbl){PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].categoryLabel=opt.dataset.lbl;}"
                        class="w-full min-h-[42px] px-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900">
                        ${catOpts
                          .map((co) => `<option value="${escapeAttr(co.id)}" data-lbl="${escapeAttr(co.label)}" ${c.category === co.id ? 'selected' : ''}>${escapeAttr(co.label)}</option>`)
                          .join('')}
                        ${!catOpts.some((co) => co.id === c.category) ? `<option value="${escapeAttr(c.category || '')}" selected>${escapeAttr(c.categoryLabel || c.category || 'อื่นๆ')}</option>` : ''}
                      </select>
                    </div>
                    ${fieldInput('ป้ายหมวดหมู่ที่แสดง', c.categoryLabel || '', `PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].categoryLabel`)}
                  </div>
                  ${fieldInput('หน่วยงานผู้ออก', c.issuer, `PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].issuer`)}
                  ${fieldInput('วันที่ออก', c.date, `PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].date`)}
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <!-- Additional Trainings (+/-) -->
          <div class="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-blue-800">การอบรมและพัฒนาศักยภาพเพิ่มเติม (${d.additionalTrainings.length} รายการ)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].additionalTrainings.push('หลักสูตรอบรมเพิ่มเติมใหม่ (หน่วยงาน, 2569)'); renderCmsBody()"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มรายการอบรม</button>
            </div>
            <div class="space-y-2">
              ${d.additionalTrainings
                .map(
                  (tr, idx) => `
                <div class="flex items-center gap-2">
                  <input value="${escapeAttr(tr)}" oninput="PORTFOLIO_DATA['${cmsLang}'].additionalTrainings[${idx}]=this.value"
                    class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                  <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].additionalTrainings.splice(${idx},1); renderCmsBody()"
                    class="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold shrink-0">ลบ</button>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    if (window.lucide) lucide.createIcons();
    if (cmsTab === 'pdf') {
      bindPdfInlineEdits();
      requestAnimationFrame(() => {
        autoFitA4Sheets();
        const root = document.getElementById('pdf-print-root');
        if (root) {
          root.querySelectorAll('img').forEach((img) => {
            if (!img.complete) img.addEventListener('load', autoFitA4Sheets, { once: true });
          });
        }
      });
    }
  }

  window.renderCmsBody = renderCmsBody;

  window.cmsMoveItem = function (key, idx, delta) {
    const arr = getLangData()[key];
    if (!Array.isArray(arr)) return;
    const target = idx + delta;
    if (target < 0 || target >= arr.length) return;
    const tmp = arr[idx];
    arr[idx] = arr[target];
    arr[target] = tmp;
    renderCmsBody();
  };

  window.cmsAddInnovation = function () {
    const arr = getLangData().innovations;
    arr.push({
      id: 'inno-' + Date.now().toString(36),
      number: String(arr.length + 1).padStart(2, '0'),
      hasLiveDemo: false,
      title: 'ชื่อนวัตกรรมใหม่',
      subtitle: 'คำอธิบายสั้น',
      badge: 'ผลงานใหม่',
      badgeColor: 'sky',
      category: 'Digital Health',
      summary: '',
      impactMetrics: { status: '', problem: '', result: '' },
      features: ['จุดเด่นข้อที่ 1'],
      impact: '',
      techStack: ['Public Health'],
      demoUrl: '',
      images: [{ src: 'assets/placeholder.jpg', caption: 'ภาพประกอบผลงาน' }]
    });
    renderCmsBody();
  };

  // ==========================================================================
  // 5. GITHUB DIRECT PUBLISH (GUARANTEES ZERO PRIVATE PDF PII IN data.js)
  // ==========================================================================
  function generateCleanDataJsSource() {
    // Deep clone & strip any accidental private fields before writing public data.js
    const clean = JSON.parse(JSON.stringify(PORTFOLIO_DATA));
    delete clean.security;
    ['th', 'en'].forEach((l) => {
      if (clean[l] && clean[l].profile && clean[l].profile.contact) {
        delete clean[l].profile.contact.phone;
        delete clean[l].profile.contact.lineId;
      }
    });
    return (
      '// Auto-generated by Admin CMS (PDPA-Safe: No Phone, No LINE ID, No Secrets) — ' +
      new Date().toISOString() +
      '\nconst PORTFOLIO_DATA = ' +
      JSON.stringify(clean, null, 2) +
      ';\n'
    );
  }

  window.cmsExportDataJs = function () {
    const blob = new Blob([generateCleanDataJsSource()], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.js';
    a.click();
    URL.revokeObjectURL(url);
    showToast('ดาวน์โหลดไฟล์ data.js สำรองแล้ว');
  };

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  async function githubUpsertFile(path, base64Content, commitMsg) {
    const apiUrl = `https://api.github.com/repos/${ghSession.owner}/${ghSession.repo}/contents/${path}`;
    const headers = {
      Authorization: `Bearer ${ghSession.token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };

    let sha = undefined;
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(ghSession.branch)}`, { headers });
    if (getRes.ok) {
      const meta = await getRes.json();
      sha = meta.sha;
    }

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: commitMsg,
        content: base64Content,
        branch: ghSession.branch,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      const err = await putRes.json().catch(() => ({}));
      throw new Error(err.message || `HTTP ${putRes.status}`);
    }
  }

  window.cmsPublishToGitHub = async function () {
    if (!ghSession.token) {
      setStatus('ไม่พบ GitHub Token กรุณาล็อกอินใหม่', true);
      return;
    }
    const btn = document.getElementById('cms-publish-btn');
    btn.disabled = true;
    btn.classList.add('opacity-60');

    try {
      const dataJsSource = generateCleanDataJsSource();
      const uploadKeys = Object.keys(pendingUploads).filter((p) => dataJsSource.includes(p));
      for (let i = 0; i < uploadKeys.length; i++) {
        const path = uploadKeys[i];
        setStatus(`กำลังอัปโหลดรูปภาพ (${i + 1}/${uploadKeys.length}): ${path}...`);
        await githubUpsertFile(path, pendingUploads[path].base64, `CMS: Upload image ${path}`);
      }
      Object.keys(pendingUploads).forEach((k) => delete pendingUploads[k]);

      setStatus('กำลังบันทึก data.js ขึ้น GitHub Pages...');
      await githubUpsertFile('data.js', utf8ToBase64(dataJsSource), 'CMS: Update public portfolio data (PDPA-Safe)');

      setStatus('เผยแพร่ขึ้น GitHub สำเร็จแล้ว! หน้าเว็บจริงจะอัปเดตภายใน 30–60 วินาที');
      showToast('บันทึก & เผยแพร่ขึ้น GitHub Pages สำเร็จแล้ว!');
    } catch (err) {
      setStatus('เผยแพร่ไม่สำเร็จ: ' + err.message, true);
    } finally {
      btn.disabled = false;
      btn.classList.remove('opacity-60');
    }
  };

  // ==========================================================================
  // 6. BOOTSTRAP LOGIN HANDLER
  // ==========================================================================
  document.addEventListener('DOMContentLoaded', async () => {
    if (window.lucide) lucide.createIcons();

    // Auto-restore session ONLY within current browser tab sessionStorage
    try {
      const saved = JSON.parse(sessionStorage.getItem(SESSION_PAT_KEY) || 'null');
      if (saved && saved.token) {
        ghSession = saved;
        enterAdminWorkspace();
        return;
      }
    } catch (_) {}

    const form = document.getElementById('pat-login-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('pat-login-error');
        const btn = document.getElementById('pat-login-btn');
        errEl.classList.add('hidden');
        btn.disabled = true;
        btn.classList.add('opacity-60');

        const owner = document.getElementById('login-gh-owner').value.trim();
        const repo = document.getElementById('login-gh-repo').value.trim();
        const branch = document.getElementById('login-gh-branch').value.trim() || 'main';
        const token = document.getElementById('login-gh-token').value.trim();

        try {
          await verifyGitHubPat(owner, repo, token);
          ghSession = { owner, repo, branch, token };
          sessionStorage.setItem(SESSION_PAT_KEY, JSON.stringify(ghSession));
          enterAdminWorkspace();
          showToast('ยืนยันตัวตนกับ GitHub สำเร็จ!');
        } catch (err) {
          errEl.textContent = 'เข้าสู่ระบบไม่สำเร็จ: ' + err.message;
          errEl.classList.remove('hidden');
        } finally {
          btn.disabled = false;
          btn.classList.remove('opacity-60');
        }
      });
    }
  });
})();
