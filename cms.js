// ============================================================================
// Admin CMS & GitHub Pages Direct Auto-Publish Engine
// Edit every text field (TH/EN), Upload/Compress Images, Add/Delete Items,
// and Commit directly to GitHub Repository (non-ph/nadtasit-portfolio)
// ============================================================================

(function () {
  const GH_CONFIG_KEY = 'nadtasit-gh-publish-cfg-v1';
  let cmsLang = 'th';
  let cmsTab = 'profile';
  // Pending newly uploaded images: { "assets/filename.jpg": { base64: "...", dataUrl: "data:image/jpeg;base64,..." } }
  const pendingUploads = {};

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

  function setStatus(msg, isError = false) {
    const el = document.getElementById('cms-status-text');
    if (!el) return;
    el.textContent = msg;
    el.className = isError
      ? 'text-xs font-semibold text-rose-600 dark:text-rose-400'
      : 'text-xs text-blue-700 dark:text-blue-300 font-medium';
  }

  // ---------- Image Compressor (Client-side Canvas -> JPEG) ----------
  function compressImageFile(file, maxDim = 1280, quality = 0.86) {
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
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          const base64 = dataUrl.split(',')[1];
          resolve({ dataUrl, base64 });
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function sanitizeFilename(prefix) {
    const stamp = Date.now().toString(36);
    const clean = (prefix || 'img').toLowerCase().replace(/[^a-z0-9-_]/g, '-').slice(0, 24);
    return `assets/${clean}-${stamp}.jpg`;
  }

  window.cmsHandleImageUpload = async function (inputEl, targetPathSetter) {
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;
    try {
      setStatus('กำลังย่อขนาดและเตรียมรูปภาพ...');
      const { dataUrl, base64 } = await compressImageFile(file);
      const repoPath = sanitizeFilename(inputEl.dataset.prefix || 'upload');
      pendingUploads[repoPath] = { base64, dataUrl };
      targetPathSetter(repoPath);
      renderCmsBody();
      if (window.refreshPortfolioUI) window.refreshPortfolioUI();
      setStatus(`เตรียมอัปโหลดรูปใหม่เรียบร้อย (${repoPath}) — กด "บันทึก & เผยแพร่ขึ้น GitHub" เพื่ออัปขึ้นเว็บจริง`);
    } catch (err) {
      setStatus('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้: ' + err.message, true);
    }
  };

  // Helper to resolve preview image (use dataUrl if newly uploaded before GitHub publish)
  function previewSrc(path) {
    return pendingUploads[path] ? pendingUploads[path].dataUrl : path;
  }

  // ---------- Modal Controls ----------
  window.openAdminCMS = function () {
    const m = document.getElementById('cms-modal');
    m.classList.remove('hidden');
    m.classList.add('flex');
    m.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    renderCmsTabs();
    renderCmsBody();
    if (window.lucide) lucide.createIcons();
  };

  function closeAdminCMS() {
    const m = document.getElementById('cms-modal');
    m.classList.add('hidden');
    m.classList.remove('flex');
    m.style.display = 'none';
    document.body.style.overflow = '';
  }

  window.toggleCmsLang = function () {
    cmsLang = cmsLang === 'th' ? 'en' : 'th';
    document.getElementById('cms-lang-btn').textContent =
      cmsLang === 'th' ? 'กำลังแก้: ภาษาไทย (TH)' : 'Editing: English (EN)';
    renderCmsBody();
  };

  window.switchCmsTab = function (tab) {
    cmsTab = tab;
    renderCmsTabs();
    renderCmsBody();
  };

  // ---------- Render Tabs ----------
  function renderCmsTabs() {
    const tabs = [
      { id: 'layout', label: '0. ส่วนหัว / หัวข้อ / ส่วนล่าง' },
      { id: 'profile', label: '1. ประวัติ & หน้าแรก' },
      { id: 'innovations', label: '2. นวัตกรรม (+/-)' },
      { id: 'publication', label: '3. ตีพิมพ์ & ภาคสนาม' },
      { id: 'career', label: '4. ประสบการณ์ / การศึกษา / ทักษะ' },
      { id: 'activities', label: '5. กิจกรรมเด่น (+/-)' },
      { id: 'certificates', label: '6. เกียรติบัตร (+/-)' },
      { id: 'github', label: '7. ตั้งค่า GitHub' }
    ];

    document.getElementById('cms-tabs').innerHTML = tabs
      .map(
        (t) => `
        <button type="button" onclick="switchCmsTab('${t.id}')"
          class="whitespace-nowrap min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border transition ${
            cmsTab === t.id
              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500'
          }">${t.label}</button>
      `
      )
      .join('');
  }

  // ---------- Render Body by Tab ----------
  function renderCmsBody() {
    const d = getLangData();
    const body = document.getElementById('cms-body');

    if (cmsTab === 'layout') {
      const u = d.ui;
      body.innerHTML = `
        <div class="space-y-6">
          <!-- 1. Header / Brand / Navbar -->
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <h4 class="text-sm font-bold text-blue-700 dark:text-blue-400">ส่วนหัว (Header &amp; เมนูนำทางด้านบน)</h4>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${fieldInput('อักษรย่อโลโก้ (เช่น NS)', u.brandInitials || 'NS', `PORTFOLIO_DATA['${cmsLang}'].ui.brandInitials`)}
              ${fieldInput('ชื่อแบรนด์หัวเว็บ', u.brandName || 'Nadtasit.PH', `PORTFOLIO_DATA['${cmsLang}'].ui.brandName`)}
              ${fieldInput('คำบรรยายใต้แบรนด์', u.brandSub, `PORTFOLIO_DATA['${cmsLang}'].ui.brandSub`)}
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              ${fieldInput('เมนู 1 (ประวัติ)', u.nav.about, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.about`)}
              ${fieldInput('เมนู 2 (นวัตกรรม)', u.nav.innovations, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.innovations`)}
              ${fieldInput('เมนู 3 (ตีพิมพ์)', u.nav.publication, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.publication`)}
              ${fieldInput('เมนู 4 (ประสบการณ์)', u.nav.experience, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.experience`)}
              ${fieldInput('เมนู 5 (กิจกรรม)', u.nav.activities || 'กิจกรรม', `PORTFOLIO_DATA['${cmsLang}'].ui.nav.activities`)}
              ${fieldInput('เมนู 6 (เกียรติบัตร)', u.nav.certificates, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.certificates`)}
              ${fieldInput('เมนู 7 (ติดต่อ)', u.nav.contact, `PORTFOLIO_DATA['${cmsLang}'].ui.nav.contact`)}
            </div>
          </div>

          <!-- 2. Hero Badges & CTA Buttons -->
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <h4 class="text-sm font-bold text-blue-700 dark:text-blue-400">ป้ายข้อความและปุ่มหน้าแรก (Hero Section)</h4>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              ${fieldInput('คำนำหน้าใบประกอบวิชาชีพ', u.hero.licensePrefix, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.licensePrefix`)}
              ${fieldInput('ป้ายระดับการศึกษา (มุมบน)', u.hero.gradBadge, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.gradBadge`)}
              ${fieldInput('หัวข้อเป้าหมายทางอาชีพ', u.hero.objectiveLabel, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.objectiveLabel`)}
              ${fieldInput('ปุ่มที่ 1 (Live Demo)', u.hero.ctaDemo, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.ctaDemo`)}
              ${fieldInput('ปุ่มที่ 2 (นวัตกรรม)', u.hero.ctaInno, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.ctaInno`)}
              ${fieldInput('ปุ่มที่ 3 (เกียรติบัตร)', u.hero.ctaCert, `PORTFOLIO_DATA['${cmsLang}'].ui.hero.ctaCert`)}
            </div>
          </div>

          <!-- 3. All Section Headings -->
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <h4 class="text-sm font-bold text-blue-700 dark:text-blue-400">หัวข้อและคำอธิบายของทุกหมวดหมู่บนหน้าเว็บ</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${fieldInput('หัวข้อหมวดนวัตกรรม', u.sections.innoTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.innoTitle`)}
              ${fieldInput('คำอธิบายหมวดนวัตกรรม', u.sections.innoDesc, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.innoDesc`)}
              ${fieldInput('หัวข้อหมวดตีพิมพ์ & SRRT', u.sections.pubTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.pubTitle`)}
              ${fieldInput('หัวข้อย่อยภาคสนาม SRRT', u.sections.fieldworkLabel, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.fieldworkLabel`)}
              ${fieldInput('หัวข้อหมวดประสบการณ์/การศึกษา', u.sections.careerTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.careerTitle`)}
              ${fieldInput('หัวข้อย่อยทักษะความสามารถ', u.sections.skillsTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.skillsTitle`)}
              ${fieldInput('หัวข้อหมวดกิจกรรมเด่น', u.sections.actTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.actTitle`)}
              ${fieldInput('คำอธิบายหมวดกิจกรรมเด่น', u.sections.actDesc, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.actDesc`)}
              ${fieldInput('หัวข้อหมวดเกียรติบัตร', u.sections.certTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.certTitle`)}
              ${fieldInput('คำอธิบายหมวดเกียรติบัตร', u.sections.certDesc, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.certDesc`)}
              ${fieldInput('หัวข้อกล่องอบรมเพิ่มเติม', u.sections.addTrainTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.addTrainTitle`)}
            </div>
          </div>

          <!-- 4. Contact Card & Footer -->
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <h4 class="text-sm font-bold text-blue-700 dark:text-blue-400">ส่วนติดต่อ QR Code และส่วนล่างสุด (Footer)</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${fieldInput('ป้ายข้อความบนกล่องติดต่อ', u.sections.contactBadge, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.contactBadge`)}
              ${fieldInput('ข้อความใต้ QR Code (บรรทัด 1)', u.sections.qrTitle, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.qrTitle`)}
              ${fieldInput('ข้อความใต้ QR Code (บรรทัด 2)', u.sections.qrSub, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.qrSub`)}
              ${fieldInput('ชื่อปุ่มเข้าสู่ระบบด้านล่าง', u.privateBtn || 'ส่วนตัว', `PORTFOLIO_DATA['${cmsLang}'].ui.privateBtn`)}
              ${fieldInput('ข้อความส่วนล่างซ้าย (ลิขสิทธิ์/ชื่อ)', u.sections.footerLeft, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.footerLeft`)}
              ${fieldInput('ข้อความส่วนล่างรอง (สถานที่ปฏิบัติงาน)', u.sections.footerRight, `PORTFOLIO_DATA['${cmsLang}'].ui.sections.footerRight`)}
            </div>
          </div>
        </div>
      `;
    } else if (cmsTab === 'profile') {
      body.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="md:col-span-2 flex flex-wrap items-center gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
            <img src="${previewSrc(d.profile.photo)}" alt="Profile" class="w-20 h-24 rounded-xl object-cover border border-slate-300 dark:border-slate-600 bg-white" />
            <div class="space-y-2 flex-1 min-w-[200px]">
              <div class="text-xs font-bold text-slate-700 dark:text-slate-200">รูปโปรไฟล์ทางการ (${escapeAttr(d.profile.photo)})</div>
              <input type="file" accept="image/*" data-prefix="profile"
                onchange="cmsHandleImageUpload(this, (p) => { PORTFOLIO_DATA.th.profile.photo = p; PORTFOLIO_DATA.en.profile.photo = p; })"
                class="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-blue-600 file:text-white file:font-semibold" />
            </div>
          </div>

          ${fieldInput('ชื่อ-นามสกุล (หัวข้อหลัก)', d.profile.nameTh, `PORTFOLIO_DATA['${cmsLang}'].profile.nameTh`)}
          ${fieldInput('ชื่อภาษาอังกฤษ / บรรทัดรอง', d.profile.nameEn, `PORTFOLIO_DATA['${cmsLang}'].profile.nameEn`)}
          ${fieldInput('ตำแหน่ง', d.profile.role, `PORTFOLIO_DATA['${cmsLang}'].profile.role`)}
          ${fieldInput('หน่วยงาน / คำบรรยายใต้ชื่อ', d.profile.subtitle, `PORTFOLIO_DATA['${cmsLang}'].profile.subtitle`)}
          ${fieldInput('เลขใบประกอบวิชาชีพ', d.profile.license.number, `PORTFOLIO_DATA['${cmsLang}'].profile.license.number`)}
          ${fieldInput('คติประจำใจ (Footer)', d.profile.motto, `PORTFOLIO_DATA['${cmsLang}'].profile.motto`)}
          ${fieldTextarea('เป้าหมายทางอาชีพ', d.profile.careerObjective, `PORTFOLIO_DATA['${cmsLang}'].profile.careerObjective`, 'md:col-span-2')}

          ${fieldInput('เบอร์โทรศัพท์', d.profile.contact.phone, `PORTFOLIO_DATA['${cmsLang}'].profile.contact.phone`)}
          ${fieldInput('LINE ID', d.profile.contact.lineId, `PORTFOLIO_DATA['${cmsLang}'].profile.contact.lineId`)}
          ${fieldInput('อีเมล', d.profile.contact.email, `PORTFOLIO_DATA['${cmsLang}'].profile.contact.email`)}
          ${fieldInput('URL พอร์ตโฟลิโอ (สำหรับ QR Code)', d.profile.contact.portfolioUrl, `PORTFOLIO_DATA['${cmsLang}'].profile.contact.portfolioUrl`)}
        </div>

        <div class="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div class="flex items-center justify-between">
            <h4 class="text-sm font-bold text-slate-900 dark:text-white">ข้อมูลส่วนตัว (ด้านขวาของหน้าแรก)</h4>
            <button type="button" onclick="cmsAddPersonal()" class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มบรรทัด</button>
          </div>
          ${d.profile.personal
            .map(
              (item, idx) => `
            <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
              <input value="${escapeAttr(item.label)}" oninput="PORTFOLIO_DATA['${cmsLang}'].profile.personal[${idx}].label=this.value" placeholder="หัวข้อ"
                class="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              <input value="${escapeAttr(item.value)}" oninput="PORTFOLIO_DATA['${cmsLang}'].profile.personal[${idx}].value=this.value" placeholder="รายละเอียด"
                class="sm:col-span-7 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].profile.personal.splice(${idx},1); switchCmsTab('profile')"
                class="sm:col-span-1 px-2 py-2 rounded-lg bg-rose-500/15 text-rose-600 text-xs font-bold">ลบ</button>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div class="flex items-center justify-between">
            <h4 class="text-sm font-bold text-slate-900 dark:text-white">กล่องตัวเลขผลงานเด่น (${d.highlights.length} ช่อง)</h4>
            <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].highlights.push({value:'NEW',label:'หัวข้อใหม่',sub:'คำอธิบายสั้น',accent:'sky'}); switchCmsTab('profile')"
              class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มกล่องตัวเลข</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${d.highlights
              .map(
                (h, idx) => `
              <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-bold text-blue-700 dark:text-blue-400">ช่องที่ ${idx + 1}</span>
                  <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].highlights.splice(${idx},1); switchCmsTab('profile')" class="text-xs text-rose-600 font-bold">ลบ</button>
                </div>
                <input value="${escapeAttr(h.value)}" oninput="PORTFOLIO_DATA['${cmsLang}'].highlights[${idx}].value=this.value" placeholder="ตัวเลข/คำย่อ (เช่น 27248)"
                  class="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold" />
                <input value="${escapeAttr(h.label)}" oninput="PORTFOLIO_DATA['${cmsLang}'].highlights[${idx}].label=this.value" placeholder="หัวข้อ (เช่น อนุสิทธิบัตรสิ่งประดิษฐ์)"
                  class="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
                <input value="${escapeAttr(h.sub)}" oninput="PORTFOLIO_DATA['${cmsLang}'].highlights[${idx}].sub=this.value" placeholder="คำอธิบายสั้น"
                  class="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    } else if (cmsTab === 'innovations') {
      body.innerHTML = `
        <div class="flex items-center justify-between">
          <h4 class="text-sm font-bold text-slate-900 dark:text-white">จัดการผลงานนวัตกรรม (${d.innovations.length} รายการ)</h4>
          <button type="button" onclick="cmsAddInnovation()" class="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">+ เพิ่มผลงานนวัตกรรมใหม่</button>
        </div>
        <div class="space-y-4">
          ${d.innovations
            .map(
              (item, idx) => `
            <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-bold text-blue-700 dark:text-blue-400">#${idx + 1} ${escapeAttr(item.title)}</span>
                <button type="button" onclick="cmsDeleteInnovation(${idx})" class="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-600 text-xs font-bold">ลบผลงานนี้</button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                ${fieldInput('ชื่อผลงาน', item.title, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].title`)}
                ${fieldInput('ป้ายกำกับ (เช่น เลขลิขสิทธิ์/อนุสิทธิบัตร)', item.badge, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].badge`)}
                ${fieldInput('คำบรรยายรอง', item.subtitle, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].subtitle`)}
                ${fieldInput('ลิงก์ระบบจริง (demoUrl)', item.demoUrl || '', `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].demoUrl`)}
                ${fieldTextarea('สรุปผลงาน', item.summary, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].summary`, 'sm:col-span-2')}
                ${fieldTextarea('ผลลัพธ์และการประยุกต์ใช้', item.impact, `PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].impact`, 'sm:col-span-2')}
              </div>
              <div class="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-600 dark:text-slate-300">รูปภาพของผลงาน (${item.images.length} ภาพ)</span>
                  <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].images.push({src:'assets/placeholder.jpg',caption:'ภาพประกอบใหม่'}); switchCmsTab('innovations')"
                    class="px-2.5 py-1 rounded-lg bg-blue-600/15 text-blue-700 dark:text-blue-300 text-xs font-semibold">+ เพิ่มช่องรูป</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  ${item.images
                    .map(
                      (img, imgIdx) => `
                    <div class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2">
                      <div class="flex items-center gap-2.5">
                        <img src="${previewSrc(img.src)}" class="w-16 h-12 rounded-lg object-contain bg-slate-100 border" />
                        <input value="${escapeAttr(img.caption)}" oninput="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].images[${imgIdx}].caption=this.value"
                          class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" placeholder="คำบรรยายภาพ" />
                      </div>
                      <div class="flex items-center justify-between gap-2">
                        <input type="file" accept="image/*" data-prefix="inno-${idx}"
                          onchange="cmsHandleImageUpload(this, (p) => { PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].images[${imgIdx}].src = p; })"
                          class="text-[11px] flex-1 file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white" />
                        ${
                          item.images.length > 1
                            ? `<button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].innovations[${idx}].images.splice(${imgIdx},1); switchCmsTab('innovations')" class="text-xs text-rose-600 font-bold">ลบ</button>`
                            : ''
                        }
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    } else if (cmsTab === 'publication') {
      body.innerHTML = `
        <div class="space-y-4">
          ${fieldInput('ป้ายกำกับผลงานตีพิมพ์', d.publication.badge, `PORTFOLIO_DATA['${cmsLang}'].publication.badge`)}
          ${fieldTextarea('ชื่อบทความวิชาการ', d.publication.title, `PORTFOLIO_DATA['${cmsLang}'].publication.title`)}
          ${fieldInput('ชื่อวารสาร / หน่วยงาน', d.publication.journal, `PORTFOLIO_DATA['${cmsLang}'].publication.journal`)}
          ${fieldTextarea('สรุปภารกิจ SRRT และภาคสนาม', d.publication.fieldworkSummary, `PORTFOLIO_DATA['${cmsLang}'].publication.fieldworkSummary`)}

          <div class="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-700 dark:text-slate-200">ภาพภารกิจลงพื้นที่</span>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].publication.fieldPhotos.push({src:'assets/fieldwork-new.jpg',caption:'ภาพภารกิจใหม่'}); switchCmsTab('publication')"
                class="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold">+ เพิ่มภาพ</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${d.publication.fieldPhotos
                .map(
                  (p, idx) => `
                <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                  <img src="${previewSrc(p.src)}" class="w-full h-28 rounded-lg object-contain bg-slate-100 border" />
                  <input value="${escapeAttr(p.caption)}" oninput="PORTFOLIO_DATA['${cmsLang}'].publication.fieldPhotos[${idx}].caption=this.value"
                    class="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
                  <div class="flex items-center justify-between gap-2">
                    <input type="file" accept="image/*" data-prefix="field"
                      onchange="cmsHandleImageUpload(this, (path) => { PORTFOLIO_DATA['${cmsLang}'].publication.fieldPhotos[${idx}].src = path; })"
                      class="text-[11px] flex-1 file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white" />
                    <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].publication.fieldPhotos.splice(${idx},1); switchCmsTab('publication')" class="text-xs text-rose-600 font-bold">ลบ</button>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    } else if (cmsTab === 'career') {
      body.innerHTML = `
        <div class="space-y-6">
          <!-- Experience -->
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <h4 class="text-sm font-bold text-slate-900 dark:text-white">ประสบการณ์การทำงาน</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].experience.unshift({period:'2569',role:'ตำแหน่งใหม่',organization:'หน่วยงาน',department:'กลุ่มงาน',current:false,duties:['รายละเอียดงาน']}); switchCmsTab('career')"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มประสบการณ์</button>
            </div>
            ${d.experience
              .map(
                (exp, idx) => `
              <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div class="flex justify-between items-center">
                  <span class="text-xs font-bold text-blue-700 dark:text-blue-400">${escapeAttr(exp.organization)}</span>
                  <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].experience.splice(${idx},1); switchCmsTab('career')" class="text-xs text-rose-600 font-bold">ลบ</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  ${fieldInput('ตำแหน่ง', exp.role, `PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].role`)}
                  ${fieldInput('ช่วงเวลา', exp.period, `PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].period`)}
                  ${fieldInput('หน่วยงาน', exp.organization, `PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].organization`)}
                  ${fieldInput('กลุ่มงาน / แผนก', exp.department, `PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].department`)}
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-500 mb-1">หน้าที่รับผิดชอบ (1 บรรทัด = 1 ข้อ)</label>
                  <textarea rows="3" oninput="PORTFOLIO_DATA['${cmsLang}'].experience[${idx}].duties = this.value.split('\\n').filter(Boolean)"
                    class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">${escapeAttr(exp.duties.join('\n'))}</textarea>
                </div>
              </div>
            `
              )
              .join('')}
          </div>

          <!-- Education -->
          <div class="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div class="flex items-center justify-between">
              <h4 class="text-sm font-bold text-slate-900 dark:text-white">ประวัติการศึกษา</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].education.unshift({period:'2569',degree:'วุฒิการศึกษาใหม่',institution:'สถานศึกษา',detail:'',current:false}); switchCmsTab('career')"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มการศึกษา</button>
            </div>
            ${d.education
              .map(
                (edu, idx) => `
              <div class="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${fieldInput('ระดับ / วุฒิการศึกษา', edu.degree, `PORTFOLIO_DATA['${cmsLang}'].education[${idx}].degree`)}
                ${fieldInput('ปีการศึกษา', edu.period, `PORTFOLIO_DATA['${cmsLang}'].education[${idx}].period`)}
                ${fieldInput('สถาบัน', edu.institution, `PORTFOLIO_DATA['${cmsLang}'].education[${idx}].institution`)}
                <div class="flex items-end gap-2">
                  <div class="flex-1">${fieldInput('เกรดเฉลี่ย / รายละเอียด', edu.detail, `PORTFOLIO_DATA['${cmsLang}'].education[${idx}].detail`)}</div>
                  <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].education.splice(${idx},1); switchCmsTab('career')" class="min-h-[42px] px-3 rounded-xl bg-rose-500/15 text-rose-600 text-xs font-bold">ลบ</button>
                </div>
              </div>
            `
              )
              .join('')}
          </div>

          <!-- Skills -->
          <div class="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div class="flex items-center justify-between">
              <h4 class="text-sm font-bold text-slate-900 dark:text-white">ทักษะความสามารถ (${d.skills.length} หมวด)</h4>
              <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].skills.push({title:'หมวดทักษะใหม่',icon:'sparkles',tags:['ทักษะ 1','ทักษะ 2'],desc:'คำอธิบายความเชี่ยวชาญ'}); switchCmsTab('career')"
                class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold">+ เพิ่มหมวดทักษะ</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${d.skills
                .map(
                  (sk, idx) => `
                <div class="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-bold text-blue-700 dark:text-blue-400">หมวดที่ ${idx + 1}</span>
                    <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].skills.splice(${idx},1); switchCmsTab('career')" class="text-xs text-rose-600 font-bold">ลบหมวดนี้</button>
                  </div>
                  ${fieldInput('ชื่อหมวดทักษะ', sk.title, `PORTFOLIO_DATA['${cmsLang}'].skills[${idx}].title`)}
                  <div>
                    <label class="block text-xs font-semibold text-slate-500 mb-1">ไอคอนประจำหมวด</label>
                    <select onchange="PORTFOLIO_DATA['${cmsLang}'].skills[${idx}].icon = this.value"
                      class="w-full min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
                      ${[
                        ['database', 'ฐานข้อมูล / สถิติ (Database)'],
                        ['cpu', 'AI / ระบบดิจิทัล (CPU)'],
                        ['palette', 'กราฟิก / สื่อสาร (Palette)'],
                        ['heart-pulse', 'การแพทย์ / กู้ชีพ (Heart Pulse)'],
                        ['shield-check', 'ความปลอดภัย / มาตรฐาน (Shield)'],
                        ['bar-chart-3', 'วิเคราะห์ข้อมูล (Chart)'],
                        ['stethoscope', 'สาธารณสุข / คลินิก (Stethoscope)'],
                        ['sparkles', 'นวัตกรรม / อื่นๆ (Sparkles)']
                      ]
                        .map(([v, l]) => `<option value="${v}" ${sk.icon === v ? 'selected' : ''}>${l}</option>`)
                        .join('')}
                    </select>
                  </div>
                  ${fieldTextarea('คำอธิบาย', sk.desc, `PORTFOLIO_DATA['${cmsLang}'].skills[${idx}].desc`)}
                  <div>
                    <label class="block text-xs font-semibold text-slate-500 mb-1">แท็กทักษะ (คั่นด้วยเครื่องหมายจุลภาค ,)</label>
                    <input value="${escapeAttr(sk.tags.join(', '))}" oninput="PORTFOLIO_DATA['${cmsLang}'].skills[${idx}].tags = this.value.split(',').map(s=>s.trim()).filter(Boolean)"
                      class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    } else if (cmsTab === 'activities') {
      body.innerHTML = `
        <div class="flex items-center justify-between">
          <h4 class="text-sm font-bold text-slate-900 dark:text-white">จัดการกิจกรรมเด่น (${d.activities.length} รายการ)</h4>
          <button type="button" onclick="cmsAddActivity()" class="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">+ เพิ่มกิจกรรมใหม่</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${d.activities
            .map(
              (act, idx) => `
            <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-blue-700 dark:text-blue-400">#${idx + 1}</span>
                <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].activities.splice(${idx},1); switchCmsTab('activities')" class="text-xs text-rose-600 font-bold">ลบกิจกรรมนี้</button>
              </div>
              <img src="${previewSrc(act.image)}" class="w-full h-32 rounded-xl object-contain bg-slate-100 dark:bg-slate-800 border" />
              <input type="file" accept="image/*" data-prefix="activity"
                onchange="cmsHandleImageUpload(this, (p) => { PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].image = p; })"
                class="block w-full text-[11px] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-semibold" />
              ${fieldInput('ชื่อกิจกรรม', act.title, `PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].title`)}
              ${fieldInput('หมวดหมู่', act.category, `PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].category`)}
              ${fieldInput('สถานที่ / หน่วยงาน', act.place, `PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].place`)}
              ${fieldInput('วันที่ / เดือน-ปี', act.date, `PORTFOLIO_DATA['${cmsLang}'].activities[${idx}].date`)}
            </div>
          `
            )
            .join('')}
        </div>
      `;
    } else if (cmsTab === 'certificates') {
      body.innerHTML = `
        <div class="flex items-center justify-between">
          <h4 class="text-sm font-bold text-slate-900 dark:text-white">จัดการเกียรติบัตร &amp; คุณวุฒิ (${d.certificates.length} ใบ)</h4>
          <button type="button" onclick="cmsAddCertificate()" class="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">+ เพิ่มเกียรติบัตรใหม่</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${d.certificates
            .map(
              (c, idx) => `
            <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-blue-700 dark:text-blue-400">#${idx + 1} ${escapeAttr(c.categoryLabel)}</span>
                <button type="button" onclick="PORTFOLIO_DATA['${cmsLang}'].certificates.splice(${idx},1); switchCmsTab('certificates')" class="text-xs text-rose-600 font-bold">ลบใบนี้</button>
              </div>
              <img src="${previewSrc(c.image)}" class="w-full h-32 rounded-xl object-contain bg-slate-100 dark:bg-slate-800 border" />
              <input type="file" accept="image/*" data-prefix="cert"
                onchange="cmsHandleImageUpload(this, (p) => { PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].image = p; })"
                class="block w-full text-[11px] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-semibold" />
              ${fieldInput('ชื่อเกียรติบัตร / หลักสูตร', c.title, `PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].title`)}
              ${fieldInput('หน่วยงานผู้ออก', c.issuer, `PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].issuer`)}
              ${fieldInput('วันที่ออก / วันหมดอายุ', c.date, `PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].date`)}
              <div>
                <label class="block text-xs font-semibold text-slate-500 mb-1">หมวดหมู่</label>
                <select onchange="PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].category = this.value; PORTFOLIO_DATA['${cmsLang}'].certificates[${idx}].categoryLabel = this.options[this.selectedIndex].text;"
                  class="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
                  ${[
                    ['license', 'ใบประกอบวิชาชีพ & วุฒิ'],
                    ['ip', 'ทรัพย์สินทางปัญญา'],
                    ['mra-digital', 'MRA & ดิจิทัล/ไซเบอร์'],
                    ['envocc', 'อาชีวฯ & สิ่งแวดล้อม'],
                    ['research', 'วิจัย & ระบาดวิทยา']
                  ]
                    .map(([v, l]) => `<option value="${v}" ${c.category === v ? 'selected' : ''}>${l}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <label class="block text-xs font-bold text-slate-700 dark:text-slate-200">การอบรมและพัฒนาศักยภาพเพิ่มเติม (1 บรรทัด = 1 รายการ)</label>
          <textarea rows="4" oninput="PORTFOLIO_DATA['${cmsLang}'].additionalTrainings = this.value.split('\\n').filter(Boolean)"
            class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">${escapeAttr((d.additionalTrainings || []).join('\n'))}</textarea>
        </div>
      `;
    } else if (cmsTab === 'github') {
      const gh = getGhConfig();
      body.innerHTML = `
        <div class="space-y-5 max-w-2xl">
          <div class="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 space-y-2 leading-relaxed">
            <div class="font-bold text-sm">วิธีเชื่อมต่อบันทึกตรงขึ้น GitHub Pages อัตโนมัติ (ตั้งค่าครั้งเดียว)</div>
            <ol class="list-decimal list-inside space-y-1">
              <li>ไปที่ <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" class="underline font-bold">GitHub → Fine-grained Personal Access Tokens</a></li>
              <li>เลือก <b>Only select repositories → nadtasit-portfolio</b></li>
              <li>ตรง Repository permissions เลือก <b>Contents: Read and write</b> แล้วกด Generate token นำมาวางด้านล่าง</li>
            </ol>
            <div class="text-[11px] opacity-80">* Token จะถูกเก็บไว้เฉพาะในเบราว์เซอร์เครื่องนี้เท่านั้น ไม่ถูกบันทึกลงไฟล์สาธารณะเด็ดขาด</div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">GitHub Owner</label>
              <input id="gh-owner" value="${escapeAttr(gh.owner)}" class="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Repository</label>
              <input id="gh-repo" value="${escapeAttr(gh.repo)}" class="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Branch</label>
              <input id="gh-branch" value="${escapeAttr(gh.branch)}" class="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">GitHub Fine-grained Personal Access Token</label>
            <input id="gh-token" type="password" value="${escapeAttr(gh.token)}" placeholder="github_pat_..."
              class="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
          </div>

          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="cmsSaveGhConfig()" class="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
              บันทึกการตั้งค่า GitHub
            </button>
          </div>
        </div>
      `;
    }

    if (window.lucide) lucide.createIcons();
  }

  function fieldInput(label, val, assignExpr) {
    return `
      <div>
        <label class="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">${label}</label>
        <input value="${escapeAttr(val)}" oninput="${assignExpr} = this.value"
          class="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white" />
      </div>
    `;
  }

  function fieldTextarea(label, val, assignExpr, extraClass = '') {
    return `
      <div class="${extraClass}">
        <label class="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">${label}</label>
        <textarea rows="3" oninput="${assignExpr} = this.value"
          class="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white">${escapeAttr(val)}</textarea>
      </div>
    `;
  }

  // ---------- Add / Delete Helpers ----------
  window.cmsAddPersonal = function () {
    getLangData().profile.personal.push({ label: 'หัวข้อใหม่', value: 'รายละเอียด', icon: 'check-circle' });
    renderCmsBody();
  };

  window.cmsAddInnovation = function () {
    const arr = getLangData().innovations;
    const num = String(arr.length + 1).padStart(2, '0');
    arr.push({
      id: 'inno-' + Date.now().toString(36),
      number: num,
      hasLiveDemo: false,
      title: cmsLang === 'th' ? 'ชื่อนวัตกรรมใหม่' : 'New Innovation',
      subtitle: cmsLang === 'th' ? 'คำอธิบายสั้น' : 'Short subtitle',
      badge: cmsLang === 'th' ? 'ผลงานใหม่' : 'New Project',
      badgeColor: 'sky',
      category: 'Digital Health',
      summary: '',
      features: [cmsLang === 'th' ? 'จุดเด่นข้อที่ 1' : 'Key feature 1'],
      impact: '',
      techStack: ['Public Health'],
      demoUrl: '',
      images: [{ src: 'assets/placeholder.jpg', caption: 'ภาพประกอบผลงาน' }]
    });
    renderCmsBody();
  };

  window.cmsDeleteInnovation = function (idx) {
    if (!confirm('ยืนยันการลบผลงานนวัตกรรมนี้?')) return;
    getLangData().innovations.splice(idx, 1);
    renderCmsBody();
  };

  window.cmsAddActivity = function () {
    getLangData().activities.unshift({
      id: 'act-' + Date.now().toString(36),
      title: cmsLang === 'th' ? 'ชื่อกิจกรรมใหม่' : 'New Activity',
      category: cmsLang === 'th' ? 'กิจกรรมเด่น' : 'Activity',
      place: cmsLang === 'th' ? 'สถานที่จัดกิจกรรม' : 'Location',
      date: cmsLang === 'th' ? 'ธันวาคม 2569' : 'December 2026',
      image: 'assets/activity-new.jpg'
    });
    renderCmsBody();
  };

  window.cmsAddCertificate = function () {
    getLangData().certificates.unshift({
      id: 'cert-' + Date.now().toString(36),
      title: cmsLang === 'th' ? 'ชื่อเกียรติบัตรใหม่' : 'New Certificate',
      issuer: cmsLang === 'th' ? 'หน่วยงานผู้ออก' : 'Issuing Organization',
      date: cmsLang === 'th' ? 'ธันวาคม 2569' : 'December 2026',
      category: 'mra-digital',
      categoryLabel: cmsLang === 'th' ? 'MRA & ดิจิทัล/ไซเบอร์' : 'MRA & Cyber',
      image: 'assets/cert-new.jpg'
    });
    renderCmsBody();
  };

  // ---------- GitHub Config & API Publish ----------
  function getGhConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(GH_CONFIG_KEY) || 'null');
      if (saved) return saved;
    } catch (_) {}
    return { owner: 'non-ph', repo: 'nadtasit-portfolio', branch: 'main', token: '' };
  }

  window.cmsSaveGhConfig = function () {
    const cfg = {
      owner: (document.getElementById('gh-owner').value || 'non-ph').trim(),
      repo: (document.getElementById('gh-repo').value || 'nadtasit-portfolio').trim(),
      branch: (document.getElementById('gh-branch').value || 'main').trim(),
      token: (document.getElementById('gh-token').value || '').trim()
    };
    localStorage.setItem(GH_CONFIG_KEY, JSON.stringify(cfg));
    setStatus('บันทึกการตั้งค่า GitHub เรียบร้อยแล้ว');
    if (window.showPortfolioToast) window.showPortfolioToast('บันทึกการตั้งค่า GitHub แล้ว');
  };

  function generateDataJsSource() {
    return (
      '// Auto-generated by Nadtasit.PH Admin CMS (' +
      new Date().toISOString() +
      ')\nconst PORTFOLIO_DATA = ' +
      JSON.stringify(PORTFOLIO_DATA, null, 2) +
      ';\n'
    );
  }

  window.cmsApplyPreview = function () {
    if (window.refreshPortfolioUI) window.refreshPortfolioUI();
    setStatus('อัปเดตตัวอย่างบนหน้าเว็บแล้ว (ยังไม่เผยแพร่ขึ้น GitHub)');
    if (window.showPortfolioToast) window.showPortfolioToast('อัปเดตตัวอย่างบนหน้าเว็บเรียบร้อย');
  };

  window.cmsExportDataJs = function () {
    const blob = new Blob([generateDataJsSource()], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.js';
    a.click();
    URL.revokeObjectURL(url);
    setStatus('ดาวน์โหลดไฟล์ data.js สำรองเรียบร้อยแล้ว');
  };

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  async function githubUpsertFile(cfg, path, base64Content, commitMsg) {
    const apiUrl = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}`;
    const headers = {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };

    // Fetch existing SHA if file exists
    let sha = undefined;
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(cfg.branch)}`, { headers });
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
        branch: cfg.branch,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      const err = await putRes.json().catch(() => ({}));
      throw new Error(err.message || `HTTP ${putRes.status}`);
    }
  }

  window.cmsPublishToGitHub = async function () {
    const cfg = getGhConfig();
    if (!cfg.token) {
      switchCmsTab('github');
      setStatus('กรุณากรอก GitHub Personal Access Token ในแท็บ "7. ตั้งค่า GitHub & 2FA" ก่อนเผยแพร่ครับ', true);
      return;
    }

    const btn = document.getElementById('cms-publish-btn');
    btn.disabled = true;
    btn.classList.add('opacity-60');

    try {
      const uploadKeys = Object.keys(pendingUploads);
      for (let i = 0; i < uploadKeys.length; i++) {
        const path = uploadKeys[i];
        setStatus(`กำลังอัปโหลดรูปภาพ (${i + 1}/${uploadKeys.length}): ${path}...`);
        await githubUpsertFile(cfg, path, pendingUploads[path].base64, `CMS: Upload image ${path}`);
        delete pendingUploads[path];
      }

      setStatus('กำลังบันทึก data.js ขึ้น GitHub Pages...');
      const dataJsBase64 = utf8ToBase64(generateDataJsSource());
      await githubUpsertFile(cfg, 'data.js', dataJsBase64, 'CMS: Update portfolio data & settings');

      if (window.refreshPortfolioUI) window.refreshPortfolioUI();
      setStatus('เผยแพร่ขึ้น GitHub สำเร็จแล้ว! หน้าเว็บจริงจะอัปเดตภายใน 30–60 วินาที');
      if (window.showPortfolioToast) window.showPortfolioToast('บันทึกและเผยแพร่ขึ้น GitHub Pages สำเร็จแล้ว!');
    } catch (err) {
      setStatus('เผยแพร่ไม่สำเร็จ: ' + err.message, true);
    } finally {
      btn.disabled = false;
      btn.classList.remove('opacity-60');
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    const closeBtn = document.getElementById('close-cms-modal');
    if (closeBtn) closeBtn.addEventListener('click', closeAdminCMS);
  });
})();
