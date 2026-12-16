// ============================================================================
// Portfolio Web App Controller — นายณัฐสิทธิ์ ศรีรักษ์
// Bilingual (TH/EN) • Interactive Live Demo (3 Systems) • Lightbox • Theme
// ============================================================================

(function () {
  let currentLang = localStorage.getItem('nadtasit-lang') || 'th';
  let activeCertCategory = 'all';
  let activeDemoId = 'smart-mra';
  let showAllActivities = false;
  let showAllCertificates = false;
  let lightboxState = { slides: [], index: 0, icon: 'image' };

  function getItemSlides(item, fallbackCaption = '') {
    if (Array.isArray(item.images) && item.images.length) {
      return item.images
        .map((im) => (typeof im === 'string' ? { src: im, caption: fallbackCaption } : { src: im.src, caption: im.caption || fallbackCaption }))
        .filter((im) => im && im.src);
    }
    return item.image ? [{ src: item.image, caption: fallbackCaption }] : [];
  }

  function renderGalleryLightboxSlide() {
    const wrap = document.getElementById('lightbox-image-wrap');
    if (!wrap || !lightboxState.slides.length) return;
    const { slides, index, icon } = lightboxState;
    const cur = slides[index] || slides[0];
    const multi = slides.length > 1;

    wrap.innerHTML = `
      <div class="relative w-full">
        ${createSmartImageHTML({
          src: cur.src,
          alt: cur.caption || '',
          icon,
          darkBg: true,
          isLightbox: true
        })}
        ${
          multi
            ? `
          <button type="button" onclick="stepGalleryLightbox(-1)" aria-label="รูปก่อนหน้า"
            class="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white border border-white/20 flex items-center justify-center shadow-lg transition">
            <i data-lucide="chevron-left" class="w-5 h-5"></i>
          </button>
          <button type="button" onclick="stepGalleryLightbox(1)" aria-label="รูปถัดไป"
            class="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white border border-white/20 flex items-center justify-center shadow-lg transition">
            <i data-lucide="chevron-right" class="w-5 h-5"></i>
          </button>
          <div class="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 px-3 py-0.5 rounded-full bg-slate-900/80 text-white text-xs font-bold border border-white/15 backdrop-blur-sm">
            ${index + 1} / ${slides.length}
          </div>
        `
            : ''
        }
      </div>
      ${
        cur.caption && multi
          ? `<div class="px-4 py-2 text-center text-xs text-slate-200 bg-slate-900/95 border-t border-slate-800">${cur.caption}</div>`
          : ''
      }
      ${
        multi
          ? `
        <div class="px-3 py-2.5 bg-slate-950 border-t border-slate-800 flex items-center justify-center gap-2 overflow-x-auto no-scrollbar">
          ${slides
            .map(
              (s, i) => `
            <button type="button" onclick="goGalleryLightbox(${i})"
              class="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 shrink-0 transition ${
                i === index ? 'border-sky-400 scale-105 shadow-md' : 'border-slate-700 opacity-60 hover:opacity-100'
              }">
              <img src="${s.src}" alt="" class="w-full h-full object-cover" />
            </button>
          `
            )
            .join('')}
        </div>
      `
          : ''
      }
    `;
    lucide.createIcons();
  }

  window.stepGalleryLightbox = function (delta) {
    if (!lightboxState.slides.length) return;
    lightboxState.index = (lightboxState.index + delta + lightboxState.slides.length) % lightboxState.slides.length;
    renderGalleryLightboxSlide();
  };

  window.goGalleryLightbox = function (idx) {
    if (idx < 0 || idx >= lightboxState.slides.length) return;
    lightboxState.index = idx;
    renderGalleryLightboxSlide();
  };

  function openGalleryLightbox({ category, title, issuer, date, slides, icon = 'image' }) {
    if (!slides || !slides.length) return;
    lightboxState = { slides, index: 0, icon };
    document.getElementById('lightbox-category').textContent = category || '';
    document.getElementById('lightbox-title').textContent = title || '';
    document.getElementById('lightbox-issuer').textContent = issuer || '';
    document.getElementById('lightbox-date').textContent = date || '';
    renderGalleryLightboxSlide();

    const box = document.getElementById('cert-lightbox');
    box.classList.remove('hidden');
    box.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  const getData = () => PORTFOLIO_DATA[currentLang] || PORTFOLIO_DATA.th;

  // ---------- Style Maps ----------
  const badgeStyles = {
    sky: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25',
    teal: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border border-blue-500/25',
    emerald: 'bg-emerald-500/12 text-blue-800 dark:text-emerald-300 border border-emerald-500/25',
    amber: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25'
  };

  const metricStyles = {
    amber: 'text-amber-600 dark:text-amber-400',
    sky: 'text-sky-600 dark:text-sky-400',
    teal: 'text-blue-600 dark:text-blue-400',
    emerald: 'text-blue-700 dark:text-emerald-400'
  };

  // ---------- Helper: Nested Key Lookup ----------
  function getNested(obj, path) {
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : null), obj);
  }

  // ---------- Apply Static i18n Labels ----------
  function applyI18n() {
    const { ui } = getData();
    document.documentElement.lang = currentLang;
    document.getElementById('lang-label').textContent = currentLang.toUpperCase();

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const val = getNested(ui, el.getAttribute('data-i18n'));
      if (val !== null && val !== undefined) el.textContent = val;
    });
  }

  // ---------- Smart Image with Auto-Fallback Placeholder & Optional Document Watermark ----------
  function createSmartImageHTML({ src, alt, hint, icon = 'image', aspectClass = 'aspect-[16/10]', darkBg = false, fit = 'contain', isLightbox = false, watermark = false }) {
    const fileName = src.split('/').pop();
    const labelText = hint || fileName;
    const textMuted = darkBg ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400';
    const textMain = darkBg ? 'text-slate-200' : 'text-slate-700 dark:text-slate-200';
    const containerBg = darkBg ? 'bg-slate-950' : 'bg-slate-100/90 dark:bg-slate-900/90';
    const wmHtml = watermark
      ? `<div class="doc-watermark" aria-hidden="true"><span>ใช้สำหรับแสดงผลงานเท่านั้น</span><span>ใช้สำหรับแสดงผลงานเท่านั้น</span></div>`
      : '';
    const protectClass = watermark ? 'protected-doc' : '';
    const protectAttr = watermark ? 'oncontextmenu="return false"' : '';

    if (isLightbox) {
      return `
        <div ${protectAttr} class="relative w-full min-h-[260px] flex items-center justify-center p-2 sm:p-3 ${containerBg} ${protectClass}">
          <img
            src="${src}"
            alt="${alt}"
            draggable="${watermark ? 'false' : 'true'}"
            class="max-h-[72dvh] max-w-full w-auto h-auto object-contain rounded-lg relative z-10 mx-auto"
            onload="this.nextElementSibling.style.display='none'"
            onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
          />
          <div class="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-2">
            <div class="w-11 h-11 rounded-2xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-400">
              <i data-lucide="${icon}" class="w-5 h-5"></i>
            </div>
            <div class="text-xs font-semibold ${textMain} max-w-[260px]">${alt}</div>
            <div class="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-800/90 ${textMuted}">
              ${currentLang === 'en' ? 'Official document image pending upload' : 'เอกสารรับรอง (อยู่ระหว่างอัปโหลดภาพ)'}
            </div>
          </div>
          ${wmHtml}
        </div>
      `;
    }

    const imgFitClass =
      fit === 'cover'
        ? 'w-full h-full object-cover object-center'
        : 'w-full h-full object-contain p-2 drop-shadow-md transition-transform duration-300 group-hover:scale-[1.02]';

    return `
      <div ${protectAttr} class="relative w-full ${aspectClass} overflow-hidden ${containerBg} placeholder-surface flex items-center justify-center ${protectClass}">
        ${
          fit !== 'cover'
            ? `<img src="${src}" alt="" aria-hidden="true" loading="lazy"
                class="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-35 dark:opacity-25 pointer-events-none select-none"
                onerror="this.style.display='none'" />`
            : ''
        }
        <img
          src="${src}"
          alt="${alt}"
          loading="lazy"
          draggable="${watermark ? 'false' : 'true'}"
          class="${imgFitClass} relative z-10"
          onload="this.nextElementSibling.style.display='none'"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
        />
        <div class="absolute inset-0 flex flex-col items-center justify-center p-4 text-center gap-2 z-20">
          <div class="w-11 h-11 rounded-2xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <i data-lucide="${icon}" class="w-5 h-5"></i>
          </div>
          <div class="text-xs font-semibold ${textMain} line-clamp-2 max-w-[220px]">${alt}</div>
          <div class="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800/80 ${textMuted}">
            ${currentLang === 'en' ? 'Document pending upload' : 'รออัปโหลดเอกสารรับรอง'}
          </div>
        </div>
        ${wmHtml}
      </div>
    `;
  }

  // ---------- Render Hero & Profile ----------
  function renderProfile() {
    const { profile, highlights, ui } = getData();
    document.getElementById('hero-license-no').textContent = profile.license.number;
    document.getElementById('hero-name-th').textContent = profile.nameTh;
    document.getElementById('hero-name-en').textContent = profile.nameEn;
    document.getElementById('hero-subtitle').textContent = `${profile.role} • ${profile.subtitle}`;
    document.getElementById('hero-objective').textContent = profile.careerObjective;

    document.getElementById('profile-photo-container').innerHTML = `
      <div class="relative w-full h-full placeholder-surface flex items-center justify-center">
        <img
          src="${profile.photo}"
          alt="${profile.nameTh}"
          class="w-full h-full object-cover object-top relative z-10"
          onload="this.nextElementSibling.style.display='none'"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
        />
        <div class="absolute inset-0 flex flex-col items-center justify-center p-5 text-center gap-3">
          <div class="w-20 h-20 rounded-full bg-gradient-to-br from-blue-600 to-sky-700 text-white flex items-center justify-center text-2xl font-bold shadow-md">
            ${profile.initials}
          </div>
          <div>
            <div class="text-xs font-semibold text-slate-700 dark:text-slate-200">${ui.hero.photoPlaceholderTitle}</div>
            <div class="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800">
              ${profile.photo}
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('personal-info-list').innerHTML = profile.personal
      .map(
        (item) => `
        <div class="flex items-start gap-2.5">
          <i data-lucide="${item.icon}" class="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"></i>
          <div class="min-w-0">
            <span class="text-slate-500 dark:text-slate-400">${item.label}:</span>
            <span class="font-medium text-slate-800 dark:text-slate-200 ml-1">${item.value}</span>
          </div>
        </div>
      `
      )
      .join('');

    const metricCards = [
      { bar: 'from-amber-400 to-orange-500', tint: 'from-amber-50/90 to-white/95 dark:from-amber-950/35 dark:to-slate-900/90', border: 'border-amber-200/80 dark:border-amber-800/50', text: 'text-amber-600 dark:text-amber-400', icon: 'award' },
      { bar: 'from-blue-600 to-indigo-600', tint: 'from-blue-50/90 to-white/95 dark:from-blue-950/40 dark:to-slate-900/90', border: 'border-blue-200/80 dark:border-blue-800/50', text: 'text-blue-700 dark:text-blue-400', icon: 'code-2' },
      { bar: 'from-sky-400 to-cyan-500', tint: 'from-sky-50/90 to-white/95 dark:from-sky-950/40 dark:to-slate-900/90', border: 'border-sky-200/80 dark:border-sky-800/50', text: 'text-sky-600 dark:text-sky-400', icon: 'book-open' },
      { bar: 'from-emerald-400 to-teal-500', tint: 'from-emerald-50/90 to-white/95 dark:from-emerald-950/35 dark:to-slate-900/90', border: 'border-emerald-200/80 dark:border-emerald-800/50', text: 'text-emerald-600 dark:text-emerald-400', icon: 'cpu' }
    ];

    document.getElementById('highlights-grid').innerHTML = highlights
      .map((h, i) => {
        const st = metricCards[i % metricCards.length];
        return `
        <div class="bento-card overflow-hidden rounded-2xl border ${st.border} bg-gradient-to-br ${st.tint} p-3 sm:p-4 shadow-sm flex flex-col justify-between gap-1">
          <div class="absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${st.bar}"></div>
          <div class="flex items-center justify-between gap-1.5">
            <div class="text-lg sm:text-2xl font-extrabold tracking-tight ${st.text}">${h.value}</div>
            <i data-lucide="${st.icon}" class="w-4 h-4 ${st.text} opacity-75 shrink-0"></i>
          </div>
          <div class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">${h.label}</div>
          <div class="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug line-clamp-3">${h.sub}</div>
        </div>
      `;
      })
      .join('');
  }

  // ---------- Render Innovations (Vibrant Color-Coded Cards) ----------
  function renderInnovations() {
    const { innovations, ui } = getData();
    const innoThemes = [
      { topBar: 'from-blue-600 via-sky-500 to-cyan-400', tint: 'from-white via-white to-sky-50/60 dark:from-slate-900/90 dark:to-blue-950/25', border: 'border-sky-200/85 dark:border-slate-800 hover:border-sky-400', numBg: 'bg-gradient-to-r from-blue-600 to-sky-500' },
      { topBar: 'from-emerald-500 via-teal-500 to-cyan-400', tint: 'from-white via-white to-emerald-50/60 dark:from-slate-900/90 dark:to-emerald-950/25', border: 'border-emerald-200/85 dark:border-slate-800 hover:border-emerald-400', numBg: 'bg-gradient-to-r from-emerald-600 to-teal-500' },
      { topBar: 'from-violet-600 via-purple-500 to-fuchsia-400', tint: 'from-white via-white to-violet-50/60 dark:from-slate-900/90 dark:to-violet-950/25', border: 'border-violet-200/85 dark:border-slate-800 hover:border-violet-400', numBg: 'bg-gradient-to-r from-violet-600 to-fuchsia-500' },
      { topBar: 'from-amber-500 via-orange-500 to-yellow-400', tint: 'from-white via-white to-amber-50/65 dark:from-slate-900/90 dark:to-amber-950/25', border: 'border-amber-200/85 dark:border-slate-800 hover:border-amber-400', numBg: 'bg-gradient-to-r from-amber-500 to-orange-500' },
      { topBar: 'from-rose-500 via-pink-500 to-orange-400', tint: 'from-white via-white to-rose-50/55 dark:from-slate-900/90 dark:to-rose-950/25', border: 'border-rose-200/85 dark:border-slate-800 hover:border-rose-400', numBg: 'bg-gradient-to-r from-rose-500 to-pink-500' },
      { topBar: 'from-indigo-600 via-blue-500 to-teal-400', tint: 'from-white via-white to-indigo-50/60 dark:from-slate-900/90 dark:to-indigo-950/25', border: 'border-indigo-200/85 dark:border-slate-800 hover:border-indigo-400', numBg: 'bg-gradient-to-r from-indigo-600 to-blue-500' }
    ];

    document.getElementById('innovations-grid').innerHTML = innovations
      .map((item, idx) => {
        const coverImg = item.images[0];
        const th = innoThemes[idx % innoThemes.length];
        const isPatent = item.id === 'patent-27248';
        const statusBadgeClass = item.hasLiveDemo
          ? 'bg-emerald-500 text-white'
          : isPatent
            ? 'bg-amber-400 text-slate-950'
            : 'bg-sky-600 text-white';
        const statusBadgeLabel = item.hasLiveDemo
          ? (ui.sections.badgeLiveDemo || 'Live Demo')
          : isPatent
            ? (ui.sections.badgePatent || 'อนุสิทธิบัตร / สิ่งประดิษฐ์')
            : (currentLang === 'en' ? 'Software Copyright (DIP)' : 'ลิขสิทธิ์ซอฟต์แวร์ (DIP)');

        return `
          <article class="bento-card relative group rounded-3xl border ${th.border} bg-gradient-to-br ${th.tint} overflow-hidden shadow-sm hover:shadow-lg flex flex-col print-border">
            <div class="h-1.5 w-full bg-gradient-to-r ${th.topBar}"></div>
            <div class="flex flex-wrap items-center justify-between gap-1.5 px-3.5 py-2.5 bg-white/85 dark:bg-slate-900/85 border-b border-slate-200/70 dark:border-slate-800">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${th.numBg} text-white shadow-sm">
                #${item.number} • ${item.category}
              </span>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-sm ${statusBadgeClass}">
                ${statusBadgeLabel}
              </span>
            </div>
            <div onclick="openInnovationModal('${item.id}')" class="relative border-b border-slate-200/80 dark:border-slate-800 cursor-pointer">
              ${createSmartImageHTML({
                src: coverImg.src,
                alt: coverImg.caption,
                icon: isPatent ? 'file-badge' : 'monitor-smartphone',
                aspectClass: 'aspect-[16/9]',
                watermark: isPatent
              })}
            </div>

            <div class="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
              <div onclick="openInnovationModal('${item.id}')" class="space-y-2.5 cursor-pointer">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeStyles[item.badgeColor]}">
                  ${item.badge}
                </span>
                <h3 class="text-lg font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
                  ${item.title}
                </h3>
                <p class="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">${item.subtitle}</p>
                <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">${item.summary}</p>
              </div>

              ${
                item.impactMetrics
                  ? `
                <!-- Real-world Impact Metrics Box -->
                <div class="grid grid-cols-1 gap-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-sky-50/90 to-emerald-50/60 dark:from-blue-950/40 dark:to-emerald-950/25 border border-sky-200/80 dark:border-blue-900/60 text-[11px] leading-snug">
                  <div><span class="font-bold text-blue-800 dark:text-blue-300">${ui.sections.impactStatusLabel || 'สถานะ/พื้นที่ใช้งานจริง'}:</span> <span class="text-slate-700 dark:text-slate-200">${item.impactMetrics.status}</span></div>
                  <div><span class="font-bold text-indigo-800 dark:text-indigo-300">${ui.sections.impactProblemLabel || 'ปัญหาที่แก้ไข'}:</span> <span class="text-slate-700 dark:text-slate-200">${item.impactMetrics.problem}</span></div>
                  <div><span class="font-bold text-emerald-700 dark:text-emerald-300">${ui.sections.impactResultLabel || 'ผลลัพธ์เชิงตัวเลข'}:</span> <span class="font-bold text-slate-900 dark:text-slate-100">${item.impactMetrics.result}</span></div>
                </div>
              `
                  : ''
              }

              <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                <button type="button" onclick="openInnovationModal('${item.id}')"
                  class="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:border-blue-400 hover:text-blue-700 transition">
                  <span>${ui.sections.viewDetail} (${item.images.length})</span>
                  <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
                </button>
                ${
                  item.hasLiveDemo
                    ? `<button type="button" onclick="openLiveDemo('${item.id}')"
                        class="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white text-xs font-bold shadow-sm transition">
                        <i data-lucide="play" class="w-3.5 h-3.5"></i>
                        <span>${ui.sections.tryDemo}</span>
                      </button>`
                    : ''
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // ---------- Render Publication ----------
  function renderPublication() {
    const { publication } = getData();
    document.getElementById('pub-badge').textContent = publication.badge;
    document.getElementById('pub-title').textContent = `“${publication.title}”`;
    document.getElementById('pub-journal').textContent = publication.journal;
    const fwEl = document.getElementById('pub-fieldwork');
    if (fwEl) fwEl.textContent = publication.fieldworkSummary || '';

    document.getElementById('fieldwork-photos').innerHTML = publication.fieldPhotos
      .map(
        (p, idx) => `
        <div class="group relative rounded-2xl overflow-hidden border border-blue-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-md hover:shadow-lg transition-all duration-300">
          <div class="overflow-hidden">
            ${createSmartImageHTML({
              src: p.src,
              alt: p.caption,
              icon: 'camera',
              aspectClass: 'aspect-[16/9]'
            })}
          </div>
          ${
            p.caption
              ? `<div class="px-3.5 py-2.5 bg-gradient-to-r ${
                  idx === 0
                    ? 'from-blue-600/95 to-sky-600/95'
                    : 'from-emerald-600/95 to-teal-600/95'
                } text-white text-xs font-medium flex items-center gap-2">
                  <i data-lucide="${idx === 0 ? 'file-text' : 'map-pin'}" class="w-3.5 h-3.5 shrink-0 opacity-90"></i>
                  <span class="line-clamp-1">${p.caption}</span>
                </div>`
              : ''
          }
        </div>
      `
      )
      .join('');
  }

  // ---------- Render Experience, Education & Skills ----------
  function renderCareerAndSkills() {
    const { experience, education, skills, ui } = getData();

    const expPalettes = [
      {
        topBar: 'from-blue-600 via-sky-500 to-indigo-600',
        tint: 'from-blue-50/85 via-white to-sky-50/60 dark:from-blue-950/40 dark:via-slate-900/90 dark:to-sky-950/25',
        border: 'border-blue-200/85 dark:border-blue-800/60',
        iconBg: 'from-blue-600 to-indigo-600',
        icon: 'hospital',
        orgText: 'text-blue-700 dark:text-sky-400',
        badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/40',
        checkColor: 'text-blue-600 dark:text-sky-400'
      },
      {
        topBar: 'from-teal-500 via-emerald-500 to-cyan-500',
        tint: 'from-teal-50/80 via-white to-emerald-50/50 dark:from-teal-950/35 dark:via-slate-900/90 dark:to-emerald-950/20',
        border: 'border-teal-200/85 dark:border-teal-800/60',
        iconBg: 'from-teal-500 to-emerald-600',
        icon: 'building-2',
        orgText: 'text-teal-700 dark:text-teal-400',
        badge: 'bg-teal-500/12 text-teal-800 dark:text-teal-300 border border-teal-400/35',
        checkColor: 'text-teal-600 dark:text-teal-400'
      }
    ];

    document.getElementById('experience-list').innerHTML = experience
      .map((exp, idx) => {
        const st = expPalettes[exp.current ? 0 : Math.min(idx, expPalettes.length - 1)];
        let orgLogo = exp.logo;
        if (orgLogo === undefined) {
          const txt = `${exp.organization || ''} ${exp.department || ''}`;
          if (/โนนศิลา|Non Sila/i.test(txt)) orgLogo = 'assets/logo-nonsila.png';
          else if (/พระสมุทรเจดีย์|Phra Samut/i.test(txt)) orgLogo = 'assets/logo-phrasamut.png';
          else orgLogo = '';
        }
        const badgeVisual = orgLogo
          ? `<div class="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800/95 border border-emerald-200/80 dark:border-slate-700 p-1.5 shadow-sm flex items-center justify-center shrink-0">
              <img src="${orgLogo}" alt="${exp.organization}" loading="lazy" class="w-full h-full object-contain" />
            </div>`
          : `<div class="w-11 h-11 rounded-2xl bg-gradient-to-br ${st.iconBg} text-white shadow-md flex items-center justify-center shrink-0">
              <i data-lucide="${st.icon}" class="w-5 h-5"></i>
            </div>`;
        return `
        <div class="bento-card relative overflow-hidden rounded-2xl border ${st.border} bg-gradient-to-br ${st.tint} p-5 sm:p-6 shadow-sm hover:shadow-md transition-all space-y-4 print-border">
          <div class="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r ${st.topBar}"></div>
          <div class="flex flex-wrap items-start justify-between gap-3 pt-1">
            <div class="flex items-start gap-3.5 min-w-0">
              ${badgeVisual}
              <div class="min-w-0">
                <h4 class="font-extrabold text-slate-900 dark:text-white text-base leading-snug">${exp.role}</h4>
                <div class="text-sm font-bold ${st.orgText} mt-0.5">${exp.organization}</div>
                <div class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${exp.department}</div>
              </div>
            </div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shrink-0 ${st.badge}">
              ${exp.current ? '<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>' : '<i data-lucide="calendar" class="w-3 h-3"></i>'}
              <span>${exp.period}</span>
            </span>
          </div>
          <ul class="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
            ${exp.duties
              .map(
                (d) => `
              <li class="flex items-start gap-2.5">
                <i data-lucide="check-circle-2" class="w-4 h-4 ${st.checkColor} shrink-0 mt-0.5"></i>
                <span>${d}</span>
              </li>
            `
              )
              .join('')}
          </ul>
        </div>
      `;
      })
      .join('');

    const eduThemes = {
      blue: {
        bar: 'from-sky-500 via-blue-600 to-amber-400',
        tint: 'from-sky-50/90 via-white to-blue-50/70 dark:from-sky-950/40 dark:via-slate-900/90 dark:to-blue-950/30',
        border: 'border-sky-200/90 dark:border-sky-800/60',
        periodBadge: 'bg-blue-600/12 text-blue-700 dark:text-sky-300 border border-blue-400/30',
        detailBg: 'bg-blue-50/90 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border-blue-200/80 dark:border-blue-800/60'
      },
      purple: {
        bar: 'from-purple-600 via-violet-500 to-amber-400',
        tint: 'from-purple-50/90 via-white to-amber-50/50 dark:from-purple-950/40 dark:via-slate-900/90 dark:to-amber-950/20',
        border: 'border-purple-200/90 dark:border-purple-800/60',
        periodBadge: 'bg-purple-600/12 text-purple-800 dark:text-purple-300 border border-purple-400/30',
        detailBg: 'bg-gradient-to-r from-purple-50 to-amber-50 dark:from-purple-950/60 dark:to-amber-950/40 text-purple-900 dark:text-amber-200 border-purple-200/80 dark:border-purple-800/60'
      },
      green: {
        bar: 'from-emerald-500 via-green-500 to-yellow-400',
        tint: 'from-emerald-50/90 via-white to-yellow-50/50 dark:from-emerald-950/35 dark:via-slate-900/90 dark:to-yellow-950/20',
        border: 'border-emerald-200/90 dark:border-emerald-800/60',
        periodBadge: 'bg-emerald-600/12 text-emerald-800 dark:text-emerald-300 border border-emerald-400/30',
        detailBg: 'bg-emerald-50/90 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200/80 dark:border-emerald-800/60'
      }
    };

    function resolveEduLogosAndTheme(edu) {
      let logos = Array.isArray(edu.logos) ? edu.logos.filter((lg) => lg && lg.src) : null;
      let themeKey = edu.theme || null;
      const text = `${edu.institution || ''} ${edu.degree || ''}`;
      if (logos === null) {
        if (/วาปีปทุม|Wapi Pathum/i.test(text)) {
          logos = [{ src: 'assets/logo-wapipathum.png', alt: 'โรงเรียนวาปีปทุม' }];
          themeKey = themeKey || 'green';
        } else if (/ปริญญาโท|Master/i.test(text)) {
          logos = [
            { src: 'assets/logo-pbri.png', alt: 'สถาบันพระบรมราชชนก' },
            { src: 'assets/logo-scphkk.png', alt: 'วสส.ขอนแก่น' }
          ];
          themeKey = themeKey || 'blue';
        } else if (/สิรินธร|Sirindhorn/i.test(text)) {
          logos = [
            { src: 'assets/logo-scphkk.png', alt: 'วสส.ขอนแก่น' },
            { src: 'assets/logo-pbri.png', alt: 'สถาบันพระบรมราชชนก' }
          ];
          themeKey = themeKey || 'purple';
        }
      }
      return { logos: logos || [], theme: eduThemes[themeKey || (edu.current ? 'blue' : 'purple')] };
    }

    document.getElementById('education-list').innerHTML = education
      .map((edu) => {
        const { logos, theme } = resolveEduLogosAndTheme(edu);
        const logoHtml = logos.length
          ? `<div class="flex items-center gap-1.5 shrink-0">
              ${logos
                .map(
                  (lg) => `
                <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white dark:bg-slate-800/95 border border-slate-200/80 dark:border-slate-700 p-1.5 shadow-sm flex items-center justify-center shrink-0">
                  <img src="${lg.src}" alt="${lg.alt || edu.institution}" loading="lazy" class="w-full h-full object-contain" />
                </div>
              `
                )
                .join('')}
            </div>`
          : '';

        return `
        <div class="bento-card relative overflow-hidden rounded-2xl border ${theme.border} bg-gradient-to-br ${theme.tint} p-4 sm:p-5 shadow-sm hover:shadow-md transition-all print-border">
          <div class="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r ${theme.bar}"></div>
          <div class="flex items-start gap-3.5 pt-1">
            ${logoHtml}
            <div class="min-w-0 flex-1 space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${theme.periodBadge}">${edu.period}</span>
                ${
                  edu.current
                    ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-sm">
                        <span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                        <span>${ui.sections.studyingBadge}</span>
                      </span>`
                    : ''
                }
              </div>
              <h4 class="font-extrabold text-sm sm:text-[15px] text-slate-900 dark:text-white leading-snug">${edu.degree}</h4>
              <div class="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 leading-snug">${edu.institution}</div>
              ${
                edu.detail
                  ? `<div class="flex items-start gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border ${theme.detailBg} mt-1 leading-snug break-words">
                      <i data-lucide="sparkles" class="w-3.5 h-3.5 shrink-0 mt-0.5"></i>
                      <span class="min-w-0">${edu.detail}</span>
                    </div>`
                  : ''
              }
            </div>
          </div>
        </div>
      `;
      })
      .join('');

    const skillPalettes = [
      {
        topBar: 'from-blue-600 via-sky-500 to-indigo-600',
        glow: 'bg-blue-400/15',
        iconBg: 'from-blue-600 to-indigo-600',
        cardTint: 'from-blue-50/85 via-white to-indigo-50/60 dark:from-blue-950/40 dark:via-slate-900/90 dark:to-indigo-950/30',
        border: 'border-blue-200/90 dark:border-blue-800/60',
        numText: 'text-blue-600/20 dark:text-blue-400/20',
        dot: 'bg-blue-500',
        tag: 'bg-white/95 dark:bg-blue-950/75 text-blue-800 dark:text-blue-200 border-blue-200/90 dark:border-blue-800/70 hover:bg-blue-600 hover:text-white hover:border-blue-600'
      },
      {
        topBar: 'from-violet-600 via-purple-500 to-fuchsia-500',
        glow: 'bg-violet-400/15',
        iconBg: 'from-violet-600 to-fuchsia-600',
        cardTint: 'from-violet-50/85 via-white to-fuchsia-50/55 dark:from-violet-950/40 dark:via-slate-900/90 dark:to-fuchsia-950/25',
        border: 'border-violet-200/90 dark:border-violet-800/60',
        numText: 'text-violet-600/20 dark:text-violet-400/20',
        dot: 'bg-violet-500',
        tag: 'bg-white/95 dark:bg-violet-950/75 text-violet-800 dark:text-violet-200 border-violet-200/90 dark:border-violet-800/70 hover:bg-violet-600 hover:text-white hover:border-violet-600'
      },
      {
        topBar: 'from-emerald-500 via-teal-500 to-cyan-500',
        glow: 'bg-emerald-400/15',
        iconBg: 'from-emerald-500 to-teal-600',
        cardTint: 'from-emerald-50/85 via-white to-teal-50/60 dark:from-emerald-950/40 dark:via-slate-900/90 dark:to-teal-950/25',
        border: 'border-emerald-200/90 dark:border-emerald-800/60',
        numText: 'text-emerald-600/20 dark:text-emerald-400/20',
        dot: 'bg-emerald-500',
        tag: 'bg-white/95 dark:bg-emerald-950/75 text-emerald-800 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-800/70 hover:bg-emerald-600 hover:text-white hover:border-emerald-600'
      },
      {
        topBar: 'from-amber-500 via-orange-500 to-rose-500',
        glow: 'bg-amber-400/15',
        iconBg: 'from-amber-500 to-orange-500',
        cardTint: 'from-amber-50/85 via-white to-orange-50/60 dark:from-amber-950/35 dark:via-slate-900/90 dark:to-orange-950/25',
        border: 'border-amber-200/90 dark:border-amber-800/60',
        numText: 'text-amber-600/20 dark:text-amber-400/20',
        dot: 'bg-amber-500',
        tag: 'bg-white/95 dark:bg-amber-950/75 text-amber-900 dark:text-amber-200 border-amber-200/90 dark:border-amber-800/70 hover:bg-amber-500 hover:text-white hover:border-amber-500'
      }
    ];

    document.getElementById('skills-grid').innerHTML = skills
      .map((sk, i) => {
        const p = skillPalettes[i % skillPalettes.length];
        const num = String(i + 1).padStart(2, '0');
        return `
        <div class="bento-card relative overflow-hidden rounded-2xl border ${p.border} bg-gradient-to-br ${p.cardTint} p-5 sm:p-6 shadow-sm hover:shadow-md transition-all space-y-3.5 print-border">
          <div class="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r ${p.topBar}"></div>
          <div class="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full ${p.glow} blur-2xl"></div>
          <div class="relative flex items-center justify-between gap-3 pt-1">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-11 rounded-2xl bg-gradient-to-br ${p.iconBg} text-white shadow-md flex items-center justify-center shrink-0">
                <i data-lucide="${sk.icon}" class="w-5 h-5"></i>
              </div>
              <h4 class="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">${sk.title}</h4>
            </div>
            <span class="text-2xl font-black tracking-tight ${p.numText} select-none shrink-0">${num}</span>
          </div>
          <p class="relative text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${sk.desc}</p>
          <div class="relative flex flex-wrap gap-2 pt-1">
            ${sk.tags
              .map(
                (t) => `
              <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-2xs transition-colors duration-200 ${p.tag}">
                <span class="w-1.5 h-1.5 rounded-full ${p.dot} shrink-0"></span>
                <span>${t}</span>
              </span>
            `
              )
              .join('')}
          </div>
        </div>
      `;
      })
      .join('');
  }

  // ---------- Render Certificates ----------
  function renderCertFilters() {
    const { certificates, ui } = getData();
    document.getElementById('cert-filters').innerHTML = ui.certCategories
      .map((cat) => {
        const label = cat.id === 'all' ? `${cat.label} (${certificates.length})` : cat.label;
        return `
          <button type="button" onclick="filterCertificates('${cat.id}')"
            class="whitespace-nowrap min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition border ${
              activeCertCategory === cat.id
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-white/90 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500'
            }">${label}</button>
        `;
      })
      .join('');
  }

  function renderCertificates() {
    const { certificates, additionalTrainings } = getData();
    const list =
      activeCertCategory === 'all'
        ? certificates
        : certificates.filter((c) => c.category === activeCertCategory);

    const CERT_INIT = 6;
    const isExpandable = activeCertCategory === 'all' && list.length > CERT_INIT;
    const visibleList = isExpandable && !showAllCertificates ? list.slice(0, CERT_INIT) : list;

    const certCatThemes = {
      ip: { bar: 'from-amber-400 via-orange-500 to-yellow-400', badge: 'bg-amber-100/90 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300/70', tint: 'from-white via-white to-amber-50/55 dark:from-slate-900/90 dark:to-amber-950/20', border: 'border-amber-200/80 dark:border-slate-800 hover:border-amber-400' },
      license: { bar: 'from-blue-600 via-sky-500 to-indigo-500', badge: 'bg-blue-100/90 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border-blue-300/70', tint: 'from-white via-white to-blue-50/55 dark:from-slate-900/90 dark:to-blue-950/20', border: 'border-blue-200/80 dark:border-slate-800 hover:border-blue-400' },
      health: { bar: 'from-emerald-500 via-teal-500 to-cyan-400', badge: 'bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300/70', tint: 'from-white via-white to-emerald-50/55 dark:from-slate-900/90 dark:to-emerald-950/20', border: 'border-emerald-200/80 dark:border-slate-800 hover:border-emerald-400' },
      tech: { bar: 'from-violet-600 via-purple-500 to-fuchsia-400', badge: 'bg-violet-100/90 dark:bg-violet-950/70 text-violet-800 dark:text-violet-300 border-violet-300/70', tint: 'from-white via-white to-violet-50/55 dark:from-slate-900/90 dark:to-violet-950/20', border: 'border-violet-200/80 dark:border-slate-800 hover:border-violet-400' }
    };
    const defaultCertTheme = { bar: 'from-sky-500 via-blue-500 to-indigo-500', badge: 'bg-sky-100/90 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border-sky-300/70', tint: 'from-white via-white to-sky-50/55 dark:from-slate-900/90 dark:to-sky-950/20', border: 'border-sky-200/80 dark:border-slate-800 hover:border-sky-400' };

    document.getElementById('certificates-grid').innerHTML = visibleList
      .map((cert) => {
        const ct = certCatThemes[cert.category] || defaultCertTheme;
        return `
        <article onclick="openCertLightbox('${cert.id}')"
          class="bento-card cursor-pointer group rounded-2xl border ${ct.border} bg-gradient-to-br ${ct.tint} overflow-hidden shadow-sm hover:shadow-md flex flex-col print-border">
          <div class="h-1 w-full bg-gradient-to-r ${ct.bar}"></div>
          <div class="relative border-b border-slate-200/80 dark:border-slate-800">
            ${createSmartImageHTML({
              src: cert.image,
              alt: cert.title,
              icon: 'award',
              aspectClass: 'aspect-[4/3]',
              watermark: true
            })}
            <span class="absolute top-2 right-2 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-900/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition no-print">
              <i data-lucide="zoom-in" class="w-3.5 h-3.5 sm:w-4 sm:h-4"></i>
            </span>
          </div>
          <div class="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
            <div class="space-y-1">
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border max-w-full truncate ${ct.badge}">${cert.categoryLabel}</span>
              <h4 class="font-bold text-xs sm:text-sm text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-sky-400 transition">${cert.title}</h4>
            </div>
            <div class="pt-1.5 border-t border-slate-200/70 dark:border-slate-800 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
              <div class="truncate">${cert.issuer}</div>
              <div class="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">${cert.date}</div>
            </div>
          </div>
        </article>
      `;
      })
      .join('');

    const moreCertWrap = document.getElementById('certificates-more-wrap');
    if (moreCertWrap) {
      if (isExpandable) {
        const remaining = list.length - CERT_INIT;
        moreCertWrap.innerHTML = `
          <button type="button" onclick="toggleAllCertificates()"
            class="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl border border-blue-300 dark:border-blue-800 bg-white/95 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-slate-800 text-blue-700 dark:text-sky-300 text-xs sm:text-sm font-bold shadow-sm transition">
            <i data-lucide="${showAllCertificates ? 'chevron-up' : 'chevron-down'}" class="w-4 h-4"></i>
            <span>${
              showAllCertificates
                ? (currentLang === 'en' ? 'Show Fewer Certificates' : 'ย่อรายการเกียรติบัตร')
                : (currentLang === 'en' ? `View All Certificates (+${remaining} more • ${list.length} total)` : `ดูเกียรติบัตรและลิขสิทธิ์ทั้งหมด (+${remaining} ใบ • รวม ${list.length} ใบ)`)
            }</span>
          </button>
        `;
      } else {
        moreCertWrap.innerHTML = '';
      }
    }

    const addTrainEl = document.getElementById('additional-trainings-list');
    if (addTrainEl && Array.isArray(additionalTrainings)) {
      addTrainEl.innerHTML = additionalTrainings
        .map(
          (t) => `
          <li class="flex items-start gap-2.5 bg-white/80 dark:bg-slate-800/50 rounded-xl px-3 py-2 border border-sky-100 dark:border-slate-800">
            <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"></i>
            <span>${t}</span>
          </li>
        `
        )
        .join('');
    }

    lucide.createIcons();
  }

  window.filterCertificates = function (catId) {
    activeCertCategory = catId;
    renderCertFilters();
    renderCertificates();
  };

  window.toggleAllCertificates = function () {
    showAllCertificates = !showAllCertificates;
    renderCertificates();
  };

  window.toggleAllActivities = function () {
    showAllActivities = !showAllActivities;
    renderActivities();
    lucide.createIcons();
  };

  // ---------- Render Contact (Email Only — PDPA Safe) & QR ----------
  function renderContact() {
    const { profile, ui } = getData();
    document.getElementById('footer-motto').textContent = profile.motto;
    const emailEl = document.getElementById('contact-email');
    if (emailEl) emailEl.textContent = profile.contact.email;

    const mailtoLink = document.getElementById('mailto-link');
    if (mailtoLink) {
      mailtoLink.href = `mailto:${profile.contact.email}`;
      mailtoLink.onclick = () => {
        if (window.trackPortfolioEvent) window.trackPortfolioEvent('click_contact', 'mailto');
      };
    }

    const copyEmailBtn = document.getElementById('copy-email-btn');
    if (copyEmailBtn) {
      copyEmailBtn.onclick = () => {
        if (window.trackPortfolioEvent) window.trackPortfolioEvent('click_contact', 'copy_email');
        copyText(profile.contact.email, ui.sections.copiedEmail);
      };
    }

    const targetUrl =
      profile.contact.portfolioUrl ||
      (window.location.protocol.startsWith('http') ? window.location.href : 'https://non-ph.github.io/nadtasit-portfolio/');
    const qrBox = document.getElementById('qr-container');

    const shareBtn = document.getElementById('share-portfolio-btn');
    const shareLbl = document.getElementById('share-btn-label');
    if (shareLbl) {
      shareLbl.textContent = currentLang === 'en' ? 'Share / Copy Link' : 'แชร์ / คัดลอกลิงก์';
    }
    if (shareBtn) {
      shareBtn.onclick = async () => {
        if (navigator.share) {
          try {
            await navigator.share({
              title: document.title,
              url: targetUrl
            });
            return;
          } catch (_) {}
        }
        copyText(targetUrl, currentLang === 'en' ? 'Portfolio link copied!' : 'คัดลอกลิงก์แฟ้มผลงานแล้ว!');
      };
    }

    if (qrBox) {
      const qrApi = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(targetUrl)}`;
      qrBox.innerHTML = `<img src="${qrApi}" alt="QR Code" class="w-full h-full object-contain p-1" />`;
    }
  }

  // ---------- Innovation Detail Modal ----------
  window.openInnovationModal = function (id) {
    const { innovations, ui } = getData();
    const item = innovations.find((i) => i.id === id);
    if (!item) return;

    const badgeEl = document.getElementById('modal-badge');
    badgeEl.className = `inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold mb-1 ${badgeStyles[item.badgeColor]}`;
    badgeEl.textContent = item.badge;
    document.getElementById('modal-title').textContent = item.title;

    document.getElementById('modal-body').innerHTML = `
      <div class="space-y-2">
        <p class="text-sm font-semibold text-blue-700 dark:text-blue-400">${item.subtitle}</p>
        <p class="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">${item.summary}</p>
      </div>

      <div class="space-y-2.5">
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">${ui.modal.screenshots}</h4>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${item.images
            .map(
              (img) => `
            <div class="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
              ${createSmartImageHTML({ src: img.src, alt: img.caption, icon: 'image', aspectClass: 'aspect-[16/10]' })}
              <div class="px-3 py-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70">${img.caption}</div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="space-y-2">
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">${ui.modal.features}</h4>
        <ul class="space-y-2 text-sm text-slate-700 dark:text-slate-300">
          ${item.features
            .map(
              (f) => `
            <li class="flex items-start gap-2">
              <i data-lucide="check-circle-2" class="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"></i>
              <span>${f}</span>
            </li>
          `
            )
            .join('')}
        </ul>
      </div>

      <div class="rounded-2xl bg-blue-500/10 border border-blue-500/20 p-4 text-sm text-slate-800 dark:text-slate-200">
        <span class="font-bold text-blue-700 dark:text-blue-300">${ui.modal.impactLabel}</span>${item.impact}
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div class="flex flex-wrap gap-1.5">
          ${item.techStack
            .map(
              (tech) => `<span class="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">${tech}</span>`
            )
            .join('')}
        </div>
        <div class="flex flex-wrap gap-2">
          ${
            item.hasLiveDemo
              ? `<button type="button" onclick="closeInnovationModal(); openLiveDemo('${item.id}')"
                  class="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition">
                  <i data-lucide="play" class="w-4 h-4"></i>
                  <span>${ui.modal.launchDemo}</span>
                </button>`
              : ''
          }
          ${
            item.demoUrl
              ? `<a href="${item.demoUrl}" target="_blank" rel="noopener noreferrer"
                  class="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold transition">
                  <span>${ui.modal.openExternal}</span>
                  <i data-lucide="external-link" class="w-4 h-4"></i>
                </a>`
              : ''
          }
        </div>
      </div>
    `;

    const modal = document.getElementById('innovation-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    lucide.createIcons();
  };

  window.closeInnovationModal = function () {
    const modal = document.getElementById('innovation-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.style.overflow = '';
  };

  // ==========================================================================
  // INTERACTIVE LIVE DEMO SIMULATORS (3 REAL HEALTH SYSTEMS)
  // ==========================================================================
  window.openLiveDemo = function (systemId) {
    activeDemoId = systemId || 'smart-mra';
    const modal = document.getElementById('live-demo-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    renderLiveDemo();
  };

  window.switchLiveDemo = function (systemId) {
    activeDemoId = systemId;
    renderLiveDemo();
  };

  function closeLiveDemo() {
    const modal = document.getElementById('live-demo-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.style.overflow = '';
  }

  function renderLiveDemo() {
    const isEn = currentLang === 'en';
    document.getElementById('demo-modal-heading').textContent = isEn
      ? 'Interactive Live Demo — Public Health Digital Systems'
      : 'Interactive Live Demo — ทดลองใช้งาน 3 ระบบจริง';

    ['smart-mra', 'smart-hici', 'epi-triage'].forEach((id) => {
      const btn = document.getElementById('demo-tab-' + id);
      if (id === activeDemoId) {
        btn.className = 'whitespace-nowrap min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold border transition bg-blue-600 text-white border-blue-600 shadow-sm';
      } else {
        btn.className = 'whitespace-nowrap min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold border transition bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500';
      }
    });

    if (activeDemoId === 'smart-mra') renderSmartMraDemo(isEn);
    else if (activeDemoId === 'smart-hici') renderSmartHiCiDemo(isEn);
    else renderEpiTriageDemo(isEn);

    lucide.createIcons();
  }

  // --- DEMO 1: SMART MRA SIMULATOR ---
  function renderSmartMraDemo(isEn) {
    const criteria = [
      { id: 'c1', weight: 18, label: isEn ? '1. Discharge Summary: Principal Dx & Operation (ICD-10)' : '1. Discharge Summary: การวินิจฉัยหลักและหัตถการ (ICD-10)', checked: true },
      { id: 'c2', weight: 16, label: isEn ? '2. Informed Consent & Signed Authorization' : '2. Informed Consent & ใบยินยอมรับการรักษาครบถ้วน', checked: true },
      { id: 'c3', weight: 18, label: isEn ? '3. Physician History & Physical Examination' : '3. การซักประวัติและการตรวจร่างกายโดยแพทย์ (H&P)', checked: true },
      { id: 'c4', weight: 18, label: isEn ? '4. Progress Notes & Lab Evidence for CC/MCC' : '4. Progress Notes และหลักฐานผล Lab รองรับรหัส CC/MCC', checked: true },
      { id: 'c5', weight: 16, label: isEn ? '5. Doctor Orders & Medication Reconciliation' : '5. คำสั่งการรักษาแพทย์และการตรวจสอบรายการยา', checked: true },
      { id: 'c6', weight: 14, label: isEn ? '6. Nurses’ Notes & Vital Signs Continuity' : '6. บันทึกทางการพยาบาลและการติดตามสัญญาณชีพต่อเนื่อง', checked: false }
    ];

    const body = document.getElementById('live-demo-body');
    body.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs sm:text-sm">
          <div class="flex items-center gap-2 font-semibold text-blue-800 dark:text-emerald-300">
            <i data-lucide="shield-check" class="w-4 h-4 shrink-0"></i>
            <span>Zero-PII Guarantee (PDPA 100%): ${isEn ? 'No patient HN/AN or names stored' : 'ไม่จัดเก็บเลข HN/AN หรือชื่อผู้ป่วยตามคู่มือ สปสช.'}</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold text-xs">ว1.014332</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            <div class="text-xs text-slate-500 dark:text-slate-400">${isEn ? 'Obtained Score' : 'คะแนนที่ได้ (Sum Score)'}</div>
            <div id="mra-score" class="text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-1">86 / 100</div>
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            <div class="text-xs text-slate-500 dark:text-slate-400">${isEn ? 'Completeness (%)' : 'ความสมบูรณ์ (%)'}</div>
            <div id="mra-percent" class="text-2xl font-extrabold text-sky-600 dark:text-sky-400 mt-1">86.0%</div>
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            <div class="text-xs text-slate-500 dark:text-slate-400">${isEn ? 'NHSO Audit Grade' : 'ระดับคุณภาพ (เกณฑ์ผ่าน ≥ 80%)'}</div>
            <div id="mra-grade" class="text-lg font-extrabold text-blue-700 dark:text-emerald-400 mt-1">ดีเยี่ยม (ผ่านเกณฑ์)</div>
          </div>
        </div>

        <div class="space-y-2">
          <div class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            ${isEn ? 'Toggle IPD Audit Criteria to Recalculate Score Live:' : 'ทดลองติ๊ก/ยกเลิกเกณฑ์ตรวจประเมิน IPD เพื่อคำนวณคะแนนแบบ Real-time:'}
          </div>
          <div id="mra-checklist" class="grid grid-cols-1 gap-2">
            ${criteria
              .map(
                (c) => `
              <label class="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 cursor-pointer transition min-h-[48px]">
                <div class="flex items-center gap-3">
                  <input type="checkbox" data-weight="${c.weight}" ${c.checked ? 'checked' : ''}
                    class="mra-check w-5 h-5 accent-blue-600 rounded cursor-pointer" />
                  <span class="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200">${c.label}</span>
                </div>
                <span class="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">${c.weight} ${isEn ? 'pts' : 'คะแนน'}</span>
              </label>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    function recalcMra() {
      let sum = 0;
      document.querySelectorAll('.mra-check').forEach((cb) => {
        if (cb.checked) sum += Number(cb.dataset.weight);
      });
      document.getElementById('mra-score').textContent = `${sum} / 100`;
      document.getElementById('mra-percent').textContent = `${sum.toFixed(1)}%`;
      const gradeEl = document.getElementById('mra-grade');
      if (sum >= 80) {
        gradeEl.textContent = isEn ? 'Excellent (Passed ≥ 80%)' : 'ดีเยี่ยม (ผ่านเกณฑ์ สปสช.)';
        gradeEl.className = 'text-lg font-extrabold text-blue-700 dark:text-emerald-400 mt-1';
      } else {
        gradeEl.textContent = isEn ? 'Needs Improvement (< 80%)' : 'ต้องปรับปรุง (ต่ำกว่า 80%)';
        gradeEl.className = 'text-lg font-extrabold text-amber-600 dark:text-amber-400 mt-1';
      }
    }

    document.querySelectorAll('.mra-check').forEach((cb) => cb.addEventListener('change', recalcMra));
    recalcMra();
  }

  // --- DEMO 2: SMART HI CI ALERT DASHBOARD ---
  function renderSmartHiCiDemo(isEn) {
    const subdistricts = [
      { id: 'all', name: isEn ? 'All Non Sila District (46 Villages)' : 'ภาพรวม อ.โนนศิลา (46 หมู่บ้าน)', hi: 3.35, ci: 1.46, risk: 'watch', forecast: [3.15, 3.29, 3.20, 3.12] },
      { id: 'banhan', name: isEn ? 'Ban Han Sub-district (16 Villages)' : 'ต.บ้านหัน (16 หมู่บ้าน)', hi: 5.40, ci: 2.68, risk: 'high', forecast: [5.60, 5.85, 5.40, 5.10] },
      { id: 'pueaiyai', name: isEn ? 'Pueai Yai Sub-district (8 Villages)' : 'ต.เปือยใหญ่ (8 หมู่บ้าน)', hi: 3.59, ci: 0.68, risk: 'watch', forecast: [3.50, 3.45, 3.30, 3.10] },
      { id: 'nondaeng', name: isEn ? 'Non Daeng Sub-district (7 Villages)' : 'ต.โนนแดง (7 หมู่บ้าน)', hi: 3.25, ci: 1.49, risk: 'watch', forecast: [3.20, 3.15, 3.00, 2.85] },
      { id: 'nongplamo', name: isEn ? 'Nong Pla Mo Sub-district (8 Villages)' : 'ต.หนองปลาหมอ (8 หมู่บ้าน)', hi: 1.34, ci: 0.92, risk: 'normal', forecast: [1.30, 1.25, 1.20, 1.15] },
      { id: 'nonsila', name: isEn ? 'Non Sila Sub-district (7 Villages)' : 'ต.โนนศิลา (7 หมู่บ้าน)', hi: 0.75, ci: 0.18, risk: 'normal', forecast: [0.80, 0.78, 0.75, 0.70] }
    ];

    const body = document.getElementById('live-demo-body');
    body.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <label for="hici-select" class="text-xs font-bold text-slate-500 dark:text-slate-400">
              ${isEn ? 'Select Sub-district (Real Week 45/2026 Data):' : 'เลือกพื้นที่ตำบล (ข้อมูลจริงสัปดาห์ที่ 45/2569 อ.โนนศิลา):'}
            </label>
            <select id="hici-select" class="w-full sm:w-80 min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium">
              ${subdistricts.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
          <span class="self-start sm:self-end px-3 py-1 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-bold">
            ${isEn ? 'Coverage: 46/46 Villages (100%)' : 'ส่งรายงานครบ 46/46 หมู่บ้าน (100%)'}
          </span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            <div class="text-xs text-slate-500 dark:text-slate-400">House Index (HI)</div>
            <div id="hici-hi" class="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">3.35%</div>
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            <div class="text-xs text-slate-500 dark:text-slate-400">Container Index (CI)</div>
            <div id="hici-ci" class="text-2xl font-extrabold text-sky-600 dark:text-sky-400 mt-1">1.46%</div>
          </div>
          <div class="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            <div class="text-xs text-slate-500 dark:text-slate-400">${isEn ? 'Risk Level' : 'ระดับความเสี่ยง'}</div>
            <div id="hici-risk" class="text-lg font-extrabold mt-1">เฝ้าระวัง</div>
          </div>
        </div>

        <div class="space-y-2">
          <div class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            ${isEn ? '4-Week Predictive Risk Forecast (4W Forecast):' : 'พยากรณ์ความเสี่ยงค่า HI ล่วงหน้า 4 สัปดาห์ (4W Forecast):'}
          </div>
          <div id="hici-forecast-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-2.5"></div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <span class="text-xs text-slate-500 dark:text-slate-400">
            ${isEn ? 'Integrated with LINE Mohpromt Weekly Flex Alert' : 'เชื่อมต่อระบบส่ง Flex Message สรุปสถานการณ์ผ่าน LINE หมอพร้อม'}
          </span>
          <button type="button" id="hici-line-btn"
            class="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold transition">
            <i data-lucide="send" class="w-4 h-4"></i>
            <span>${isEn ? 'Simulate LINE Mohpromt Alert' : 'จำลองส่งแจ้งเตือน LINE หมอพร้อม'}</span>
          </button>
        </div>
      </div>
    `;

    function updateHiCi() {
      const selected = subdistricts.find((s) => s.id === document.getElementById('hici-select').value);
      document.getElementById('hici-hi').textContent = `${selected.hi.toFixed(2)}%`;
      document.getElementById('hici-ci').textContent = `${selected.ci.toFixed(2)}%`;

      const riskEl = document.getElementById('hici-risk');
      if (selected.risk === 'high') {
        riskEl.textContent = isEn ? 'High Risk (Action Needed)' : 'เสี่ยงสูง (เร่งควบคุมลูกน้ำ)';
        riskEl.className = 'text-lg font-extrabold text-rose-600 dark:text-rose-400 mt-1';
      } else if (selected.risk === 'watch') {
        riskEl.textContent = isEn ? 'Watchlist (Monitor)' : 'เฝ้าระวัง (ติดตามต่อเนื่อง)';
        riskEl.className = 'text-lg font-extrabold text-amber-600 dark:text-amber-400 mt-1';
      } else {
        riskEl.textContent = isEn ? 'Normal (Safe)' : 'ปกติ (ผ่านเกณฑ์)';
        riskEl.className = 'text-lg font-extrabold text-blue-700 dark:text-emerald-400 mt-1';
      }

      document.getElementById('hici-forecast-grid').innerHTML = selected.forecast
        .map(
          (val, idx) => `
          <div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
            <div class="text-[11px] text-slate-500 dark:text-slate-400">${isEn ? `Week +${idx + 1}` : `สัปดาห์ที่ +${idx + 1}`}</div>
            <div class="text-lg font-bold text-slate-900 dark:text-white mt-0.5">${val.toFixed(2)}%</div>
            <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-2 overflow-hidden">
              <div class="h-full rounded-full ${val >= 5 ? 'bg-rose-500' : val >= 2.5 ? 'bg-amber-500' : 'bg-emerald-500'}" style="width: ${Math.min(100, val * 14)}%"></div>
            </div>
          </div>
        `
        )
        .join('');
    }

    document.getElementById('hici-select').addEventListener('change', updateHiCi);
    document.getElementById('hici-line-btn').addEventListener('click', () => {
      showToast(isEn ? 'Simulated LINE Mohpromt Flex Message dispatched!' : 'จำลองส่งสรุปสถานการณ์ HI/CI เข้า LINE หมอพร้อมเรียบร้อยแล้ว!');
    });
    updateHiCi();
  }

  // --- DEMO 3: EPI-TRIAGE ALERT (AI SCREENER) ---
  function renderEpiTriageDemo(isEn) {
    const diseases = [
      { id: 'dengue', name: isEn ? 'Dengue / Chikungunya' : 'ไข้เลือดออก / ชิคุนกุนยา', code506: '26 / 66', urgency: isEn ? 'Alert within 24 hrs' : 'แจ้งทีม SRRT ภายใน 24 ชม.', severe: true, advice: isEn ? 'Trigger SRRT vector investigation & fogging protocol within 24 hours.' : 'เข้าเกณฑ์สอบสวนโรคเฉพาะราย! ส่งแจ้งทีม SRRT และควบคุมลูกน้ำยุงลายภายใน 24 ชม.' },
      { id: 'food', name: isEn ? 'Food Poisoning Cluster / Cholera' : 'อาหารเป็นพิษเป็นกลุ่มก้อน / อหิวาตกโรค', code506: '03 / 01', urgency: isEn ? 'Urgent 3–24 hrs' : 'ด่วน 3–24 ชม.', severe: true, advice: isEn ? 'Cluster ≥ 2 cases detected: Collect rectal swab & trace food source immediately.' : 'พบผู้ป่วยเป็นกลุ่มก้อน เข้าเกณฑ์สอบสวนด่วน! เก็บตัวอย่าง Rectal Swab และสอบสวนแหล่งอาหาร' },
      { id: 'rabies', name: isEn ? 'Rabies / Suspected Animal Exposure' : 'โรคพิษสุนัขบ้า / สัมผัสสัตว์สงสัย', code506: '42', urgency: isEn ? 'Emergency within 3 hrs' : 'ฉุกเฉินภายใน 3 ชม.', severe: true, advice: isEn ? 'Emergency protocol: Coordinate Livestock Office & verify PEP vaccination immediately.' : 'ฉุกเฉินระดับสูงสุด! ประสานปศุสัตว์อำเภอและตรวจสอบประวัติวัคซีน PEP ภายใน 3 ชม.' },
      { id: 'flu', name: isEn ? 'Influenza (Single Non-Severe Case)' : 'ไข้หวัดใหญ่ (ผู้ป่วยเดี่ยว อาการไม่รุนแรง)', code506: '15', urgency: isEn ? 'Routine Report 506' : 'ลง ร.ง. 506 ตามเกณฑ์ปกติ', severe: false, advice: isEn ? 'Single mild case: Does not trigger urgent SRRT investigation. Log Report 506 code 15.' : 'ผู้ป่วยเดี่ยว 1 ราย อาการไม่รุนแรง ยังไม่เข้าเกณฑ์สอบสวนเร่งด่วน ให้ลง ร.ง. 506 รหัส 15 ตามปกติ' }
    ];

    const body = document.getElementById('live-demo-body');
    body.innerHTML = `
      <div class="space-y-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="space-y-1">
            <label for="epi-disease" class="text-xs font-bold text-slate-500 dark:text-slate-400">
              ${isEn ? 'Select Suspected Disease (Sample from 75 Diseases):' : 'เลือกโรค/กลุ่มอาการที่สงสัย (ตัวอย่างจาก 75 โรค):'}
            </label>
            <select id="epi-disease" class="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium">
              ${diseases.map((d) => `<option value="${d.id}">${d.name}</option>`).join('')}
            </select>
          </div>
          <div class="space-y-1">
            <label for="epi-hn" class="text-xs font-bold text-slate-500 dark:text-slate-400">
              ${isEn ? 'Sample HN (Auto PDPA Masking):' : 'ทดสอบเลข HN (ระบบปิดบังอัตโนมัติตาม PDPA):'}
            </label>
            <input id="epi-hn" type="text" value="590128310" maxlength="12"
              class="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono" />
          </div>
        </div>

        <button type="button" id="epi-run-btn"
          class="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white text-sm font-semibold shadow-sm transition">
          <i data-lucide="sparkles" class="w-4 h-4"></i>
          <span>${isEn ? 'Run AI Triage & Generate LINE SRRT Card' : 'ให้ AI ประเมินเกณฑ์ & สร้างการ์ดแจ้งเตือน LINE SRRT'}</span>
        </button>

        <div id="epi-result" class="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 space-y-3"></div>
      </div>
    `;

    function maskHN(raw) {
      const clean = (raw || '590128310').trim();
      if (clean.length <= 4) return '****';
      return clean.slice(0, 3) + '****' + clean.slice(-2);
    }

    function runEpiTriage() {
      const d = diseases.find((x) => x.id === document.getElementById('epi-disease').value);
      const masked = maskHN(document.getElementById('epi-hn').value);
      const headerClass = d.severe
        ? 'bg-rose-600 text-white'
        : 'bg-blue-700 text-white';

      document.getElementById('epi-result').innerHTML = `
        <div class="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-w-md mx-auto shadow-sm">
          <div class="${headerClass} px-4 py-2.5 flex items-center justify-between text-xs font-bold">
            <span>${d.severe ? (isEn ? '⚠️ AI Triage: Investigation Triggered' : '⚠️ AI ประเมิน: เข้าเกณฑ์สอบสวนโรค!') : (isEn ? '✅ AI Triage: Routine 506 Only' : '✅ AI ประเมิน: ยังไม่เข้าเกณฑ์เร่งด่วน')}</span>
            <span>${d.urgency}</span>
          </div>
          <div class="p-4 space-y-2 text-xs sm:text-sm">
            <div class="font-bold text-slate-900 dark:text-white">${d.name}</div>
            <div class="text-xs text-slate-500 dark:text-slate-400 font-mono">
              HN (PDPA Masked): <span class="text-blue-600 dark:text-blue-400 font-bold">${masked}</span> • ร.ง.506: ${d.code506}
            </div>
            <p class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
              ${d.advice}
            </p>
          </div>
        </div>
      `;
    }

    document.getElementById('epi-run-btn').addEventListener('click', runEpiTriage);
    document.getElementById('epi-disease').addEventListener('change', runEpiTriage);
    document.getElementById('epi-hn').addEventListener('input', runEpiTriage);
    runEpiTriage();
  }

  // ---------- Certificate Lightbox ----------
  window.openCertLightbox = function (id) {
    const { certificates } = getData();
    const cert = certificates.find((c) => c.id === id);
    if (!cert) return;

    document.getElementById('lightbox-category').textContent = cert.categoryLabel;
    document.getElementById('lightbox-title').textContent = cert.title;
    document.getElementById('lightbox-issuer').textContent = cert.issuer;
    document.getElementById('lightbox-date').textContent = cert.date;

    document.getElementById('lightbox-image-wrap').innerHTML = createSmartImageHTML({
      src: cert.image,
      alt: cert.title,
      icon: 'award',
      darkBg: true,
      isLightbox: true,
      watermark: true
    });

    const box = document.getElementById('cert-lightbox');
    box.classList.remove('hidden');
    box.classList.add('flex');
    document.body.style.overflow = 'hidden';
    lucide.createIcons();
  };

  function closeCertLightbox() {
    const box = document.getElementById('cert-lightbox');
    box.classList.add('hidden');
    box.classList.remove('flex');
    document.body.style.overflow = '';
  }

  // ---------- Utilities: Copy & Toast ----------
  let toastTimer;
  function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.remove('opacity-0', 'translate-y-2');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
    }, 2400);
  }

  function copyText(text, msg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(msg));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(msg);
    }
  }

  // ---------- Render Primary Care 4 Pillars (SHPH / รพ.สต.) ----------
  function renderPrimaryCarePillars() {
    const { primaryCarePillars } = getData();
    const grid = document.getElementById('primary-care-grid');
    if (!grid || !Array.isArray(primaryCarePillars)) return;

    const paletteMap = {
      emerald: {
        topBar: 'from-emerald-500 via-green-500 to-teal-400',
        tint: 'from-emerald-50/85 via-white to-teal-50/55 dark:from-emerald-950/35 dark:via-slate-900/90 dark:to-teal-950/20',
        border: 'border-emerald-200/90 dark:border-emerald-800/60 hover:border-emerald-400',
        iconBg: 'from-emerald-500 to-teal-600',
        pill: 'bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300/70',
        check: 'text-emerald-600 dark:text-emerald-400',
        sub: 'text-emerald-700 dark:text-emerald-300'
      },
      sky: {
        topBar: 'from-sky-500 via-blue-600 to-cyan-400',
        tint: 'from-sky-50/85 via-white to-blue-50/55 dark:from-sky-950/35 dark:via-slate-900/90 dark:to-blue-950/20',
        border: 'border-sky-200/90 dark:border-sky-800/60 hover:border-sky-400',
        iconBg: 'from-sky-500 to-blue-600',
        pill: 'bg-sky-100/90 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border-sky-300/70',
        check: 'text-sky-600 dark:text-sky-400',
        sub: 'text-sky-700 dark:text-sky-300'
      },
      rose: {
        topBar: 'from-rose-500 via-orange-500 to-amber-400',
        tint: 'from-rose-50/80 via-white to-amber-50/50 dark:from-rose-950/35 dark:via-slate-900/90 dark:to-amber-950/20',
        border: 'border-rose-200/90 dark:border-rose-800/60 hover:border-rose-400',
        iconBg: 'from-rose-500 to-orange-500',
        pill: 'bg-rose-100/90 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border-rose-300/70',
        check: 'text-rose-600 dark:text-rose-400',
        sub: 'text-rose-700 dark:text-rose-300'
      },
      violet: {
        topBar: 'from-violet-600 via-purple-500 to-fuchsia-400',
        tint: 'from-violet-50/85 via-white to-fuchsia-50/50 dark:from-violet-950/35 dark:via-slate-900/90 dark:to-fuchsia-950/20',
        border: 'border-violet-200/90 dark:border-violet-800/60 hover:border-violet-400',
        iconBg: 'from-violet-600 to-purple-600',
        pill: 'bg-violet-100/90 dark:bg-violet-950/70 text-violet-800 dark:text-violet-300 border-violet-300/70',
        check: 'text-violet-600 dark:text-violet-400',
        sub: 'text-violet-700 dark:text-violet-300'
      }
    };
    const fallbackOrder = ['emerald', 'sky', 'rose', 'violet'];

    grid.innerHTML = primaryCarePillars
      .map((p, idx) => {
        const st = paletteMap[p.color] || paletteMap[fallbackOrder[idx % fallbackOrder.length]];
        const slides = getItemSlides(p, p.pillar);
        const coverSrc = slides[0] ? slides[0].src : p.image;
        const countLabel =
          slides.length > 1
            ? (currentLang === 'en' ? `${slides.length} Photos` : `${slides.length} ภาพ`)
            : (currentLang === 'en' ? 'Zoom' : 'ขยายภาพ');
        return `
        <article class="bento-card relative overflow-hidden rounded-3xl border ${st.border} bg-gradient-to-br ${st.tint} shadow-sm hover:shadow-lg transition-all flex flex-col sm:flex-row print-border">
          <div class="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r ${st.topBar} z-10"></div>
          <div onclick="openPillarLightbox('${p.id}')" class="sm:w-44 md:w-48 shrink-0 relative cursor-pointer group bg-white/80 dark:bg-slate-900/70 border-b sm:border-b-0 sm:border-r border-slate-200/70 dark:border-slate-800 flex items-center justify-center p-2 pt-3.5 sm:pt-3">
            <img src="${coverSrc}" alt="${p.pillar}" loading="lazy" class="w-full max-h-48 sm:max-h-full sm:h-full object-contain rounded-xl shadow-sm group-hover:scale-[1.02] transition-transform duration-300" />
            <span class="absolute bottom-3 right-3 px-2 py-1 rounded-lg bg-slate-900/75 text-white text-[10px] font-bold flex items-center gap-1 shadow-sm backdrop-blur-sm">
              <i data-lucide="${slides.length > 1 ? 'images' : 'zoom-in'}" class="w-3 h-3"></i>
              <span>${countLabel}</span>
            </span>
          </div>
          <div class="p-5 flex-1 flex flex-col justify-between gap-3 pt-4 sm:pt-5">
            <div class="space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <div class="w-10 h-10 rounded-xl bg-gradient-to-br ${st.iconBg} text-white shadow-md flex items-center justify-center shrink-0">
                    <i data-lucide="${p.icon || 'heart-pulse'}" class="w-5 h-5"></i>
                  </div>
                  <div class="min-w-0">
                    <h3 class="font-extrabold text-base text-slate-900 dark:text-white leading-snug">${p.pillar}</h3>
                    <div class="text-[11px] font-bold ${st.sub}">${p.subtitle || ''}</div>
                  </div>
                </div>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border shrink-0 ${st.pill}">#${p.number || String(idx + 1).padStart(2, '0')}</span>
              </div>

              ${
                p.place
                  ? `<div class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-800/70 px-2.5 py-1 rounded-lg border border-slate-200/70 dark:border-slate-700">
                      <i data-lucide="map-pin" class="w-3.5 h-3.5 ${st.check} shrink-0"></i>
                      <span class="line-clamp-1">${p.place}</span>
                    </div>`
                  : ''
              }

              <ul class="space-y-2 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                ${(p.items || [])
                  .map(
                    (it) => `
                  <li class="flex items-start gap-2">
                    <i data-lucide="check-circle-2" class="w-4 h-4 ${st.check} shrink-0 mt-0.5"></i>
                    <span>${it}</span>
                  </li>
                `
                  )
                  .join('')}
              </ul>
            </div>
          </div>
        </article>
      `;
      })
      .join('');
  }

  window.openPillarLightbox = function (id) {
    const { primaryCarePillars } = getData();
    const p = (primaryCarePillars || []).find((x) => x.id === id);
    if (!p) return;
    openGalleryLightbox({
      category: p.subtitle || 'Primary Care',
      title: p.pillar,
      issuer: p.place || '',
      date: '',
      slides: getItemSlides(p, p.pillar),
      icon: 'image'
    });
  };

  // ---------- Render Activities Gallery (Vibrant Pastel Cards) ----------
  function renderActivities() {
    const { activities } = getData();
    const grid = document.getElementById('activities-grid');
    if (!grid || !activities) return;

    const actThemes = [
      { bar: 'from-sky-500 to-blue-600', pill: 'bg-gradient-to-r from-sky-500 to-blue-600', tint: 'from-white via-white to-sky-50/60 dark:from-slate-900/90 dark:to-sky-950/20', border: 'border-sky-200/80 dark:border-slate-800 hover:border-sky-400', date: 'text-sky-700 dark:text-sky-400' },
      { bar: 'from-emerald-500 to-teal-600', pill: 'bg-gradient-to-r from-emerald-500 to-teal-600', tint: 'from-white via-white to-emerald-50/60 dark:from-slate-900/90 dark:to-emerald-950/20', border: 'border-emerald-200/80 dark:border-slate-800 hover:border-emerald-400', date: 'text-emerald-700 dark:text-emerald-400' },
      { bar: 'from-amber-500 to-orange-500', pill: 'bg-gradient-to-r from-amber-500 to-orange-500', tint: 'from-white via-white to-amber-50/60 dark:from-slate-900/90 dark:to-amber-950/20', border: 'border-amber-200/80 dark:border-slate-800 hover:border-amber-400', date: 'text-amber-700 dark:text-amber-400' },
      { bar: 'from-violet-500 to-purple-600', pill: 'bg-gradient-to-r from-violet-500 to-purple-600', tint: 'from-white via-white to-violet-50/60 dark:from-slate-900/90 dark:to-violet-950/20', border: 'border-violet-200/80 dark:border-slate-800 hover:border-violet-400', date: 'text-violet-700 dark:text-violet-400' },
      { bar: 'from-rose-500 to-pink-500', pill: 'bg-gradient-to-r from-rose-500 to-pink-500', tint: 'from-white via-white to-rose-50/60 dark:from-slate-900/90 dark:to-rose-950/20', border: 'border-rose-200/80 dark:border-slate-800 hover:border-rose-400', date: 'text-rose-700 dark:text-rose-400' },
      { bar: 'from-cyan-500 to-indigo-500', pill: 'bg-gradient-to-r from-cyan-500 to-indigo-500', tint: 'from-white via-white to-cyan-50/60 dark:from-slate-900/90 dark:to-cyan-950/20', border: 'border-cyan-200/80 dark:border-slate-800 hover:border-cyan-400', date: 'text-cyan-700 dark:text-cyan-400' }
    ];

    const ACT_INIT = 4;
    const isExpandable = activities.length > ACT_INIT;
    const visibleActs = isExpandable && !showAllActivities ? activities.slice(0, ACT_INIT) : activities;

    grid.innerHTML = visibleActs
      .map((act, idx) => {
        const at = actThemes[idx % actThemes.length];
        const slides = getItemSlides(act, act.title);
        const coverSrc = slides[0] ? slides[0].src : act.image;
        return `
        <article onclick="openActivityLightbox('${act.id}')"
          class="bento-card cursor-pointer group rounded-2xl border ${at.border} bg-gradient-to-br ${at.tint} overflow-hidden shadow-sm hover:shadow-md flex flex-col print-border">
          <div class="h-1 w-full bg-gradient-to-r ${at.bar}"></div>
          <div class="relative border-b border-slate-200/80 dark:border-slate-800">
            ${createSmartImageHTML({
              src: coverSrc,
              alt: act.title,
              icon: 'camera',
              aspectClass: 'aspect-[4/3]',
              fit: 'cover'
            })}
            <span class="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold ${at.pill} text-white shadow-sm max-w-[88%] truncate">
              ${act.category}
            </span>
            ${
              slides.length > 1
                ? `<span class="absolute bottom-2 right-2 z-20 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/75 text-white backdrop-blur-sm flex items-center gap-1 shadow-sm">
                    <i data-lucide="images" class="w-3 h-3"></i>
                    <span>${slides.length}</span>
                  </span>`
                : ''
            }
          </div>
          <div class="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-1.5 sm:gap-2">
            <h4 class="font-bold text-xs sm:text-sm text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
              ${act.title}
            </h4>
            <div class="pt-1.5 border-t border-slate-200/70 dark:border-slate-800 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
              <div class="truncate">${act.place}</div>
              <div class="font-bold ${at.date} mt-0.5">${act.date}</div>
            </div>
          </div>
        </article>
      `;
      })
      .join('');

    const moreActWrap = document.getElementById('activities-more-wrap');
    if (moreActWrap) {
      if (isExpandable) {
        const remaining = activities.length - ACT_INIT;
        moreActWrap.innerHTML = `
          <button type="button" onclick="toggleAllActivities()"
            class="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl border border-amber-300 dark:border-amber-800 bg-white/95 dark:bg-slate-900/90 hover:bg-amber-50 dark:hover:bg-slate-800 text-amber-800 dark:text-amber-300 text-xs sm:text-sm font-bold shadow-sm transition">
            <i data-lucide="${showAllActivities ? 'chevron-up' : 'chevron-down'}" class="w-4 h-4"></i>
            <span>${
              showAllActivities
                ? (currentLang === 'en' ? 'Show Fewer Activities' : 'ย่อรายการกิจกรรม')
                : (currentLang === 'en' ? `View All Activities (+${remaining} more • ${activities.length} total)` : `ดูกิจกรรมเด่นทั้งหมด (+${remaining} รายการ • รวม ${activities.length} รายการ)`)
            }</span>
          </button>
        `;
      } else {
        moreActWrap.innerHTML = '';
      }
    }
  }

  window.openActivityLightbox = function (id) {
    const { activities } = getData();
    const act = activities.find((a) => a.id === id);
    if (!act) return;
    openGalleryLightbox({
      category: act.category,
      title: act.title,
      issuer: act.place,
      date: act.date,
      slides: getItemSlides(act, act.title),
      icon: 'camera'
    });
  };

  // ---------- Render Compact 2-Page A4 Print CV Sheet (With Visual Evidence) ----------
  function renderPrintCV() {
    const sheet = document.getElementById('print-cv-sheet');
    if (!sheet) return;
    const { profile, highlights, innovations, publication, experience, education, skills, certificates } = getData();
    const en = currentLang === 'en';
    const targetUrl =
      profile.contact.portfolioUrl ||
      (window.location.protocol.startsWith('http') ? window.location.href : 'https://non-ph.github.io/nadtasit-portfolio/');
    const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=4&data=${encodeURIComponent(targetUrl)}`;

    // Select top 8 key visual evidence certificates in priority order
    const priorityIds = [
      'cert-license',
      'cert-degree',
      'cert-patent',
      'cert-dip-483181',
      'cert-mra',
      'cert-envocc-officer',
      'cert-gcp',
      'cert-cyber'
    ];
    const evidenceCerts = [];
    priorityIds.forEach((pid) => {
      const found = certificates.find((c) => c.id === pid);
      if (found) evidenceCerts.push(found);
    });
    certificates.forEach((c) => {
      if (evidenceCerts.length < 8 && !evidenceCerts.includes(c)) evidenceCerts.push(c);
    });

    sheet.innerHTML = `
      <div style="font-family: 'IBM Plex Sans Thai', sans-serif; color: #0f172a;">
        <!-- ==================== PAGE 1: EXECUTIVE RESUME ==================== -->
        <div>
          <!-- Header Banner -->
          <div class="cv-banner" style="border-radius: 12px; padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 12px;">
            <div style="display: flex; align-items: center; gap: 14px;">
              <img src="${profile.photo}" alt="${profile.nameTh}" style="width: 72px; height: 88px; object-fit: cover; object-position: top; border-radius: 8px; border: 2px solid rgba(255,255,255,0.85); background: #fff;" />
              <div>
                <div style="font-size: 16.5pt; font-weight: 700; line-height: 1.15;">${profile.nameTh}</div>
                <div style="font-size: 9pt; font-weight: 600; color: #bae6fd; letter-spacing: 0.04em; margin-top: 2px;">${profile.nameEn}</div>
                <div style="font-size: 9pt; color: #e0f2fe; margin-top: 3px;">${profile.role} • ${profile.subtitle}</div>
                <div style="font-size: 8.4pt; color: #dbeafe; margin-top: 4px;">
                  ${en ? 'License:' : 'ใบประกอบวิชาชีพ:'} <b>${profile.license.number}</b> &nbsp;|&nbsp;
                  ${en ? 'Tel:' : 'โทร:'} ${profile.contact.phone} &nbsp;|&nbsp;
                  LINE: ${profile.contact.lineId} &nbsp;|&nbsp;
                  ${profile.contact.email}
                </div>
              </div>
            </div>
            <div style="text-align: center; background: #fff; padding: 5px; border-radius: 8px; flex-shrink: 0;">
              <img src="${qrSrc}" alt="QR" style="width: 62px; height: 62px; display: block; margin: 0 auto;" />
              <div style="font-size: 6.5pt; color: #1e3a8a; font-weight: 700; margin-top: 2px;">Online Portfolio</div>
            </div>
          </div>

          <!-- Objective -->
          <div class="cv-avoid-break" style="margin-bottom: 11px; padding: 9px 12px; border-left: 3.5px solid #1d4ed8; background: #f8fafc; border-radius: 0 8px 8px 0;">
            <div style="font-size: 8.5pt; font-weight: 700; color: #1d4ed8; text-transform: uppercase; margin-bottom: 2px;">${en ? 'Career Objective' : 'เป้าหมายทางอาชีพ'}</div>
            <div style="font-size: 8.8pt; color: #1e293b;">${profile.careerObjective}</div>
          </div>

          <!-- 4 Key Highlights Strip -->
          <div class="cv-avoid-break" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px;">
            ${highlights
              .slice(0, 4)
              .map(
                (h) => `
              <div class="cv-chip" style="padding: 7px 9px; border-radius: 8px;">
                <div style="font-size: 11.5pt; font-weight: 800; color: #1d4ed8;">${h.value}</div>
                <div style="font-size: 8pt; font-weight: 700; color: #0f172a;">${h.label}</div>
                <div style="font-size: 7pt; color: #475569;">${h.sub}</div>
              </div>
            `
              )
              .join('')}
          </div>

          <!-- 2-Column Body: Work Experience + Education & Personal Info -->
          <div style="display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px; margin-bottom: 12px;">
            <div class="cv-avoid-break">
              <div style="font-size: 10pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #1d4ed8; padding-bottom: 2px; margin-bottom: 7px;">
                ${en ? 'Work Experience' : 'ประสบการณ์การทำงาน'}
              </div>
              ${experience
                .map(
                  (exp) => `
                <div style="margin-bottom: 8px;">
                  <div style="display: flex; justify-content: space-between; font-weight: 700; font-size: 9pt;">
                    <span>${exp.role} — ${exp.organization}</span>
                    <span style="color: #1d4ed8; font-size: 8pt;">${exp.period}</span>
                  </div>
                  <div style="font-size: 8pt; color: #475569; margin-bottom: 2px;">${exp.department}</div>
                  <ul style="margin: 0; padding-left: 14px; font-size: 8.2pt; color: #334155;">
                    ${exp.duties.map((d) => `<li style="margin-bottom: 2px;">${d}</li>`).join('')}
                  </ul>
                </div>
              `
                )
                .join('')}
            </div>

            <div class="cv-avoid-break">
              <div style="font-size: 10pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #1d4ed8; padding-bottom: 2px; margin-bottom: 7px;">
                ${en ? 'Education' : 'ประวัติการศึกษา'}
              </div>
              ${education
                .map(
                  (edu) => `
                <div style="margin-bottom: 7px;">
                  <div style="font-size: 8.6pt; font-weight: 700;">${edu.degree}</div>
                  <div style="font-size: 8pt; color: #334155;">${edu.institution} (${edu.period})</div>
                  ${edu.detail ? `<div style="font-size: 7.6pt; color: #1d4ed8; font-weight: 600;">${edu.detail}</div>` : ''}
                </div>
              `
                )
                .join('')}

              <div style="font-size: 10pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #1d4ed8; padding-bottom: 2px; margin: 10px 0 6px;">
                ${en ? 'Personal Details' : 'ข้อมูลส่วนตัวและความพร้อม'}
              </div>
              <div style="font-size: 8pt; color: #334155;">
                ${profile.personal
                  .map((p) => `<div style="margin-bottom: 2.5px;"><b>${p.label}:</b> ${p.value}</div>`)
                  .join('')}
              </div>
            </div>
          </div>

          <!-- Core Skills 2x2 -->
          <div class="cv-avoid-break">
            <div style="font-size: 10pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #1d4ed8; padding-bottom: 2px; margin-bottom: 7px;">
              ${en ? 'Core Skills & Digital Capabilities' : 'ทักษะและความสามารถพิเศษ'}
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              ${skills
                .map(
                  (sk) => `
                <div style="padding: 6px 9px; border: 1px solid #dbeafe; border-radius: 8px; background: #f8fbff;">
                  <div style="font-size: 8.5pt; font-weight: 700; color: #1e3a8a;">${sk.title}</div>
                  <div style="font-size: 7.7pt; color: #334155; margin-top: 2px;">${sk.tags.join(' • ')}</div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>

        <!-- ==================== PAGE 2: INNOVATIONS & VISUAL EVIDENCE ==================== -->
        <div class="cv-page-break">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #1d4ed8; padding-bottom: 4px; margin-bottom: 10px;">
            <div style="font-size: 11pt; font-weight: 700; color: #1e3a8a;">
              ${en ? 'Innovations, Publication & Official Evidence' : 'ภาคผนวก: ผลงานนวัตกรรม ผลงานตีพิมพ์ และภาพหลักฐานสำคัญ'}
            </div>
            <div style="font-size: 8.5pt; color: #475569; font-weight: 600;">${profile.nameTh} (${profile.license.number})</div>
          </div>

          <!-- 4 Innovations with Real Thumbnails -->
          <div class="cv-avoid-break" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px;">
            ${innovations
              .slice(0, 4)
              .map(
                (item) => `
              <div style="display: flex; gap: 8px; padding: 7px; border: 1px solid #cbd5e1; border-radius: 8px; background: #ffffff; align-items: flex-start;">
                <img src="${item.images[0].src}" alt="${item.title}" style="width: 78px; height: 56px; object-fit: contain; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 6px; flex-shrink: 0;" />
                <div style="min-width: 0;">
                  <div style="font-size: 8.5pt; font-weight: 700; color: #0f172a; line-height: 1.2;">${item.title}</div>
                  <div style="font-size: 7.2pt; font-weight: 700; color: #1d4ed8; margin: 1px 0 2px;">${item.badge}</div>
                  <div style="font-size: 7.2pt; color: #334155; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">${item.summary}</div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>

          <!-- National Publication (WESR) -->
          <div class="cv-avoid-break" style="padding: 7px 10px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 8px; margin-bottom: 10px;">
            <div style="font-size: 8.3pt; font-weight: 700; color: #1e40af;">${en ? 'National Publication (WESR) & SRRT:' : 'ผลงานตีพิมพ์ระดับชาติ (WESR) และทีมสอบสวนโรค (SRRT):'}</div>
            <div style="font-size: 8.2pt; font-weight: 700; color: #0f172a; margin-top: 1px;">“${publication.title}”</div>
            <div style="font-size: 7.5pt; color: #334155;">${publication.journal}</div>
          </div>

          <!-- 8 Key Official Evidence Images (4x2 Grid) -->
          <div class="cv-avoid-break">
            <div style="font-size: 9.5pt; font-weight: 700; color: #1e3a8a; border-bottom: 1.5px solid #1d4ed8; padding-bottom: 2px; margin-bottom: 8px;">
              ${en ? 'Official Licenses, Patent & Key Certificates (8 Selected Documents)' : 'ภาพหลักฐานสำคัญ: ใบประกอบวิชาชีพ ปริญญาบัตร อนุสิทธิบัตร ลิขสิทธิ์ และเกียรติบัตร (8 ฉบับเด่น)'}
            </div>
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;">
              ${evidenceCerts
                .map(
                  (c) => `
                <div style="border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; background: #fff; display: flex; flex-direction: column;">
                  <div style="height: 112px; background: #f8fafc; display: flex; align-items: center; justify-content: center; padding: 3px; border-bottom: 1px solid #e2e8f0;">
                    <img src="${c.image}" alt="${c.title}" style="max-width: 100%; max-height: 100%; object-fit: contain;" />
                  </div>
                  <div style="padding: 4px 5px; font-size: 6.7pt; line-height: 1.25;">
                    <div style="font-weight: 700; color: #0f172a; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${c.title}</div>
                    <div style="color: #1d4ed8; margin-top: 1px;">${c.date}</div>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
            <div style="font-size: 7.3pt; color: #64748b; text-align: center; margin-top: 8px;">
              ${en
                ? '* Original documents and full certificate gallery are available via the online portfolio QR Code on Page 1.'
                : '* เอกสาร ใบอนุญาต และเกียรติบัตรฉบับจริงพร้อมแสดงประกอบการพิจารณา • สแกน QR Code หน้าแรกเพื่อชมระบบ Live Demo และภาพกิจกรรมทั้งหมด'}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- Render All ----------
  function renderAll() {
    applyI18n();
    renderProfile();
    renderInnovations();
    renderPublication();
    renderCareerAndSkills();
    renderPrimaryCarePillars();
    renderActivities();
    renderCertFilters();
    renderCertificates();
    renderContact();
    lucide.createIcons();
  }

  // ---------- Theme, Language & Events ----------
  function initTheme() {
    if (localStorage.getItem('nadtasit-theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      localStorage.setItem('nadtasit-theme', isDark ? 'dark' : 'light');
    });
  }

  function initEvents() {
    document.getElementById('lang-toggle').addEventListener('click', () => {
      currentLang = currentLang === 'th' ? 'en' : 'th';
      localStorage.setItem('nadtasit-lang', currentLang);
      // Keyboard arrows + Touch Swipe support for Multi-Image Lightbox
    let swipeStartX = 0;
    const lbWrap = document.getElementById('lightbox-image-wrap');
    if (lbWrap) {
      lbWrap.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches[0]) swipeStartX = e.touches[0].clientX;
      }, { passive: true });
      lbWrap.addEventListener('touchend', (e) => {
        if (!lightboxState.slides || lightboxState.slides.length <= 1) return;
        const endX = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : swipeStartX;
        const diff = endX - swipeStartX;
        if (Math.abs(diff) > 40) stepGalleryLightbox(diff < 0 ? 1 : -1);
      }, { passive: true });
    }
    document.addEventListener('keydown', (e) => {
      const lb = document.getElementById('cert-lightbox');
      if (!lb || lb.classList.contains('hidden') || lightboxState.slides.length <= 1) return;
      if (e.key === 'ArrowRight') stepGalleryLightbox(1);
      else if (e.key === 'ArrowLeft') stepGalleryLightbox(-1);
    });

    // Floating Back-to-Top Button
    const backBtn = document.getElementById('back-to-top-btn');
    if (backBtn) {
      window.addEventListener(
        'scroll',
        () => {
          const show = window.scrollY > 400;
          backBtn.classList.toggle('opacity-0', !show);
          backBtn.classList.toggle('pointer-events-none', !show);
          backBtn.classList.toggle('translate-y-3', !show);
        },
        { passive: true }
      );
      backBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    renderAll();
      showToast(currentLang === 'en' ? 'Switched to English' : 'สลับเป็นภาษาไทยแล้ว');
    });

    const menuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    menuBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
    document.querySelectorAll('.mobile-nav-link').forEach((link) => {
      link.addEventListener('click', () => mobileMenu.classList.add('hidden'));
    });

    document.getElementById('close-innovation-modal').addEventListener('click', closeInnovationModal);
    document.getElementById('innovation-modal').addEventListener('click', (e) => {
      if (e.target.id === 'innovation-modal') closeInnovationModal();
    });

    document.getElementById('close-cert-lightbox').addEventListener('click', closeCertLightbox);
    document.getElementById('cert-lightbox').addEventListener('click', (e) => {
      if (e.target.id === 'cert-lightbox') closeCertLightbox();
    });

    document.getElementById('close-live-demo').addEventListener('click', closeLiveDemo);
    document.getElementById('live-demo-modal').addEventListener('click', (e) => {
      if (e.target.id === 'live-demo-modal') closeLiveDemo();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeInnovationModal();
        closeCertLightbox();
        closeLiveDemo();
      }
    });
  }

  window.refreshPortfolioUI = renderAll;
  window.showPortfolioToast = showToast;
  initTheme();
  initEvents();
  renderAll();
})();
