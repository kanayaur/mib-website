/**
 * MIB INTERNAL ARCHIVE TERMINAL — CLEAN BEHAVIORAL JAVASCRIPT
 *
 * All content paragraphs and page markup live directly in each HTML file
 * (index.html, reports.html, report-001.html, report-002.html, report-028.html,
 * profile.html, about.html). This script handles only persistent state,
 * interactive controls, form validation, scroll effects, and optional audio.
 */
(() => {
  'use strict';

  /* ============================================================
     1. PERSISTENT STATE (localStorage shared across all 7 pages)
  ============================================================ */
  const STORAGE_KEY = 'mib_terminal_028_state_v2';
  const prefersReduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const DEFAULT_STATE = {
    authenticated: false,
    completedReports: [],
    activeReportId: '001',
    resetCount: 7,
    justReset: false,
    settings: {
      theme: 'dark',
      motion: prefersReduced ? 'reduced' : 'full',
      crt: 'off',
      sfx: 'off',
    },
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const parsed = JSON.parse(raw);
      return {
        ...JSON.parse(JSON.stringify(DEFAULT_STATE)),
        ...parsed,
        settings: {
          ...DEFAULT_STATE.settings,
          ...(parsed.settings || {}),
        },
      };
    } catch {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  const state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore private browsing storage limits.
    }
  }

  function applyEnvironmentSettings() {
    const root = document.documentElement;
    root.dataset.theme = state.settings.theme;
    root.dataset.motion = state.settings.motion;
    root.dataset.crt = state.settings.crt;

    const telemetry = document.getElementById('footerTelemetry');
    if (telemetry) {
      telemetry.textContent =
        `CLEARANCE: LEVEL 01 // THEME: ${state.settings.theme === 'dark' ? 'DARK' : 'LIGHT DOSSIER'} // MOTION: ${state.settings.motion.toUpperCase()}`;
    }
  }

  const isReportCompleted = (id) => state.completedReports.includes(id);
  const isIncident028Unlocked = () => isReportCompleted('001') && isReportCompleted('002');

  function markReportCompleted(id) {
    if (!state.completedReports.includes(id)) {
      state.completedReports.push(id);
      saveState();
    }
  }

  function performProtocol028Reset() {
    state.completedReports = [];
    state.activeReportId = '001';
    state.resetCount += 1;
    state.justReset = true;
    saveState();
  }

  function clearJustResetFlag() {
    if (state.justReset) {
      state.justReset = false;
      saveState();
    }
  }

  /* ============================================================
     2. OPTIONAL WEB AUDIO TERMINAL SFX (Default OFF)
  ============================================================ */
  let audioCtx = null;

  function getAudioCtx() {
    if (state.settings.sfx !== 'on') return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', peak = 0.04) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const sfx = {
    click: () => playTone(680, 0.045, 'triangle', 0.03),
    select: () => {
      playTone(520, 0.06, 'sine', 0.03);
      setTimeout(() => playTone(780, 0.07, 'sine', 0.025), 45);
    },
    error: () => playTone(210, 0.14, 'sawtooth', 0.035),
    unlock: () => {
      playTone(440, 0.08, 'triangle', 0.035);
      setTimeout(() => playTone(660, 0.09, 'triangle', 0.035), 80);
      setTimeout(() => playTone(880, 0.16, 'sine', 0.04), 160);
    },
    glitch: () => {
      playTone(130, 0.09, 'square', 0.025);
      setTimeout(() => playTone(92, 0.12, 'sawtooth', 0.02), 60);
    },
    neuralyzer: () => {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(1950, now + 0.35);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.68);
    },
  };

  /* ============================================================
     3. UI HELPERS (Toast & ASCII Scramble)
  ============================================================ */
  let toastTimer = null;
  function showToast(message) {
    const toastEl = document.getElementById('statusToast');
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3400);
  }

  const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/:-';
  function scrambleText(el, targetText) {
    if (!el) return;
    if (state.settings.motion === 'reduced') {
      el.textContent = targetText;
      return;
    }
    clearInterval(el._scrambleId);
    let step = 0;
    const maxSteps = 9;
    el._scrambleId = setInterval(() => {
      step += 1;
      const lockedCount = Math.floor((step / maxSteps) * targetText.length);
      let out = '';
      for (let i = 0; i < targetText.length; i += 1) {
        out +=
          i < lockedCount || targetText[i] === ' '
            ? targetText[i]
            : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
      }
      el.textContent = out;
      if (step >= maxSteps) {
        clearInterval(el._scrambleId);
        el.textContent = targetText;
      }
    }, 24);
  }

  /* ============================================================
     4. OPTION B ONBOARDING (Enhances HTML markup in index.html)
  ============================================================ */
  function startOnboarding() {
    const overlay = document.getElementById('onboardingOverlay');
    const topTag = document.getElementById('onboardingTopTag');
    const progressFill = document.getElementById('bootProgressFill');
    const skipBtn = document.getElementById('btnSkipOnboarding');
    if (!overlay) return;

    const steps = {
      boot: document.getElementById('onboardStepBoot'),
      signin: document.getElementById('onboardStepSignIn'),
      scan: document.getElementById('onboardStepScan'),
      granted: document.getElementById('onboardStepGranted'),
    };

    const showStep = (name) => {
      Object.entries(steps).forEach(([k, el]) => {
        if (el) el.hidden = k !== name;
      });
    };

    let timers = [];
    let finished = false;
    const schedule = (fn, ms) => {
      const id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    };

    function finish() {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKeyDown);
      state.authenticated = true;
      saveState();
      document.body.style.overflow = '';
      overlay.classList.add('is-hidden');
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        sfx.click();
        finish();
      }
    }

    skipBtn.onclick = () => {
      sfx.click();
      finish();
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    overlay.classList.remove('is-hidden');
    progressFill.style.width = '0%';

    // Step 1: Letter-illuminating boot loader
    showStep('boot');
    topTag.textContent = '< CHECKING CONNECTION >';
    const chars = steps.boot.querySelectorAll('.boot-char');
    const stepMs = state.settings.motion === 'reduced' ? 25 : 75;
    chars.forEach((span, idx) => {
      span.classList.remove('is-lit');
      schedule(() => {
        span.classList.add('is-lit');
        progressFill.style.width = `${Math.round(((idx + 1) / chars.length) * 100)}%`;
      }, stepMs * (idx + 1));
    });

    // Step 2: Sign In
    schedule(() => {
      showStep('signin');
      topTag.textContent = '< CONNECTION SUCCESSFUL >';
      progressFill.style.width = '50%';
    }, stepMs * chars.length + (state.settings.motion === 'reduced' ? 180 : 360));

    document.getElementById('mibSignInForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      sfx.select();
      // Step 3: Retinal Scan
      showStep('scan');
      topTag.textContent = '< CONFIRMING IDENTITY >';
      progressFill.style.width = '78%';

      schedule(() => {
        // Step 4: Access Granted
        showStep('granted');
        topTag.textContent = '< IDENTITY CONFIRMED >';
        progressFill.style.width = '100%';
        sfx.unlock();
        schedule(finish, state.settings.motion === 'reduced' ? 280 : 700);
      }, state.settings.motion === 'reduced' ? 350 : 1050);
    });
  }

  /* ============================================================
     5. HOME PAGE CONTROLLER (index.html — Cipher Layout + Option 2 Dotted Earth)
  ============================================================ */
  function initHomePage() {
    const completedCount = ['001', '002'].filter(isReportCompleted).length;
    const remainingCount = 2 - completedCount;
    const unlocked028 = isIncident028Unlocked();
    const quotaPct = Math.max(8, Math.round((completedCount / 2) * 100));

    // Sync dynamic shift text & breach visibility
    const sublineEl = document.getElementById('homeHeroSubline');
    const sublineText = unlocked028
      ? 'ALL FILINGS VERIFIED.'
      : remainingCount === 1
        ? 'ONE REPORT PENDING.'
        : 'TWO REPORTS PENDING.';
    if (sublineEl) {
      sublineEl.textContent = sublineText;
      sublineEl.classList.toggle('is-locked', unlocked028);
    }

    const bodyPending = document.getElementById('homeHeroBodyPending');
    const bodyUnlocked = document.getElementById('homeHeroBodyUnlocked');
    const primaryCta = document.getElementById('homePrimaryCta');
    if (bodyPending) bodyPending.hidden = unlocked028;
    if (bodyUnlocked) bodyUnlocked.hidden = !unlocked028;
    if (primaryCta) primaryCta.textContent = unlocked028 ? 'INSPECT REPORTS' : 'OPEN REPORTS';

    const noticeCard = document.getElementById('homeNoticeCard');
    const noticeNormal = document.getElementById('homeNoticeNormal');
    const noticeBreach = document.getElementById('homeNoticeBreach');
    const quotaBadge = document.getElementById('homeQuotaBadge');
    const quotaFill = document.getElementById('homeQuotaFill');
    const quotaBarWrap = document.getElementById('homeQuotaBarWrap');

    if (noticeCard) noticeCard.classList.toggle('is-breach', unlocked028);
    if (noticeNormal) noticeNormal.hidden = unlocked028;
    if (noticeBreach) noticeBreach.hidden = !unlocked028;
    if (quotaBadge) quotaBadge.textContent = `${completedCount} / 2 FILED`;
    if (quotaFill) quotaFill.style.width = `${quotaPct}%`;
    if (quotaBarWrap) {
      quotaBarWrap.setAttribute('aria-valuenow', String(Math.round((completedCount / 2) * 100)));
    }

    // Update 3 foreground report cards
    ['001', '002'].forEach((id) => {
      const tag = document.querySelector(`[data-status-tag="${id}"]`);
      if (tag) tag.textContent = isReportCompleted(id) ? 'FILED' : 'TO REVIEW';
    });

    const card028 = document.getElementById('homeCard028');
    const tag028 = document.querySelector('[data-status-tag="028"]');
    const title028 = document.getElementById('homeCard028Title');
    const desc028Locked = document.getElementById('homeCard028DescLocked');
    const desc028Unlocked = document.getElementById('homeCard028DescUnlocked');

    if (card028) card028.classList.toggle('is-locked', !unlocked028);
    if (tag028) tag028.textContent = unlocked028 ? 'EXPOSED // BREACH' : 'LOCKED // LVL 02+';
    if (title028) title028.textContent = unlocked028 ? 'INCIDENT 028 — EXPOSED' : 'INCIDENT 028 — SEALED';
    if (desc028Locked) desc028Locked.hidden = unlocked028;
    if (desc028Unlocked) desc028Unlocked.hidden = !unlocked028;

    card028?.addEventListener('click', (e) => {
      if (!unlocked028) {
        e.preventDefault();
        sfx.error();
        showToast('ACCESS DENIED: Complete Case #001 and Case #002 before accessing higher files.');
      } else {
        sfx.select();
      }
    });

    // Option 2: 3D Rotating Dotted Halftone Earth + Glowing Case Pings
    const canvas = document.getElementById('homeDottedGlobe');
    if (canvas && canvas.getContext) {
      const ctx = canvas.getContext('2d');
      let angle = -0.52;

      function isLand(lat, lon) {
        if (lat > 16 && lat < 70 && lon > -140 && lon < -55) {
          if (lat < 30 && lon < -108) return false;
          if (lat > 52 && lon > -78 && lon < -62) return false;
          return true;
        }
        if (lat > -54 && lat < 13 && lon > -81 && lon < -34) {
          if (lat < -20 && lon > -55) return false;
          return true;
        }
        if (lat > 36 && lat < 71 && lon > -10 && lon < 42) return true;
        if (lat > -35 && lat < 36 && lon > -18 && lon < 51) {
          if (lat < 4 && lon < 8) return false;
          return true;
        }
        if (lat > 10 && lat < 74 && lon > 42 && lon < 148) {
          if (lat < 24 && lon > 68 && lon < 94) return lat > 14;
          return true;
        }
        if (lat > -9 && lat < 8 && lon > 95 && lon < 141) return Math.abs(lon % 11) < 6;
        if (lat > -38 && lat < -12 && lon > 113 && lon < 153) return true;
        if (lat > 60 && lat < 82 && lon > -52 && lon < -18) return true;
        return false;
      }

      const dots = [];
      for (let lat = -78; lat <= 80; lat += 4.1) {
        const latRad = (lat * Math.PI) / 180;
        const stepLon = Math.max(4.4, 4.4 / Math.max(0.25, Math.cos(latRad)));
        for (let lon = -180; lon < 180; lon += stepLon) {
          const land = isLand(lat, lon);
          if (land || (Math.abs(Math.round(lat)) % 12 === 0 && Math.abs(Math.round(lon)) % 12 === 0)) {
            dots.push({ lat: latRad, lon: (lon * Math.PI) / 180, land });
          }
        }
      }

      const casePings = [
        { label: '#001 NY', lat: (40.75 * Math.PI) / 180, lon: (-73.84 * Math.PI) / 180, danger: false },
        { label: '#002 AMONI-RAM', lat: (19.24 * Math.PI) / 180, lon: (50.12 * Math.PI) / 180, danger: false },
      ];
      if (unlocked028) {
        casePings.push({ label: '#028 BREACH', lat: (36.5 * Math.PI) / 180, lon: (-12.0 * Math.PI) / 180, danger: true });
      }

      function drawHomeGlobe() {
        const w = canvas.width;
        const h = canvas.height;
        const cx = w * 0.5;
        const cy = h * 0.94;
        const R = 282;
        const tilt = 0.22;

        ctx.clearRect(0, 0, w, h);

        const isLight = document.documentElement.dataset.theme === 'light';
        const isReduced = state.settings.motion === 'reduced';
        const accentRgb = isLight ? '10, 122, 144' : '80, 219, 244';
        const dangerRgb = isLight ? '184, 29, 61' : '255, 107, 129';
        const brightRgb = isLight ? '12, 13, 18' : '236, 254, 254';

        // Atmospheric Rim Halo
        const halo = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R * 1.18);
        halo.addColorStop(0, `rgba(${accentRgb}, ${isLight ? 0.14 : 0.3})`);
        halo.addColorStop(0.55, `rgba(${accentRgb}, ${isLight ? 0.06 : 0.14})`);
        halo.addColorStop(1, `rgba(${accentRgb}, 0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.18, Math.PI, Math.PI * 2);
        ctx.fill();

        // Subtle Sphere Core Depth
        const core = ctx.createRadialGradient(cx - 45, cy - 135, 24, cx, cy, R);
        core.addColorStop(0, `rgba(${accentRgb}, ${isLight ? 0.1 : 0.14})`);
        core.addColorStop(1, isLight ? 'rgba(237, 246, 247, 0.96)' : 'rgba(12, 13, 18, 0.95)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(cx, cy, R, Math.PI, Math.PI * 2);
        ctx.fill();

        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);

        for (let i = 0; i < dots.length; i += 1) {
          const d = dots[i];
          const lon = d.lon + angle;
          const x0 = Math.cos(d.lat) * Math.sin(lon);
          const y0 = Math.sin(d.lat);
          const z0 = Math.cos(d.lat) * Math.cos(lon);

          const y1 = y0 * cosT - z0 * sinT;
          const z1 = y0 * sinT + z0 * cosT;
          if (z1 < -0.05) continue;

          const sx = cx + x0 * R;
          const sy = cy - y1 * R;
          if (sy > h + 4) continue;

          const depth = Math.max(0, z1);
          const alpha = d.land ? 0.25 + depth * 0.74 : 0.08 + depth * 0.16;
          const radius = d.land ? 1.18 + depth * 1.18 : 0.85;

          ctx.fillStyle =
            depth > 0.72 && d.land
              ? `rgba(${brightRgb}, ${alpha * 0.92})`
              : `rgba(${accentRgb}, ${alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp Horizon Rim
        ctx.strokeStyle = `rgba(${accentRgb}, 0.56)`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(cx, cy, R, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Glowing Case Pings
        const pulse = isReduced ? 0.45 : (Math.sin(Date.now() * 0.004) + 1) * 0.5;
        casePings.forEach((p) => {
          const lon = p.lon + angle;
          const x0 = Math.cos(p.lat) * Math.sin(lon);
          const y0 = Math.sin(p.lat);
          const z0 = Math.cos(p.lat) * Math.cos(lon);
          const y1 = y0 * cosT - z0 * sinT;
          const z1 = y0 * sinT + z0 * cosT;
          if (z1 < 0.06) return;

          const sx = cx + x0 * R;
          const sy = cy - y1 * R;
          if (sy > h - 42) return;

          const pingRgb = p.danger ? dangerRgb : accentRgb;
          ctx.strokeStyle = `rgba(${pingRgb}, ${0.38 + pulse * 0.55})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(sx, sy, 8 + pulse * 6, 0, Math.PI * 2);
          ctx.stroke();

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = p.danger ? (isLight ? '#B81D3D' : '#FF6B81') : isLight ? '#0A7A90' : '#ECFEFE';
          ctx.fillRect(-4.5, -4.5, 9, 9);
          ctx.restore();

          ctx.font = '700 11px monospace';
          ctx.fillStyle = p.danger ? (isLight ? '#B81D3D' : '#FF6B81') : isLight ? '#0C0D12' : '#ECFEFE';
          ctx.fillText(p.label, sx + 14, sy + 4);
        });
      }

      function animateGlobe() {
        if (state.settings.motion === 'full') angle += 0.0022;
        drawHomeGlobe();
        requestAnimationFrame(animateGlobe);
      }
      animateGlobe();
    }

    // Subtle post-reset welcome glitch
    if (state.justReset) {
      const heading = document.getElementById('homeWelcomeHeading');
      const cycleNum = String(state.resetCount).padStart(2, '0');
      const restoredText = heading ? heading.textContent : '';
      clearJustResetFlag();

      if (heading) {
        setTimeout(() => {
          if (!document.body.contains(heading)) return;
          sfx.glitch();
          if (state.settings.motion === 'reduced') {
            heading.textContent = `WELCOME BACK, 028. // CYCLE #${cycleNum}`;
            setTimeout(() => { heading.textContent = restoredText; }, 1600);
          } else {
            heading.classList.add('welcome-glitch');
            heading.textContent = `YOU HAVE BEEN HERE BEFORE. // RESET #${cycleNum}`;
            setTimeout(() => {
              heading.textContent = restoredText;
              heading.classList.remove('welcome-glitch');
            }, 950);
          }
        }, 550);
      }
    }

    if (!state.authenticated) {
      startOnboarding();
    }
  }

  /* ============================================================
     6. MAIN REPORT PAGE CONTROLLER (reports.html — Figma MAIN REPORT PAGE)
  ============================================================ */
  function initReportsPage() {
    const unlocked028 = isIncident028Unlocked();
    const completedCount = ['001', '002'].filter(isReportCompleted).length;

    const quotaLabel = document.getElementById('reportsQuotaLabel');
    if (quotaLabel) {
      quotaLabel.textContent = `CLEARANCE LEVEL 01 // ${completedCount} OF 2 FILED`;
    }
    const breachBanner = document.getElementById('reportsBreachBanner');
    if (breachBanner) breachBanner.hidden = !unlocked028;

    // Sync /2 vs /3 counter across all 3 preview tabs
    document.querySelectorAll('[data-reports-total]').forEach((el) => {
      el.textContent = unlocked028 ? '/3' : '/2';
    });
    const idx028 = document.getElementById('preview028Index');
    if (idx028) idx028.textContent = unlocked028 ? '3' : '?';

    // Sync RECENTLY MODIFIED Cipher cards & Incident 028 unlock state
    ['001', '002'].forEach((id) => {
      const done = isReportCompleted(id);
      document.querySelectorAll(`[data-report-badge="${id}"]`).forEach((el) => {
        el.textContent = done ? 'FILED' : 'TO REVIEW';
      });
      const cta = document.querySelector(`[data-report-cta="${id}"]`);
      if (cta) cta.textContent = done ? 'REVIEW FILING' : 'OPEN REPORT';
    });

    document.querySelectorAll('[data-report-badge="028"]').forEach((el) => {
      el.textContent = unlocked028 ? 'EXPOSED // BREACH' : 'LOCKED // LVL 02+';
    });

    const summaryLocked = document.getElementById('preview028SummaryLocked');
    const summaryUnlocked = document.getElementById('preview028SummaryUnlocked');
    const btnPreviewLocked = document.getElementById('btnPreview028Locked');
    const linkPreviewUnlocked = document.getElementById('linkPreview028Unlocked');
    const recentCard028 = document.getElementById('recentCard028');
    const recentCard028Foot = document.getElementById('recentCard028Foot');

    if (summaryLocked) summaryLocked.hidden = unlocked028;
    if (summaryUnlocked) summaryUnlocked.hidden = !unlocked028;
    if (btnPreviewLocked) btnPreviewLocked.hidden = unlocked028;
    if (linkPreviewUnlocked) linkPreviewUnlocked.hidden = !unlocked028;
    if (recentCard028) recentCard028.classList.toggle('is-locked', !unlocked028);
    if (recentCard028Foot) {
      recentCard028Foot.textContent = unlocked028 ? 'OPEN INCIDENT 028 →' : 'LOCKED // NO CLEARANCE';
      recentCard028Foot.classList.toggle('cipher-card-foot--danger', !unlocked028);
    }

    const handleLockedClick = () => {
      sfx.error();
      showToast('CLEARANCE DENIED: File Case #001 (Edgar the Bug) and Case #002 (Amoni-Ram) first.');
    };
    btnPreviewLocked?.addEventListener('click', handleLockedClick);
    recentCard028?.addEventListener('click', (e) => {
      if (!unlocked028) {
        e.preventDefault();
        handleLockedClick();
      } else {
        sfx.select();
      }
    });

    const reportZone = document.getElementById('mainReportZone');
    const leaderOverlay = document.getElementById('mainLeaderOverlay');
    const leaderLine = document.getElementById('mainLeaderLine');
    const leaderDot = document.getElementById('mainLeaderDot');
    const casePill = document.getElementById('mainCasePill');
    const targetLine = document.getElementById('radarTargetLine');
    const coordsReadout = document.getElementById('radarCoordsReadout');

    let currentReportId = ['001', '002', '028'].includes(state.activeReportId) ? state.activeReportId : '001';
    let leaderRafPending = false;

    // Dynamically connect active diamond point on globe <-> top-left corner of sticky preview tab
    function updateLeaderLine() {
      leaderRafPending = false;
      if (!reportZone || !leaderOverlay || !leaderLine) return;

      if (window.innerWidth <= 1024) {
        leaderLine.setAttribute('points', '');
        if (leaderDot) leaderDot.setAttribute('r', '0');
        return;
      }

      const activeNode = reportZone.querySelector(`.radar-node[data-radar-select="${currentReportId}"] .radar-diamond`);
      const activeCard = reportZone.querySelector('[data-preview-card]:not([hidden])');
      if (!activeNode || !activeCard) return;

      const zoneRect = reportZone.getBoundingClientRect();
      const nodeRect = activeNode.getBoundingClientRect();
      const cardRect = activeCard.getBoundingClientRect();

      const x1 = nodeRect.left + nodeRect.width / 2 - zoneRect.left;
      const y1 = nodeRect.top + nodeRect.height / 2 - zoneRect.top;
      const x2 = cardRect.left - zoneRect.left;
      const y2 = cardRect.top - zoneRect.top + 1;

      const horizontalSpan = Math.max(40, x2 - x1);
      const diagonalDx = Math.min(Math.max(36, Math.abs(y2 - y1) * 0.55), horizontalSpan * 0.52);
      const elbowX = Math.min(x2 - 22, x1 + diagonalDx);

      const isSecret = currentReportId === '028';
      const isLight = document.documentElement.dataset.theme === 'light';
      const strokeColor = isSecret
        ? (isLight ? '#B81D3D' : '#FF6B81')
        : (isLight ? '#0A7A90' : '#50DBF4');

      leaderOverlay.setAttribute('viewBox', `0 0 ${zoneRect.width} ${zoneRect.height}`);
      leaderLine.setAttribute('points', `${x1.toFixed(1)},${y1.toFixed(1)} ${elbowX.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`);
      leaderLine.setAttribute('stroke', strokeColor);

      if (leaderDot) {
        leaderDot.setAttribute('cx', x2.toFixed(1));
        leaderDot.setAttribute('cy', y2.toFixed(1));
        leaderDot.setAttribute('r', '3.2');
        leaderDot.setAttribute('fill', strokeColor);
      }
    }

    function scheduleLeaderUpdate() {
      if (!leaderRafPending) {
        leaderRafPending = true;
        requestAnimationFrame(updateLeaderLine);
      }
    }

    function selectReport(id, playSound = true) {
      currentReportId = id;
      state.activeReportId = id;
      saveState();
      if (playSound) sfx.click();

      const isSecret = id === '028';
      const isLockedState = isSecret && !unlocked028;

      // Update globe points, target line, left case pill, and scrambled coordinates
      document.querySelectorAll('.radar-node').forEach((node) => {
        const match = node.dataset.radarSelect === id;
        const pulse = node.querySelector('.radar-pulse');
        const diamond = node.querySelector('.radar-diamond');
        const text = node.querySelector('text');
        if (pulse) pulse.hidden = !match;
        if (diamond) diamond.setAttribute('fill', match ? 'currentColor' : 'var(--bg)');
        if (text) {
          text.setAttribute('fill', match ? 'var(--ink)' : 'var(--muted)');
          text.setAttribute('font-weight', match ? '700' : '400');
        }
        if (match) {
          if (targetLine) {
            targetLine.setAttribute('x2', node.dataset.x);
            targetLine.setAttribute('y2', node.dataset.y);
            targetLine.style.stroke = isSecret ? 'var(--danger)' : 'var(--accent)';
          }
          if (casePill) {
            casePill.textContent = node.dataset.title || `CASE REPORT #${id}`;
            casePill.classList.toggle('is-locked', isLockedState || isSecret);
          }
          const coords = isSecret
            ? (unlocked028 ? node.dataset.coordsUnlocked : node.dataset.coordsLocked)
            : node.dataset.coords;
          scrambleText(coordsReadout, coords);
        }
      });

      // Switch sticky right preview tab card
      document.querySelectorAll('[data-preview-card]').forEach((card) => {
        card.hidden = card.dataset.previewCard !== id;
      });

      scheduleLeaderUpdate();
    }

    document.querySelectorAll('.radar-node').forEach((el) => {
      const id = el.dataset.radarSelect;
      el.addEventListener('click', () => selectReport(id, true));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectReport(id, true);
        }
      });
    });

    // Hovering a RECENTLY MODIFIED Cipher card syncs the radar globe preview above
    document.querySelectorAll('[data-recent-card]').forEach((card) => {
      card.addEventListener('mouseenter', () => {
        const targetId = card.dataset.recentCard;
        if (targetId && currentReportId !== targetId) {
          selectReport(targetId, false);
        }
      });
    });

    window.addEventListener('scroll', scheduleLeaderUpdate, { passive: true });
    window.addEventListener('resize', scheduleLeaderUpdate);

    selectReport(currentReportId, false);
    // Re-sync after fonts/layout settle
    setTimeout(scheduleLeaderUpdate, 120);
  }

  /* ============================================================
     7. HIFI REPORT READER CONTROLLER (report-001.html & report-002.html)
  ============================================================ */
  function initStandardReportPage() {
    const form = document.getElementById('reviewForm');
    if (!form) return;

    const reportId = form.dataset.reportId;
    const reportCode = form.dataset.reportCode;
    const expected = {
      category: form.dataset.answerCategory,
      urgency: form.dataset.answerUrgency,
      nextSteps: form.dataset.answerNext,
    };

    const stage = document.getElementById('hifiReportStage');
    const backdrop = document.getElementById('hifiReviewBackdrop');
    const minimizedDock = document.getElementById('hifiMinimizedDock');
    const statusBadge = document.getElementById('reviewStatusBadge');
    const submitBtn = document.getElementById('reviewSubmitBtn');
    const feedback = document.getElementById('reviewFeedback');
    const pageTotalEl = document.getElementById('hifiPageTotal');
    const selCat = document.getElementById('selectCategory');
    const selUrg = document.getElementById('selectUrgency');
    const selNext = document.getElementById('selectNextSteps');

    // Sync initial /2 vs /3 counter
    if (pageTotalEl) {
      pageTotalEl.textContent = isIncident028Unlocked() ? '/3' : '/2';
    }

    // Pre-populate if already filed
    if (isReportCompleted(reportId)) {
      selCat.value = expected.category;
      selUrg.value = expected.urgency;
      selNext.value = expected.nextSteps;
      statusBadge.textContent = 'VERIFIED';
      submitBtn.textContent = 'UPDATE FILED REVIEW';
      feedback.classList.remove('is-hidden');
      feedback.classList.add('is-success');
      feedback.textContent = `[FILED] ${reportCode} verified and logged to MIB Archive.`;
    }

    // Floating REPORT REVIEW Panel Controls (Minimize — / Expand ↖↘ / Restore)
    function setPanelMode(mode) {
      stage.classList.toggle('is-minimized', mode === 'minimized');
      stage.classList.toggle('is-expanded', mode === 'expanded');
      if (backdrop) backdrop.hidden = mode !== 'expanded';
      document.body.style.overflow = mode === 'expanded' ? 'hidden' : '';
    }

    document.getElementById('btnReviewMinimize')?.addEventListener('click', () => {
      sfx.click();
      setPanelMode('minimized');
    });

    document.getElementById('btnReviewExpand')?.addEventListener('click', () => {
      sfx.click();
      const willExpand = !stage.classList.contains('is-expanded');
      setPanelMode(willExpand ? 'expanded' : 'open');
    });

    document.getElementById('btnMiniRestore')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      setPanelMode('open');
    });

    document.getElementById('btnMiniDash')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      setPanelMode('open');
    });

    minimizedDock?.addEventListener('click', () => {
      sfx.click();
      setPanelMode('open');
    });

    backdrop?.addEventListener('click', () => {
      sfx.click();
      setPanelMode('open');
    });

    // Collapsible Addendums (All closed by default; top & bottom bars both toggle cleanly)
    document.querySelectorAll('.hifi-addendum').forEach((item) => {
      const topBtn = item.querySelector('.hifi-addendum-bar--top');
      const bottomBtn = item.querySelector('.hifi-addendum-bar--bottom');
      const body = item.querySelector('.hifi-addendum-body');

      function setOpen(open) {
        sfx.click();
        item.classList.toggle('is-open', open);
        if (body) body.hidden = !open;
        if (bottomBtn) bottomBtn.hidden = !open;
        if (topBtn) {
          topBtn.setAttribute('aria-expanded', String(open));
          topBtn.textContent = open ? '< CLOSE ADDENDUM >' : '< OPEN ADDENDUM >';
        }
      }

      topBtn?.addEventListener('click', () => setOpen(!item.classList.contains('is-open')));
      bottomBtn?.addEventListener('click', () => setOpen(false));
    });

    // Photo ⓘ Info Tooltip & ⤢ Fullscreen Lightbox
    document.querySelectorAll('.hifi-photo-icon--info').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.click();
        const tip = btn.closest('.hifi-photo-frame')?.querySelector('.hifi-photo-tooltip');
        if (!tip) return;
        const opening = tip.hidden;
        tip.hidden = !opening;
        btn.setAttribute('aria-expanded', String(opening));
      });
    });

    const lightbox = document.getElementById('hifiLightbox');
    const lightboxImg = document.getElementById('hifiLightboxImg');
    const lightboxCap = document.getElementById('hifiLightboxCaption');
    const lightboxClose = document.getElementById('hifiLightboxClose');

    function closeLightbox() {
      if (!lightbox) return;
      lightbox.hidden = true;
      if (!stage.classList.contains('is-expanded')) {
        document.body.style.overflow = '';
      }
    }

    document.querySelectorAll('.hifi-photo-icon--expand').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!lightbox || !lightboxImg) return;
        const frame = btn.closest('.hifi-photo-frame');
        const img = frame?.querySelector('.hifi-photo-media img');
        if (!img) {
          sfx.click();
          showToast('CUSTOM IMAGE NOT UPLOADED YET: Place your image in assets/images/ to expand fullscreen.');
          return;
        }
        sfx.select();
        const caption = frame?.querySelector('.hifi-photo-caption')?.textContent || 'Field Evidence';
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        if (lightboxCap) lightboxCap.textContent = caption;
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
      });
    });

    lightboxClose?.addEventListener('click', () => {
      sfx.click();
      closeLightbox();
    });
    lightbox?.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (lightbox && !lightbox.hidden) closeLightbox();
        else if (stage.classList.contains('is-expanded')) setPanelMode('open');
      }
    });

    // Supervisor Help Toggle (< NEED HELP > -> < CLOSE HELP >)
    const helpBtn = document.getElementById('btnHelpToggle');
    const helpBox = document.getElementById('supervisorHelpBox');
    helpBtn?.addEventListener('click', () => {
      sfx.click();
      const opening = helpBox.hidden;
      helpBox.hidden = !opening;
      helpBtn.textContent = opening ? '< CLOSE HELP >' : '< NEED HELP >';
    });

    // Dramatic /2 -> /3 Glitch Effect when the last of the two reports is submitted
    function triggerCounterGlitchToThree() {
      if (!pageTotalEl) return;
      if (state.settings.motion === 'reduced') {
        pageTotalEl.textContent = '/3';
        return;
      }
      sfx.glitch();
      pageTotalEl.classList.add('is-glitching');
      const frames = ['/2', '/?', '/#', '/0', '/3', '/2', '/3'];
      frames.forEach((glyph, idx) => {
        setTimeout(() => {
          pageTotalEl.textContent = glyph;
          if (idx === frames.length - 1) {
            pageTotalEl.classList.remove('is-glitching');
          }
        }, 90 * (idx + 1));
      });
    }

    // Strict Filing Validation
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const mismatches = [];
      if (selCat.value !== expected.category) mismatches.push('CATEGORY');
      if (selUrg.value !== expected.urgency) mismatches.push('URGENCY');
      if (selNext.value !== expected.nextSteps) mismatches.push('NEXT STEPS');

      feedback.classList.remove('is-hidden');

      if (mismatches.length > 0) {
        sfx.error();
        feedback.classList.remove('is-success');
        feedback.textContent = `[FILING REJECTED — MISMATCH: ${mismatches.join(', ')}] Cross-check the supporting addendums or open < NEED HELP >.`;
        return;
      }

      const wasUnlockedBefore = isIncident028Unlocked();
      markReportCompleted(reportId);
      const unlockedNow = isIncident028Unlocked();

      statusBadge.textContent = 'VERIFIED';
      submitBtn.textContent = 'UPDATE FILED REVIEW';
      feedback.classList.add('is-success');

      if (!wasUnlockedBefore && unlockedNow) {
        sfx.unlock();
        triggerCounterGlitchToThree();
        feedback.innerHTML =
          `[VERIFIED] All Level 01 filings complete.<br /><strong>SYSTEM FAULT:</strong> Sealed file <a href="report-028.html" style="color:#50DBF4; text-decoration:underline; white-space:nowrap;">INCIDENT 028</a> is now exposed.`;
        showToast('SYSTEM UPDATE FAULT: INCIDENT 028 accidentally exposed in REPORTS.');
      } else {
        sfx.select();
        const remaining = ['001', '002'].find((id) => !isReportCompleted(id));
        feedback.innerHTML = remaining
          ? `[VERIFIED] ${reportCode} archived. Proceed to <a href="report-${remaining}.html" style="color:#50DBF4; text-decoration:underline; white-space:nowrap;">Case #${remaining}</a>.`
          : `[VERIFIED] ${reportCode} archived.`;
      }
    });
  }

  /* ============================================================
     8. INCIDENT 028 CONTROLLER (report-028.html — LAST REPORT 1 -> 6)
  ============================================================ */
  function initIncident028Page() {
    const mainEl = document.getElementById('appMain');
    const defaultFooter = document.getElementById('defaultAppFooter');
    const lockedView = document.getElementById('incidentLockedView');
    const unlockedView = document.getElementById('incidentUnlockedView');
    const unlocked = isIncident028Unlocked();

    lockedView.hidden = unlocked;
    unlockedView.hidden = !unlocked;
    if (!unlocked) return;

    mainEl.classList.add('app-main--bleed');
    if (defaultFooter) defaultFooter.hidden = true;

    const currentCycleStr = String(state.resetCount).padStart(2, '0');
    const nextCycleStr = String(state.resetCount + 1).padStart(3, '0');
    document.querySelectorAll('[data-reset-count]').forEach((el) => {
      el.textContent = currentCycleStr;
    });
    document.querySelectorAll('[data-next-reset]').forEach((el) => {
      el.textContent = nextCycleStr;
    });

    const stages = {
      1: document.getElementById('lrStage1'),
      2: document.getElementById('lrStage2'),
      3: document.getElementById('lrStage3'),
      4: document.getElementById('lrStage4'),
      5: document.getElementById('lrStage5'),
      6: document.getElementById('lrStage6'),
    };

    const glitchOverlay = document.getElementById('lrGlitchOverlay');
    const slamWarningPill = document.getElementById('lrSlamWarningPill');
    const redSlideCurtain = document.getElementById('lrRedSlideCurtain');
    const redSlideTracks = [...document.querySelectorAll('.lr-red-slide-track')];
    const flashOverlay = document.getElementById('neuralyzerFlash');
    const scannerVideo = document.getElementById('scannerVideo');
    const scannerCanvas = document.getElementById('scannerFallbackCanvas');
    const scannerStatus = document.getElementById('scannerFeedStatus');
    const scannerPct = document.getElementById('scannerProgressPct');
    const climaxBlock = document.getElementById('catastropheClimaxBlock');

    let currentStage = 1;
    let mediaStream = null;
    let fallbackRaf = null;
    let redSlamActive = false;
    let slamStartScrollY = 0;
    let glitchCutStarted = false;
    let timers = [];

    const schedule = (fn, ms) => {
      const id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    };

    function stopCamera() {
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        mediaStream = null;
      }
      if (fallbackRaf) {
        cancelAnimationFrame(fallbackRaf);
        fallbackRaf = null;
      }
    }

    // Animated grainy CRT static + silhouette fallback when webcam is unavailable/denied
    function startFallbackStatic() {
      if (!scannerCanvas || !scannerCanvas.getContext) return;
      if (scannerVideo) scannerVideo.hidden = true;
      scannerCanvas.hidden = false;
      const ctx = scannerCanvas.getContext('2d');
      const w = scannerCanvas.width;
      const h = scannerCanvas.height;

      function drawFrame() {
        ctx.fillStyle = '#1B2026';
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 480; i += 1) {
          const x = Math.random() * w;
          const y = Math.random() * h;
          const bw = 2 + Math.random() * 14;
          const shade = 140 + Math.floor(Math.random() * 90);
          ctx.fillStyle = `rgba(${shade}, ${shade + 8}, ${shade + 10}, ${0.06 + Math.random() * 0.14})`;
          ctx.fillRect(x, y, bw, 2);
        }

        const cx = w / 2;
        const cy = h * 0.52;
        const grad = ctx.createRadialGradient(cx, cy - 26, 18, cx, cy, 170);
        grad.addColorStop(0, 'rgba(12, 13, 18, 0.72)');
        grad.addColorStop(1, 'rgba(12, 13, 18, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy - 46, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx, cy + 78, 118, 72, 0, Math.PI, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(80, 219, 244, 0.65)';
        ctx.lineWidth = 1.6;
        const bx = cx - 84;
        const by = cy - 112;
        const bw2 = 168;
        const bh2 = 168;
        const len = 18;
        ctx.beginPath();
        ctx.moveTo(bx, by + len); ctx.lineTo(bx, by); ctx.lineTo(bx + len, by);
        ctx.moveTo(bx + bw2 - len, by); ctx.lineTo(bx + bw2, by); ctx.lineTo(bx + bw2, by + len);
        ctx.moveTo(bx, by + bh2 - len); ctx.lineTo(bx, by + bh2); ctx.lineTo(bx + len, by + bh2);
        ctx.moveTo(bx + bw2 - len, by + bh2); ctx.lineTo(bx + bw2, by + bh2); ctx.lineTo(bx + bw2, by + bh2 - len);
        ctx.stroke();

        if (state.settings.motion === 'full' && currentStage === 1) {
          fallbackRaf = requestAnimationFrame(drawFrame);
        }
      }
      drawFrame();
    }

    function startScannerCamera() {
      stopCamera();
      if (scannerStatus) scannerStatus.textContent = 'OPTICAL SENSOR // REQUESTING FEED';
      startFallbackStatic();

      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && scannerVideo) {
        navigator.mediaDevices
          .getUserMedia({ video: { facingMode: 'user' }, audio: false })
          .then((stream) => {
            if (currentStage !== 1) {
              stream.getTracks().forEach((t) => t.stop());
              return;
            }
            mediaStream = stream;
            scannerVideo.srcObject = stream;
            scannerVideo.hidden = false;
            scannerCanvas.hidden = true;
            if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
            if (scannerStatus) scannerStatus.textContent = 'OPTICAL SENSOR // LIVE CRT LOCK';
          })
          .catch(() => {
            if (scannerStatus) scannerStatus.textContent = 'OPTICAL SENSOR // FALLBACK SIGNAL';
          });
      } else if (scannerStatus) {
        scannerStatus.textContent = 'OPTICAL SENSOR // FALLBACK SIGNAL';
      }
    }

    function updateRedSlideTracks(progress) {
      redSlideTracks.forEach((track, idx) => {
        const dir = Number(track.dataset.slideDir || -1);
        const base = Number(track.dataset.slideBase || -10);
        const shift = base + dir * progress * (20 + idx * 2.5);
        track.style.transform = `translate3d(${shift.toFixed(2)}%, 0, 0) rotate(-2.2deg)`;
      });
    }

    function hideRedSlamOverlay() {
      redSlamActive = false;
      glitchCutStarted = false;
      if (slamWarningPill) slamWarningPill.hidden = true;
      if (redSlideCurtain) {
        redSlideCurtain.classList.remove('is-active', 'is-glitch-cut');
        redSlideCurtain.style.background = '';
      }
    }

    function showStage(num) {
      currentStage = num;
      if (num !== 1) stopCamera();
      if (num !== 3) hideRedSlamOverlay();

      document.body.classList.toggle('is-takeover', num >= 4);
      document.body.style.overflow = num >= 4 ? 'hidden' : '';

      Object.entries(stages).forEach(([k, el]) => {
        if (el) el.hidden = Number(k) !== num;
      });

      if (num === 3) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    }

    // Boot Automated Sequence: LAST REPORT 1 (Scan) -> LAST REPORT 2 (Denied) -> Glitch -> LAST REPORT 3 (Dossier)
    showStage(1);
    startScannerCamera();

    const scanDuration = state.settings.motion === 'reduced' ? 1400 : 3200;
    const scanStep = scanDuration / 20;
    for (let i = 1; i <= 20; i += 1) {
      schedule(() => {
        if (scannerPct) scannerPct.textContent = `SCANNING ${String(i * 5).padStart(2, '0')}%`;
      }, scanStep * i);
    }

    schedule(() => {
      sfx.error();
      showStage(2);

      schedule(() => {
        sfx.glitch();
        stages[2]?.classList.add('is-glitching');
        if (glitchOverlay) {
          glitchOverlay.classList.remove('is-active');
          void glitchOverlay.offsetWidth;
          glitchOverlay.classList.add('is-active');
        }
      }, state.settings.motion === 'reduced' ? 450 : 950);

      schedule(() => {
        stages[2]?.classList.remove('is-glitching');
        showStage(3);
      }, state.settings.motion === 'reduced' ? 750 : 1480);
    }, scanDuration + 240);

    // Stage 3: Permanent Scroll-Past Scramble -> Blackout Redaction
    const ERASE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/:█▓▒';

    function scrambleAndBlackout(block) {
      if (block.dataset.erased === '1') return;
      block.dataset.erased = '1';

      if (state.settings.motion === 'reduced') {
        block.classList.add('is-blacked-out');
        return;
      }

      block.classList.add('is-scrambling');
      const textNodes = [...block.querySelectorAll('h1, h2, h3, p, .lr-sub-kicker')].slice(0, 5);
      textNodes.forEach((el) => {
        if (!el.dataset.origText) el.dataset.origText = el.textContent;
      });

      let step = 0;
      const iv = setInterval(() => {
        step += 1;
        textNodes.forEach((el) => {
          const src = el.dataset.origText || '';
          let out = '';
          for (let i = 0; i < Math.min(src.length, 110); i += 1) {
            out += src[i] === ' ' ? ' ' : ERASE_GLYPHS[Math.floor(Math.random() * ERASE_GLYPHS.length)];
          }
          el.textContent = out + (src.length > 110 ? ' ████████' : '');
        });
        if (step >= 7) {
          clearInterval(iv);
          block.classList.remove('is-scrambling');
          block.classList.add('is-blacked-out');
        }
      }, 48);
    }

    function activateRedSlidingSlam() {
      if (redSlamActive) return;
      redSlamActive = true;
      slamStartScrollY = window.scrollY;
      sfx.glitch();

      if (slamWarningPill) slamWarningPill.hidden = false;
      climaxBlock?.classList.add('is-intercepted');
      document.querySelectorAll('.lr-redact-inline').forEach((el, idx) => {
        schedule(() => el.classList.add('is-redacted'), idx * 35);
      });

      updateRedSlideTracks(0);
      if (redSlideCurtain) {
        redSlideCurtain.classList.remove('is-active', 'is-glitch-cut');
        void redSlideCurtain.offsetWidth;
        redSlideCurtain.classList.add('is-active');
      }
    }

    function executeGlitchCutToStage4() {
      if (glitchCutStarted) return;
      glitchCutStarted = true;
      document.body.style.overflow = 'hidden';

      if (state.settings.motion === 'reduced') {
        hideRedSlamOverlay();
        showStage(4);
        return;
      }

      sfx.glitch();
      redSlideCurtain?.classList.add('is-glitch-cut');
      if (glitchOverlay) {
        glitchOverlay.classList.remove('is-active');
        void glitchOverlay.offsetWidth;
        glitchOverlay.classList.add('is-active');
      }

      schedule(() => {
        hideRedSlamOverlay();
        showStage(4);
      }, 360);
    }

    let scrollTicking = false;
    function onScrollStage3() {
      scrollTicking = false;
      if (currentStage !== 3 || glitchCutStarted) return;

      // 1. Scramble & permanently black out previous sections scrolled past
      const eraseCutoff = window.innerHeight * 0.18;
      document.querySelectorAll('#lrStage3 [data-erase-block]').forEach((block) => {
        if (block.dataset.erased === '1') return;
        const rect = block.getBoundingClientRect();
        if (rect.bottom < eraseCutoff && window.scrollY > 120) {
          scrambleAndBlackout(block);
        }
      });

      // 2. As soon as bottom catastrophe paragraphs enter center viewing, slam sliding red words (NO big REDACTED!)
      if (!redSlamActive && climaxBlock) {
        const climaxRect = climaxBlock.getBoundingClientRect();
        if (climaxRect.top <= window.innerHeight * 0.52) {
          activateRedSlidingSlam();
        }
        return;
      }

      // 3. Drive sliding red words for a few scrolls -> then glitch cut to LAST REPORT 4
      if (redSlamActive) {
        const requiredScrollPx = 360;
        const scrollDelta = Math.max(0, window.scrollY - slamStartScrollY);
        const progress = Math.min(1, scrollDelta / requiredScrollPx);

        updateRedSlideTracks(progress);
        if (redSlideCurtain) {
          redSlideCurtain.style.background = `rgba(12, 13, 18, ${(0.8 + progress * 0.17).toFixed(2)})`;
        }

        const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
        if (progress >= 1 || nearBottom) {
          executeGlitchCutToStage4();
        }
      }
    }

    window.addEventListener('scroll', () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(onScrollStage3);
      }
    }, { passive: true });

    // Collapsible Addendums (Start OPEN like Figma, toggleable)
    document.querySelectorAll('#lrStage3 .hifi-addendum').forEach((item) => {
      const topBtn = item.querySelector('.hifi-addendum-bar--top');
      const bottomBtn = item.querySelector('.hifi-addendum-bar--bottom');
      const body = item.querySelector('.hifi-addendum-body');
      const setOpen = (open) => {
        sfx.click();
        item.classList.toggle('is-open', open);
        if (body) body.hidden = !open;
        if (bottomBtn) bottomBtn.hidden = !open;
        if (topBtn) {
          topBtn.setAttribute('aria-expanded', String(open));
          topBtn.textContent = open ? '< CLOSE ADDENDUM >' : '< OPEN ADDENDUM >';
        }
      };
      topBtn?.addEventListener('click', () => setOpen(!item.classList.contains('is-open')));
      bottomBtn?.addEventListener('click', () => setOpen(false));
    });

    // Photo ⓘ Info Tooltips & ⤢ Fullscreen Lightbox for Addendums 1 & 3
    document.querySelectorAll('#lrStage3 .hifi-photo-icon--info').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.click();
        const tip = btn.closest('.hifi-photo-frame')?.querySelector('.hifi-photo-tooltip');
        if (!tip) return;
        const opening = tip.hidden;
        tip.hidden = !opening;
        btn.setAttribute('aria-expanded', String(opening));
      });
    });

    const lightbox = document.getElementById('hifiLightbox');
    const lightboxImg = document.getElementById('hifiLightboxImg');
    const lightboxCap = document.getElementById('hifiLightboxCaption');
    const lightboxClose = document.getElementById('hifiLightboxClose');

    function closeLightbox() {
      if (!lightbox) return;
      lightbox.hidden = true;
      if (currentStage < 4) document.body.style.overflow = '';
    }

    document.querySelectorAll('#lrStage3 .hifi-photo-icon--expand').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!lightbox || !lightboxImg) return;
        const frame = btn.closest('.hifi-photo-frame');
        const img = frame?.querySelector('.asset-slot.has-image .asset-slot-img');
        if (!img) {
          sfx.click();
          showToast('CUSTOM IMAGE NOT UPLOADED YET: Drop your file into assets/images/ to expand fullscreen.');
          return;
        }
        sfx.select();
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        if (lightboxCap) {
          lightboxCap.textContent = frame?.querySelector('.hifi-photo-caption')?.textContent || 'Incident 028 Evidence';
        }
        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
      });
    });

    lightboxClose?.addEventListener('click', () => { sfx.click(); closeLightbox(); });
    lightbox?.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lightbox && !lightbox.hidden) closeLightbox();
    });

    // Live Room Feed Timecode Ticker (Addendum 4)
    const timecodeEl = document.getElementById('liveRoomTimecode');
    let tcFrames = 20;
    const tcInterval = setInterval(() => {
      if (!timecodeEl || !document.body.contains(timecodeEl)) {
        clearInterval(tcInterval);
        return;
      }
      const now = new Date();
      tcFrames = (tcFrames + 1) % 30;
      const pad = (n) => String(n).padStart(2, '0');
      timecodeEl.textContent = `R+${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())};${pad(tcFrames)}`;
    }, 120);

    // Stage 4 -> Stage 5 -> White Flash -> Stage 6 -> Reset & Return to HOME
    document.getElementById('btnProtocol028')?.addEventListener('click', () => {
      sfx.select();
      showStage(5);
    });

    document.getElementById('btnNeuralyzerReady')?.addEventListener('click', () => {
      sfx.neuralyzer();
      flashOverlay?.classList.add('is-flashing');
      const holdMs = state.settings.motion === 'reduced' ? 650 : 480;
      schedule(() => {
        showStage(6);
        flashOverlay?.classList.remove('is-flashing');
      }, holdMs);
    });

    document.getElementById('btnUnderstand')?.addEventListener('click', () => {
      sfx.click();
      stopCamera();
      timers.forEach(clearTimeout);
      performProtocol028Reset();
      window.location.href = 'index.html';
    });

    window.addEventListener('beforeunload', stopCamera);
  }

  /* ============================================================
     9. PROFILE PAGE CONTROLLER (profile.html)
  ============================================================ */
  function initProfilePage() {
    const completedCount = ['001', '002'].filter(isReportCompleted).length;
    document.getElementById('profileFilingsCount').textContent = `${completedCount} / 2 Completed`;

    const clueEl = document.getElementById('profileLoopClue');
    const countEl = document.getElementById('profileResetCount');
    if (clueEl && countEl) {
      clueEl.hidden = state.resetCount <= 7;
      countEl.textContent = String(state.resetCount).padStart(2, '0');
    }

    const btnTheme = document.getElementById('toggleTheme');
    const btnMotion = document.getElementById('toggleMotion');
    const btnCrt = document.getElementById('toggleCrt');
    const btnSfx = document.getElementById('toggleSfx');

    function syncButtons() {
      btnTheme.textContent = state.settings.theme === 'dark' ? 'DARK TERMINAL' : 'LIGHT DOSSIER';
      btnTheme.classList.toggle('btn-primary', state.settings.theme === 'light');

      btnMotion.textContent = state.settings.motion === 'reduced' ? 'REDUCED' : 'FULL MOTION';
      btnMotion.classList.toggle('btn-primary', state.settings.motion === 'reduced');

      btnCrt.textContent = state.settings.crt === 'on' ? 'ENABLED' : 'OFF';
      btnCrt.classList.toggle('btn-primary', state.settings.crt === 'on');

      btnSfx.textContent = state.settings.sfx === 'on' ? 'ENABLED' : 'MUTED';
      btnSfx.classList.toggle('btn-primary', state.settings.sfx === 'on');
    }

    syncButtons();

    btnTheme.addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyEnvironmentSettings();
      syncButtons();
      sfx.click();
      showToast(
        state.settings.theme === 'light'
          ? 'DISPLAY UPDATED: Clinical Pale-Ice Light Dossier active.'
          : 'DISPLAY UPDATED: Dark Terminal palette active.'
      );
    });

    btnMotion.addEventListener('click', () => {
      state.settings.motion = state.settings.motion === 'full' ? 'reduced' : 'full';
      saveState();
      applyEnvironmentSettings();
      syncButtons();
      sfx.click();
    });

    btnCrt.addEventListener('click', () => {
      state.settings.crt = state.settings.crt === 'on' ? 'off' : 'on';
      saveState();
      applyEnvironmentSettings();
      syncButtons();
      sfx.click();
    });

    btnSfx.addEventListener('click', () => {
      state.settings.sfx = state.settings.sfx === 'on' ? 'off' : 'on';
      saveState();
      syncButtons();
      if (state.settings.sfx === 'on') sfx.select();
    });

    document.getElementById('btnSignOut').addEventListener('click', () => {
      sfx.click();
      state.authenticated = false;
      saveState();
      window.location.href = 'index.html';
    });
  }

  /* ============================================================
     10. ABOUT PAGE CONTROLLER (about.html)
  ============================================================ */
  function initAboutPage() {
    const buttons = document.querySelectorAll('[data-division-btn]');
    const panels = document.querySelectorAll('[data-division-panel]');

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.click();
        const target = btn.dataset.divisionBtn;
        buttons.forEach((b) => b.classList.toggle('is-active', b.dataset.divisionBtn === target));
        panels.forEach((p) => { p.hidden = p.dataset.divisionPanel !== target; });
      });
    });
  }

  /* ============================================================
     11. SHARED NAVBAR & PAGE BOOTSTRAP
  ============================================================ */
  applyEnvironmentSettings();

  const mobileToggle = document.getElementById('mobileNavToggle');
  const mobileDrawer = document.getElementById('mobileNavDrawer');
  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      sfx.click();
      const opening = mobileDrawer.hidden;
      mobileDrawer.hidden = !opening;
      mobileToggle.setAttribute('aria-expanded', String(opening));
    });
  }

  const page = document.body.dataset.page || 'home';
  if (page === 'home') initHomePage();
  else if (page === 'reports') initReportsPage();
  else if (page === 'report') initStandardReportPage();
  else if (page === 'report-028') initIncident028Page();
  else if (page === 'profile') initProfilePage();
  else if (page === 'about') initAboutPage();
})();
