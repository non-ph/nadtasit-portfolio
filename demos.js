// ============================================================================
// High-Fidelity Interactive Live Demo Simulators (3 Real Public Health Systems)
// 1. Smart MRA (NHSO 2563)  2. Smart HI CI Nonsila Model  3. Epi-Triage Alert
// ============================================================================

(function () {
  let activeSystem = 'smart-mra';

  const REAL_URLS = {
    'smart-mra': 'https://script.google.com/macros/s/AKfycbycQMapanDzbaMn09SF0nhk61n4b2DV13oAutYfhmHU9H-921MVLUawvLEtuIpHFLvP/exec',
    'smart-hici': 'https://script.google.com/macros/s/AKfycbw3VcM8Dxn9l3P2z1LWlxh-B0WUMXZTp2oQK_YFSZobZtNB7nzbYWDxOa_tGRDoTZBG/exec',
    'epi-triage': 'https://script.google.com/macros/s/AKfycby02N_B_Bh7fr7nYDStmRJ_5gk9PLXJmDgQpaZL_k1YuVlW6BFBqlIHc-w0vq7275I9Tg/exec'
  };

  function isEnglish() {
    return (document.documentElement.lang || 'th') === 'en';
  }

  function toast(msg) {
    if (window.showPortfolioToast) window.showPortfolioToast(msg);
  }

  function pdpaNoticeBanner(en) {
    return `
      <div class="mb-3 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-700/70 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2 leading-relaxed">
        <i data-lucide="shield-alert" class="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"></i>
        <span><strong>${en ? 'Simulation Notice:' : 'คำเตือน PDPA:'}</strong> ${
          en
            ? 'Client-side demonstration only. Do not enter real patient names, national IDs, or personal health data (PDPA).'
            : 'ระบบจำลองเพื่อการสาธิตเท่านั้น ห้ามกรอกชื่อ-สกุล เลขบัตรประชาชน หรือข้อมูลจริงของผู้ป่วย (PDPA)'
        }</span>
      </div>
    `;
  }

  window.openLiveDemo = function (systemId) {
    activeSystem = systemId || 'smart-mra';
    if (window.trackPortfolioEvent) window.trackPortfolioEvent('open_demo', activeSystem);
    const modal = document.getElementById('live-demo-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    renderActiveDemo();
  };

  window.switchLiveDemo = function (systemId) {
    activeSystem = systemId;
    if (window.trackPortfolioEvent) window.trackPortfolioEvent('open_demo', activeSystem);
    renderActiveDemo();
  };

  function renderActiveDemo() {
    const en = isEnglish();
    document.getElementById('demo-modal-heading').textContent = en
      ? 'Interactive Live Demo — Real System Simulators (3 Apps)'
      : 'Interactive Live Demo — ทดลองใช้งานเสมือนจริงทั้ง 3 ระบบ';

    ['smart-mra', 'smart-hici', 'epi-triage'].forEach((id) => {
      const btn = document.getElementById('demo-tab-' + id);
      if (!btn) return;
      if (id === activeSystem) {
        btn.className = 'whitespace-nowrap min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-bold border transition bg-blue-600 text-white border-blue-600 shadow-sm';
      } else {
        btn.className = 'whitespace-nowrap min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold border transition bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500';
      }
    });

    if (activeSystem === 'smart-mra') mountSmartMra(en);
    else if (activeSystem === 'smart-hici') mountSmartHiCi(en);
    else mountEpiTriage(en);

    if (window.lucide) lucide.createIcons();
  }

  // ==========================================================================
  // 1. SMART MRA SIMULATOR (NHSO 2563 • Royal Blue Medical Record Audit UI)
  // ==========================================================================
  function mountSmartMra(en) {
    let subMode = 'audit'; // 'audit' | 'icd' | 'a4'
    let patientType = 'ipd';

    const patientTypes = {
      ipd: {
        name: en ? '1. General IPD (12 Sections)' : '1. ผู้ป่วยในทั่วไป (IPD General)',
        minPass: 56,
        items: [
          { code: '01', name: 'Discharge summary: Dx & Operation', max: 9, score: 9 },
          { code: '02', name: 'Discharge summary: Others', max: 7, score: 7 },
          { code: '03', name: 'Informed consent', max: 9, score: 9 },
          { code: '04', name: 'History โดยแพทย์', max: 9, score: 9 },
          { code: '05', name: 'Physical examination โดยแพทย์', max: 9, score: 9 },
          { code: '06', name: 'Progress notes & Doctor’s order', max: 9, score: 9 },
          { code: '07', name: 'Consultation record', max: 9, score: 9 },
          { code: '08', name: 'Nurses’ note & Vital signs', max: 9, score: 9 }
        ]
      },
      opd: {
        name: en ? '2. OPD / Emergency (7 Sections)' : '2. ผู้ป่วยนอก/ฉุกเฉิน (OPD/ER)',
        minPass: 14,
        items: [
          { code: '01', name: 'Patient Profile & Allergy History', max: 9, score: 9 },
          { code: '02', name: 'Chief Complaint & Present Illness', max: 9, score: 9 },
          { code: '03', name: 'Physical Exam & Vital Signs', max: 9, score: 9 },
          { code: '04', name: 'Diagnosis & ICD-10 Coding', max: 9, score: 9 },
          { code: '05', name: 'Treatment, Medication & Follow-up', max: 9, score: 8 }
        ]
      }
    };

    const icdRules = [
      { code: 'A41.9', title: 'Sepsis (ภาวะติดเชื้อในกระแสเลือด)', type: 'MCC', doctor: 'แพทย์ต้องระบุคำว่า Sepsis / Severe Sepsis พร้อมหลักฐาน qSOFA ≥ 2 หรือ SIRS + แหล่งติดเชื้อ', lab: 'Hemoculture, Lactate, WBC > 12,000 หรือ < 4,000' },
      { code: 'I50.0 / I50.9', title: 'Heart Failure (ภาวะหัวใจล้มเหลว)', type: 'CC/MCC', doctor: 'แพทย์ต้องวินิจฉัย Congestive Heart Failure / Acute Decompensated Heart Failure ในชาร์ต', lab: 'CXR พบ Cardiomegaly/Pulmonary congestion, NT-proBNP, Echo' },
      { code: 'N17.9', title: 'Acute Kidney Injury (AKI ไตวายเฉียบพลัน)', type: 'CC/MCC', doctor: 'ระบุ AKI พร้อมเทียบค่า Baseline Creatinine หรือปริมาณปัสสาวะลดลงตามเกณฑ์ KDIGO', lab: 'Serum Cr เพิ่ม ≥ 0.3 mg/dL ใน 48 ชม. หรือ ≥ 1.5 เท่าของ Baseline' },
      { code: 'E87.6', title: 'Hypokalemia (ภาวะโพแทสเซียมในเลือดต่ำ)', type: 'CC', doctor: 'ต้องมีการสั่งรักษาเสริม KCl (Oral/IV) หรือติดตามผล Electrolyte ซ้ำใน Progress note', lab: 'Serum K < 3.5 mEq/L พร้อมบันทึกการให้ยา KCl' },
      { code: 'J96.0', title: 'Acute Respiratory Failure (ระบบหายใจล้มเหลวเฉียบพลัน)', type: 'MCC', doctor: 'ระบุ Acute Respiratory Failure ชัดเจนร่วมกับแผนการช่วยหายใจ (ET-tube / BiPAP / HFNC)', lab: 'ABG (PaO2 < 60 mmHg หรือ PaCO2 > 50 mmHg), SpO2 < 90%' }
    ];

    const body = document.getElementById('live-demo-body');

    function renderMra() {
      const pt = patientTypes[patientType];
      const sum = pt.items.reduce((a, b) => a + b.score, 0);
      const full = pt.items.reduce((a, b) => a + b.max, 0);
      const pct = full ? (sum / full) * 100 : 0;
      const passed = pct >= 80;

      body.innerHTML = pdpaNoticeBanner(en) + `
        <div class="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 shadow-inner">
          <!-- Simulated Smart MRA Header -->
          <div class="bg-gradient-to-r from-slate-900 via-blue-950 to-blue-800 text-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center font-extrabold text-sm shadow">MRA</div>
              <div>
                <div class="font-bold text-sm sm:text-base leading-tight">Smart MRA <span class="text-[11px] font-normal text-sky-300 ml-1">มาตรฐานเวชระเบียน สปสช. 2563</span></div>
                <div class="text-[11px] text-blue-200">โซนวิชาชีพ: นักวิชาการสาธารณสุข • รพ.โนนศิลา • ลิขสิทธิ์ ว1.014305</div>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold">Zero-PII PDPA 100%</span>
              <a href="${REAL_URLS['smart-mra']}" target="_blank" rel="noopener noreferrer"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition">
                <span>${en ? 'Open Real App' : 'เปิดเว็บจริง'}</span>
                <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
              </a>
            </div>
          </div>

          <!-- Sub-Navigation -->
          <div class="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button type="button" data-mra-mode="audit" class="mra-mode-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${subMode === 'audit' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">เครื่องมือตรวจประเมิน (MRA)</button>
              <button type="button" data-mra-mode="icd" class="mra-mode-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${subMode === 'icd' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">คลังกฎ ICD-10 &amp; Audit Trap (60)</button>
              <button type="button" data-mra-mode="a4" class="mra-mode-btn px-3 py-1.5 rounded-lg text-xs font-bold transition ${subMode === 'a4' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">ตัวอย่างแบบฟอร์ม A4 สปสช.</button>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-pt="ipd" class="mra-pt-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${patientType === 'ipd' ? 'border-blue-600 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300' : 'border-slate-200 dark:border-slate-700 text-slate-500'}">IPD ทั่วไป</button>
              <button type="button" data-pt="opd" class="mra-pt-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${patientType === 'opd' ? 'border-blue-600 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300' : 'border-slate-200 dark:border-slate-700 text-slate-500'}">OPD/ER</button>
            </div>
          </div>

          <div class="p-4 space-y-4">
            ${
              subMode === 'audit'
                ? `
              <!-- 4 KPI Cards -->
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div class="text-[11px] text-slate-500">คะแนนที่ได้ (Sum score)</div>
                  <div class="text-xl font-extrabold text-blue-700 dark:text-blue-400">${sum} คะแนน</div>
                </div>
                <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div class="text-[11px] text-slate-500">คะแนนเต็มจริง (Full)</div>
                  <div class="text-xl font-extrabold text-slate-900 dark:text-white">${full} คะแนน</div>
                </div>
                <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div class="text-[11px] text-slate-500">ความสมบูรณ์ (%)</div>
                  <div class="text-xl font-extrabold ${passed ? 'text-emerald-600' : 'text-amber-600'}">${pct.toFixed(1)}%</div>
                  <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-1 overflow-hidden">
                    <div class="h-full ${passed ? 'bg-emerald-500' : 'bg-amber-500'}" style="width:${pct}%"></div>
                  </div>
                </div>
                <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div class="text-[11px] text-slate-500">ระดับคุณภาพ (Audit Grade)</div>
                  <div class="text-sm font-extrabold mt-0.5 ${passed ? 'text-emerald-600' : 'text-amber-600'}">${passed ? 'ดีเยี่ยม (ผ่านเกณฑ์ ≥ 80%)' : 'ต้องปรับปรุง (< 80%)'}</div>
                </div>
              </div>

              <!-- Interactive Scoring Table -->
              <div class="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                ${pt.items
                  .map(
                    (it, idx) => `
                  <div class="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-mono font-bold">${it.code}</span>
                      <span class="font-medium text-slate-800 dark:text-slate-200">${it.name}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <input type="range" min="0" max="${it.max}" value="${it.score}" data-mra-idx="${idx}"
                        class="mra-slider w-24 sm:w-32 accent-blue-600 cursor-pointer" />
                      <span class="w-12 text-right font-mono font-bold text-blue-700 dark:text-blue-400">${it.score}/${it.max}</span>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>
            `
                : subMode === 'icd'
                ? `
              <div class="space-y-3">
                <input id="mra-icd-search" type="text" placeholder="⚡ Smart Search: พิมพ์ค้นหารหัสโรคหรือชื่อโรค เช่น Sepsis, Heart Failure, AKI, E87.6..."
                  class="w-full min-h-[44px] px-3.5 rounded-xl border border-blue-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm" />
                <div id="mra-icd-list" class="space-y-2.5"></div>
              </div>
            `
                : `
              <!-- A4 Preview Form -->
              <div class="p-4 rounded-xl bg-white text-slate-900 border border-slate-300 shadow-sm space-y-3 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-2">
                  <div>
                    <div class="font-bold text-sm text-blue-900">แบบตรวจประเมินคุณภาพการบันทึกเวชระเบียนผู้ป่วย (${pt.name})</div>
                    <div class="text-[11px] text-slate-500">อ้างอิง คู่มือการตรวจประเมินคุณภาพการบันทึกเวชระเบียน (MRA Guideline) สปสช. ปี 2563 • Zero-PII Standard</div>
                  </div>
                  <span class="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-bold">คะแนนสุทธิ ${sum}/${full} (${pct.toFixed(1)}%)</span>
                </div>
                <div class="overflow-x-auto">
                  <table class="w-full border-collapse text-[11px]">
                    <thead>
                      <tr class="bg-slate-100">
                        <th class="border border-slate-300 px-2 py-1 text-left">หัวข้อการประเมิน (Contents)</th>
                        <th class="border border-slate-300 px-2 py-1 text-center w-16">เต็ม</th>
                        <th class="border border-slate-300 px-2 py-1 text-center w-16">ที่ได้</th>
                        <th class="border border-slate-300 px-2 py-1 text-left">สถานะ</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${pt.items
                        .map(
                          (it) => `
                        <tr>
                          <td class="border border-slate-300 px-2 py-1">${it.code}. ${it.name}</td>
                          <td class="border border-slate-300 px-2 py-1 text-center">${it.max}</td>
                          <td class="border border-slate-300 px-2 py-1 text-center font-bold text-blue-700">${it.score}</td>
                          <td class="border border-slate-300 px-2 py-1">${it.score === it.max ? 'ครบถ้วนสมบูรณ์' : 'ควรเพิ่มเติมรายละเอียด'}</td>
                        </tr>
                      `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            `
            }
          </div>
        </div>
      `;

      body.querySelectorAll('.mra-mode-btn').forEach((b) =>
        b.addEventListener('click', () => {
          subMode = b.dataset.mraMode;
          renderMra();
        })
      );
      body.querySelectorAll('.mra-pt-btn').forEach((b) =>
        b.addEventListener('click', () => {
          patientType = b.dataset.pt;
          renderMra();
        })
      );
      body.querySelectorAll('.mra-slider').forEach((sl) =>
        sl.addEventListener('input', () => {
          pt.items[Number(sl.dataset.mraIdx)].score = Number(sl.value);
          renderMra();
        })
      );

      if (subMode === 'icd') {
        const renderIcdList = (q) => {
          const kw = (q || '').toLowerCase();
          const filtered = icdRules.filter(
            (r) =>
              r.code.toLowerCase().includes(kw) ||
              r.title.toLowerCase().includes(kw) ||
              r.doctor.toLowerCase().includes(kw)
          );
          document.getElementById('mra-icd-list').innerHTML = filtered
            .map(
              (r) => `
            <div class="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2 py-0.5 rounded bg-rose-500/12 text-rose-600 dark:text-rose-400 font-bold">ICD-10 Rule • ${r.type}</span>
                <span class="px-2 py-0.5 rounded bg-slate-900 text-white font-mono font-bold">${r.code}</span>
              </div>
              <div class="font-bold text-sm text-slate-900 dark:text-white">${r.title}</div>
              <div class="text-slate-700 dark:text-slate-300"><b class="text-blue-700 dark:text-blue-400">สิ่งที่แพทย์ต้องเขียน:</b> ${r.doctor}</div>
              <div class="text-slate-500 dark:text-slate-400"><b>หลักฐาน Lab/Investigate:</b> ${r.lab}</div>
            </div>
          `
            )
            .join('');
        };
        const searchEl = document.getElementById('mra-icd-search');
        searchEl.addEventListener('input', () => renderIcdList(searchEl.value));
        renderIcdList('');
      }
      if (window.lucide) lucide.createIcons();
    }

    renderMra();
  }

  // ==========================================================================
  // 2. SMART HI CI NONSILA MODEL (Interactive District Map + 4W Forecast + LINE)
  // ==========================================================================
  function mountSmartHiCi(en) {
    const areas = [
      { id: 'all', name: 'ทั้งอำเภอโนนศิลา (46 หมู่บ้าน)', houses: '5,786', hi: 2.96, ci: 1.70, villages: '46/46', risk: 'low', forecast: [2.96, 3.12, 3.05, 2.88] },
      { id: 'banhan', name: 'ต.บ้านหัน (16 หมู่บ้าน)', houses: '1,940', hi: 5.40, ci: 2.68, villages: '16/16', risk: 'high', forecast: [5.40, 5.65, 5.20, 4.80] },
      { id: 'pueaiyai', name: 'ต.เปือยใหญ่ (8 หมู่บ้าน)', houses: '1,020', hi: 3.59, ci: 0.68, villages: '8/8', risk: 'watch', forecast: [3.59, 3.40, 3.25, 3.00] },
      { id: 'nondaeng', name: 'ต.โนนแดง (7 หมู่บ้าน)', houses: '910', hi: 3.25, ci: 1.49, villages: '7/7', risk: 'watch', forecast: [3.25, 3.10, 2.95, 2.70] },
      { id: 'nongplamo', name: 'ต.หนองปลาหมอ (8 หมู่บ้าน)', houses: '1,036', hi: 1.34, ci: 0.92, villages: '8/8', risk: 'safe', forecast: [1.34, 1.25, 1.15, 1.05] },
      { id: 'nonsila', name: 'ต.โนนศิลา (7 หมู่บ้าน)', houses: '880', hi: 0.75, ci: 0.18, villages: '7/7', risk: 'safe', forecast: [0.75, 0.72, 0.68, 0.60] }
    ];

    let selectedId = 'all';
    const body = document.getElementById('live-demo-body');

    function renderHiCi() {
      const a = areas.find((x) => x.id === selectedId) || areas[0];
      const riskBadge =
        a.risk === 'high'
          ? '<span class="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 font-bold text-[11px]">เสี่ยงสูง (เร่งควบคุม)</span>'
          : a.risk === 'watch'
          ? '<span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 font-bold text-[11px]">เฝ้าระวัง</span>'
          : '<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 font-bold text-[11px]">เสี่ยงต่ำ / ปกติ</span>';

      body.innerHTML = pdpaNoticeBanner(en) + `
        <div class="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 shadow-inner">
          <!-- Real Smart HI CI Blue Top Bar -->
          <div class="bg-gradient-to-r from-blue-900 via-blue-700 to-blue-600 text-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-bold text-sm sm:text-base">Smart HI CI Nonsila Model</div>
              <div class="text-[11px] text-blue-100">ระบบเฝ้าระวังดัชนีลูกน้ำยุงลาย อ.โนนศิลา จ.ขอนแก่น • ลิขสิทธิ์ ว1.014001</div>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-bold">Epi-Week 48/2569</span>
              <a href="${REAL_URLS['smart-hici']}" target="_blank" rel="noopener noreferrer"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold text-white">
                <span>${en ? 'Open Real App' : 'เปิดเว็บจริง'}</span>
                <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
              </a>
            </div>
          </div>

          <div class="p-4 space-y-4">
            <!-- Weather & Dengue Case Strip -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div class="font-bold text-slate-800 dark:text-white">สภาพอากาศวันนี้: มีเมฆบางส่วน</div>
                  <div class="text-[11px] text-slate-500">27.8°C (อ.โนนศิลา) • ฝนสะสม 0.9 มม.</div>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">ตัวคูณความเสี่ยง: +1</span>
              </div>
              <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div class="font-bold text-slate-800 dark:text-white">จำนวนผู้ป่วยไข้เลือดออกสัปดาห์นี้</div>
                  <div class="text-[11px] text-slate-500">สะสมทั้งปี พ.ศ. 2569: 8 ราย</div>
                </div>
                <span class="px-3 py-1 rounded-full bg-blue-100 text-blue-800 font-extrabold text-xs">ยอดรวม: 0 คน</span>
              </div>
            </div>

            <!-- 4 Bordered KPI Cards (Exact Real App Style) -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-blue-500/50">
                <div class="text-[11px] text-slate-500">หลังคาเรือนสำรวจ</div>
                <div class="text-xl font-extrabold text-blue-600 dark:text-blue-400">${a.houses}</div>
              </div>
              <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-rose-500/50">
                <div class="text-[11px] text-slate-500">ค่าเฉลี่ย HI (House Index)</div>
                <div class="text-xl font-extrabold text-rose-600 dark:text-rose-400">${a.hi.toFixed(2)}%</div>
                <div class="mt-0.5">${riskBadge}</div>
              </div>
              <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-sky-500/50">
                <div class="text-[11px] text-slate-500">ค่าเฉลี่ย CI (Container)</div>
                <div class="text-xl font-extrabold text-sky-600 dark:text-sky-400">${a.ci.toFixed(2)}%</div>
              </div>
              <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border-2 border-emerald-500/50">
                <div class="text-[11px] text-slate-500">ความครอบคลุมการรายงาน</div>
                <div class="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">${a.villages}</div>
                <div class="text-[10px] text-emerald-600 font-semibold">รายงานแล้ว 100.0%</div>
              </div>
            </div>

            <!-- Interactive Sub-district Map + LINE Mohpromt Flex Card -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div class="lg:col-span-7 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-800 dark:text-white">คลิกเลือกตำบลเพื่อดูค่า HI/CI &amp; พยากรณ์ 4 สัปดาห์:</span>
                  <button type="button" data-area="all" class="hici-area-btn text-[11px] font-bold text-blue-600 hover:underline">ดูทั้งอำเภอ</button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  ${areas
                    .slice(1)
                    .map((sub) => {
                      const active = selectedId === sub.id;
                      const color =
                        sub.risk === 'high'
                          ? 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300'
                          : sub.risk === 'watch'
                          ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300';
                      return `
                        <button type="button" data-area="${sub.id}"
                          class="hici-area-btn p-2.5 rounded-xl border-2 text-left transition ${color} ${active ? 'ring-2 ring-blue-600 scale-[1.02]' : 'opacity-85 hover:opacity-100'}">
                          <div class="text-xs font-bold truncate">${sub.name.split(' ')[0]}</div>
                          <div class="text-[11px] font-mono mt-0.5">HI ${sub.hi.toFixed(2)}%</div>
                        </button>
                      `;
                    })
                    .join('')}
                </div>
                <div class="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  ${a.forecast
                    .map(
                      (v, i) => `
                    <div class="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-center">
                      <div class="text-[10px] text-slate-500">สัปดาห์ +${i + 1}</div>
                      <div class="text-xs font-extrabold text-slate-900 dark:text-white">${v.toFixed(2)}%</div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <!-- LINE Mohpromt Flex Preview -->
              <div class="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col justify-between">
                <div class="bg-blue-700 text-white px-3.5 py-2.5 text-xs font-bold flex items-center justify-between">
                  <span>📊 สรุปสถานการณ์ LINE หมอพร้อม</span>
                  <span class="text-[10px] font-normal text-blue-200">Auto Flex</span>
                </div>
                <div class="p-3.5 text-xs space-y-2 flex-1">
                  <div class="font-bold text-slate-900 dark:text-white">${a.name}</div>
                  <div class="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                    <div>• ส่งรายงานครบ: <b>${a.villages} หมู่บ้าน (100%)</b></div>
                    <div>• ค่า HI: <b>${a.hi.toFixed(2)}%</b> | ค่า CI: <b>${a.ci.toFixed(2)}%</b></div>
                    <div>• พยากรณ์สัปดาห์หน้า: <b>${a.forecast[1].toFixed(2)}%</b></div>
                  </div>
                </div>
                <div class="p-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" id="hici-send-line"
                    class="w-full min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
                    จำลองส่งเข้ากลุ่ม LINE หมอพร้อม
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll('.hici-area-btn').forEach((btn) =>
        btn.addEventListener('click', () => {
          selectedId = btn.dataset.area;
          renderHiCi();
        })
      );
      document.getElementById('hici-send-line').addEventListener('click', () => {
        toast(`จำลองส่งสรุปสถานการณ์ (${a.name}) เข้า LINE หมอพร้อมเรียบร้อยแล้ว!`);
      });
      if (window.lucide) lucide.createIcons();
    }

    renderHiCi();
  }

  // ==========================================================================
  // 3. EPI-TRIAGE ALERT (Deep Teal Hospital Theme • 10 Disease Cards + LINE SRRT)
  // ==========================================================================
  function mountEpiTriage(en) {
    const groups = [
      { id: 'dengue', name: 'ไข้เลือดออก / ชิคุนกุนยา', sub: 'Dengue / Chikungunya', sla: 'แจ้งภายใน 24 ชม.', slaColor: 'bg-amber-100 text-amber-800', code506: '26 / 66', urgent: true, criteria: ['ไข้สูงลอย ≥ 2 วัน + เกล็ดเลือดต่ำ / NS1 Positive', 'พบผู้ป่วยรายแรกในหมู่บ้าน หรือพบ ≥ 2 รายใน 14 วัน'], advice: 'เข้าเกณฑ์สอบสวนโรคเฉพาะราย! แจ้งทีม SRRT ลงควบคุมลูกน้ำยุงลายและพ่นหมอกควันภายใน 24 ชม.' },
      { id: 'food', name: 'อาหารเป็นพิษ / อุจจาระร่วงรุนแรง', sub: 'Food Poisoning / Cholera', sla: 'ด่วน 3–24 ชม.', slaColor: 'bg-orange-100 text-orange-800', code506: '03 / 01', urgent: true, criteria: ['พบผู้ป่วยเป็นกลุ่มก้อน ≥ 2 ราย จากแหล่งอาหารเดียวกัน', 'สงสัยอหิวาตกโรค / ถ่ายเป็นน้ำซาวข้าว'], advice: 'เข้าเกณฑ์สอบสวนด่วน! เก็บ Rectal Swab + ตัวอย่างอาหาร และแจ้งทีม SRRT ภายใน 3 ชม.' },
      { id: 'lepto', name: 'โรคฉี่หนู / สครับไทฟัส', sub: 'Leptospirosis / Scrub Typhus', sla: 'แจ้งภายใน 24 ชม.', slaColor: 'bg-amber-100 text-amber-800', code506: '43 / 44', urgent: true, criteria: ['มีไข้ + ปวดน่อง/ตาแดง หรือพบแผล Eschar', 'ประวัติลุยน้ำย่ำโคลน/เข้าป่าภายใน 14 วัน'], advice: 'ลง ร.ง. 506 และประสานทีม SRRT สอบสวนปัจจัยเสี่ยงสิ่งแวดล้อมภายใน 24 ชม.' },
      { id: 'suis', name: 'ไข้หูดับ', sub: 'Streptococcus suis', sla: 'แจ้งภายใน 24 ชม.', slaColor: 'bg-amber-100 text-amber-800', code506: '82', urgent: true, criteria: ['ประวัติรับประทานหมูดิบ/ลาบเลือดดิบ', 'ไข้สูง ปวดศีรษะรุนแรง หรือสูญเสียการได้ยิน'], advice: 'แจ้งทีม SRRT สอบสวนแหล่งเนื้อสุกรและสื่อสารความเสี่ยงชุมชนทันทีภายใน 24 ชม.' },
      { id: 'measles', name: 'โรคหัด / หัดเยอรมัน', sub: 'Measles / Rubella', sla: 'แจ้งภายใน 24 ชม.', slaColor: 'bg-amber-100 text-amber-800', code506: '21 / 22', urgent: true, criteria: ['ไข้ + ผื่น Maculopapular + ไอ/น้ำมูก/ตาแดง'], advice: 'เก็บตัวอย่าง Throat Swab + Serum IgM และแจ้ง SRRT แยกกัก/ตรวจสอบวัคซีนผู้สัมผัสภายใน 24 ชม.' },
      { id: 'rabies', name: 'โรคพิษสุนัขบ้า / สัมผัสสัตว์สงสัย', sub: 'Rabies', sla: 'ฉุกเฉินภายใน 3 ชม.', slaColor: 'bg-rose-100 text-rose-800', code506: '42', urgent: true, criteria: ['ถูกสัตว์เลี้ยงลูกด้วยนมสงสัยบ้ากัด/ข่วน', 'สัตว์ตายผิดปกติหรือผลหัวสัตว์เป็นบวก'], advice: 'ฉุกเฉินภายใน 3 ชม.! ประสานปศุสัตว์อำเภอ ค้นหาผู้สัมผัสทั้งหมดและยืนยันวัคซีน PEP' },
      { id: 'flu', name: 'ไข้หวัดใหญ่ / โควิด-19', sub: 'Influenza / COVID-19 / SARI', sla: 'แจ้ง 3–24 ชม.', slaColor: 'bg-sky-100 text-sky-800', code506: '15', urgent: false, criteria: ['ผู้ป่วยเดี่ยว อาการไม่รุนแรง (ยังไม่พบการระบาดเป็นกลุ่มก้อน)'], advice: 'ยังไม่เข้าเกณฑ์สอบสวนเฉพาะรายเร่งด่วน — ลงรายงาน ร.ง. 506 รหัส 15 ตามเกณฑ์ปกติและให้สุขศึกษา' },
      { id: 'emerging', name: 'โรคติดต่ออันตราย / กลุ่มก้อนไม่ทราบสาเหตุ', sub: 'Emerging / Unknown Cluster', sla: 'แจ้งทันทีภายใน 3 ชม.', slaColor: 'bg-rose-600 text-white', code506: '99', urgent: true, criteria: ['พบกลุ่มก้อนผู้ป่วยอาการรุนแรงไม่ทราบสาเหตุ ≥ 2 ราย หรือเสียชีวิตผิดปกติ'], advice: 'แจ้งทีม SRRT และ สสจ.ขอนแก่น ทันทีภายใน 3 ชม. พร้อมแยกกักผู้ป่วยตามมาตรฐาน IC' }
    ];

    let selectedId = 'dengue';
    let hnValue = '590128310';
    let wardValue = 'หอผู้ป่วยใน (IPD)';
    const body = document.getElementById('live-demo-body');

    function maskHN(raw) {
      const clean = (raw || '590128310').trim();
      if (clean.length <= 4) return '****';
      return clean.slice(0, 3) + '****' + clean.slice(-2);
    }

    function renderEpi() {
      const g = groups.find((x) => x.id === selectedId) || groups[0];
      const masked = maskHN(hnValue);

      body.innerHTML = pdpaNoticeBanner(en) + `
        <div class="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 shadow-inner">
          <!-- Exact Deep Teal Header of Epi-Triage Alert -->
          <div class="bg-[#0f5c54] text-white px-4 py-3.5 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="font-bold text-sm sm:text-base">Epi-Triage Alert</div>
                <div class="text-[11px] text-teal-100">โรงพยาบาลโนนศิลา • ระบบคัดกรองและแจ้งเตือนสอบสวนโรค (75 โรค)</div>
              </div>
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-bold">⚡ สรุปหลัก 4 เช็กด่วน</span>
                <a href="${REAL_URLS['epi-triage']}" target="_blank" rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold text-white">
                  <span>${en ? 'Open Real App' : 'เปิดเว็บจริง'}</span>
                  <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                </a>
              </div>
            </div>
            <input id="epi-search-box" type="text" placeholder="ค้นหาโรค อาการ หรือรหัส ร.ง.506 (เช่น ไข้เลือดออก, หมูดิบ, พิษสุนัขบ้า, 26)..."
              class="w-full min-h-[40px] px-3.5 rounded-xl bg-white text-slate-900 text-xs sm:text-sm" />
          </div>

          <div class="p-4 space-y-4">
            <!-- Stepper -->
            <div class="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <span class="px-2.5 py-1 rounded-full bg-[#0f5c54] text-white">1 เลือกกลุ่มโรค</span>
              <span>›</span>
              <span class="px-2.5 py-1 rounded-full bg-blue-600 text-white">2 ติ๊กเกณฑ์เข้าข่าย</span>
              <span>›</span>
              <span class="px-2.5 py-1 rounded-full bg-emerald-600 text-white">3 AI ประเมิน &amp; แจ้ง LINE SRRT</span>
            </div>

            <!-- Disease Cards Grid -->
            <div id="epi-cards-grid" class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${groups
                .map(
                  (item) => `
                <button type="button" data-epi-id="${item.id}"
                  class="epi-card-btn p-2.5 rounded-xl border text-left transition ${
                    selectedId === item.id
                      ? 'border-[#0f5c54] bg-teal-50 dark:bg-teal-950/50 ring-2 ring-[#0f5c54]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-500'
                  }">
                  <span class="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${item.slaColor}">${item.sla}</span>
                  <div class="text-xs font-bold text-slate-900 dark:text-white mt-1 leading-snug">${item.name}</div>
                  <div class="text-[10px] text-slate-500 truncate">${item.sub}</div>
                </button>
              `
                )
                .join('')}
            </div>

            <!-- Step 2 & 3 Split: PDPA Form + Simulated LINE SRRT_NSL-MODEL Chat -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
              <div class="lg:col-span-6 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                <div class="font-bold text-slate-900 dark:text-white">เกณฑ์คัดกรอง: ${g.name} (ร.ง.506: ${g.code506})</div>
                <div class="space-y-1.5">
                  ${g.criteria
                    .map(
                      (c) => `
                    <label class="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                      <input type="checkbox" checked class="mt-0.5 accent-[#0f5c54]" />
                      <span>${c}</span>
                    </label>
                  `
                    )
                    .join('')}
                </div>
                <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-500 mb-1">HN ผู้ป่วย (PDPA Mask)</label>
                    <input id="epi-hn-in" value="${hnValue}" class="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-slate-500 mb-1">แผนกที่แจ้ง</label>
                    <select id="epi-ward-in" class="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs">
                      ${['หอผู้ป่วยใน (IPD)', 'ห้องฉุกเฉิน (ER)', 'ผู้ป่วยนอก (OPD)'].map((w) => `<option ${w === wardValue ? 'selected' : ''}>${w}</option>`).join('')}
                    </select>
                  </div>
                </div>
              </div>

              <!-- Simulated LINE SRRT_NSL-MODEL Chat -->
              <div class="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-[#8cabd9] dark:bg-slate-800 flex flex-col justify-between">
                <div class="bg-[#2c3e50] text-white px-3.5 py-2 text-xs font-bold flex items-center justify-between">
                  <span>‹ SRRT_NSL-MODEL</span>
                  <span class="text-[10px] text-emerald-300">AI + LINE OA</span>
                </div>
                <div class="p-3 space-y-2">
                  <div class="rounded-xl overflow-hidden bg-white text-slate-900 shadow-sm text-xs">
                    <div class="${g.urgent ? 'bg-rose-600' : 'bg-emerald-600'} text-white px-3 py-2 font-bold">
                      ${g.urgent ? '🚨 AI ประเมิน: เข้าเกณฑ์สอบสวนโรค!' : '✅ AI ประเมิน: ยังไม่เข้าเกณฑ์เร่งด่วน'}
                    </div>
                    <div class="p-3 space-y-1.5">
                      <div class="font-bold">${g.name}</div>
                      <div class="text-[11px] text-slate-500 font-mono">HN (PDPA): <b class="text-blue-700">${masked}</b> | ${wardValue} | ร.ง.506: ${g.code506}</div>
                      <p class="text-[11px] text-slate-700 leading-relaxed pt-1 border-t border-slate-100">${g.advice}</p>
                    </div>
                  </div>
                </div>
                <div class="p-2.5 bg-white/90 dark:bg-slate-900/90">
                  <button type="button" id="epi-send-btn"
                    class="w-full min-h-[38px] rounded-xl bg-[#06c755] hover:bg-[#05b34c] text-white text-xs font-bold transition">
                    ส่งแจ้งเตือนเข้ากลุ่ม LINE SRRT (จำลอง)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll('.epi-card-btn').forEach((btn) =>
        btn.addEventListener('click', () => {
          selectedId = btn.dataset.epiId;
          renderEpi();
        })
      );

      document.getElementById('epi-hn-in').addEventListener('input', (e) => {
        hnValue = e.target.value;
        renderEpi();
        const el = document.getElementById('epi-hn-in');
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      });

      document.getElementById('epi-ward-in').addEventListener('change', (e) => {
        wardValue = e.target.value;
        renderEpi();
      });

      document.getElementById('epi-search-box').addEventListener('input', (e) => {
        const kw = e.target.value.toLowerCase();
        body.querySelectorAll('.epi-card-btn').forEach((btn) => {
          const item = groups.find((x) => x.id === btn.dataset.epiId);
          const match =
            item.name.toLowerCase().includes(kw) ||
            item.sub.toLowerCase().includes(kw) ||
            item.code506.toLowerCase().includes(kw);
          btn.style.display = match ? '' : 'none';
        });
      });

      document.getElementById('epi-send-btn').addEventListener('click', () => {
        toast(`จำลองส่งแจ้งเตือน ${g.name} (HN: ${masked}) เข้า LINE SRRT_NSL-MODEL แล้ว!`);
      });

      if (window.lucide) lucide.createIcons();
    }

    renderEpi();
  }
})();
