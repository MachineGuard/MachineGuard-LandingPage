(function () {
  'use strict';

  var DICT = window.MG_I18N;
  var CFG = window.MG_CONFIG;
  var lang = 'en';

  function t(key) {
    return (DICT[lang] && DICT[lang][key]) || DICT.en[key] || key;
  }

  /* ---------- i18n ---------- */
  function applyLang(next, persist) {
    lang = DICT[next] ? next : 'en';
    document.documentElement.lang = lang === 'es' ? 'es-419' : 'en';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) { el.setAttribute('title', t(el.dataset.i18nTitle)); });
    document.querySelectorAll('[data-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); });
    document.title = lang === 'es'
      ? 'MachineGuard – Monitoreo de temperatura y humedad de bajo costo para almacenes'
      : 'MachineGuard – Low-cost temperature & humidity monitoring for warehouses';
    if (persist) { try { localStorage.setItem('mg-lang', lang); } catch (e) { /* storage unavailable */ } }
    renderCalcResult();
    setPilotStatus(pilotStatusKey);
  }

  function initialLang() {
    var q = new URLSearchParams(location.search).get('lang');
    if (q && DICT[q]) return q;
    try { var s = localStorage.getItem('mg-lang'); if (s && DICT[s]) return s; } catch (e) { /* ignore */ }
    return /^es/i.test(navigator.language || '') ? 'es' : 'en';
  }

  /* ---------- Video facades ---------- */
  document.querySelectorAll('.video-frame[data-video]').forEach(function (frame) {
    var key = frame.dataset.video;
    var button = frame.querySelector('.video-play');
    var videoUrl = CFG.videoUrls && CFG.videoUrls[key];
    var embedUrl = CFG.videoEmbedUrls && CFG.videoEmbedUrls[key];
    var titleKey = key === 'product' ? 'product.title' : 'team.videoTitle';
    var playKey = key === 'product' ? 'video.productPlay' : 'team.videoPlay';
    if (!button || !videoUrl || !embedUrl) return;
    button.disabled = false;
    button.dataset.i18nAria = playKey;
    button.addEventListener('click', function () {
      var player = document.createElement('iframe');
      player.src = embedUrl;
      player.title = t(titleKey);
      player.dataset.i18nTitle = titleKey;
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      frame.replaceChildren(player);
      frame.classList.add('is-playing');

      var fallback = document.createElement('a');
      fallback.href = videoUrl;
      fallback.target = '_blank';
      fallback.rel = 'noopener noreferrer';
      fallback.className = 'team-video-fallback';
      fallback.dataset.i18n = 'video.fallback';
      fallback.textContent = t('video.fallback');
      frame.appendChild(fallback);
      player.focus();
    }, { once: true });
  });

  document.querySelectorAll('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () { applyLang(b.dataset.lang, true); });
  });

  /* ---------- Mobile menu ---------- */
  var menuBtn = document.querySelector('.menu-toggle');
  var nav = document.getElementById('main-nav');
  menuBtn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
  });

  /* ---------- Tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab) {
    tabs.forEach(function (x) {
      var on = x === tab;
      x.setAttribute('aria-selected', String(on));
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
      if (n) { e.preventDefault(); selectTab(n); n.focus(); }
    });
  });

  /* ---------- Avoided-loss calculator (US14) ---------- */
  var CALC = window.MG_CALC;
  var calcForm = document.getElementById('calc-form');
  var calcValue = document.getElementById('calc-value');
  var calcRate = document.getElementById('calc-rate');
  var calcReduction = document.getElementById('calc-reduction');
  var calcReductionOut = document.getElementById('calc-reduction-out');
  var calcOut = document.getElementById('calc-output');
  var calcDetail = document.getElementById('calc-detail');
  var calcAnnual = document.getElementById('calc-annual');
  var calcCta = document.getElementById('calc-cta');
  var lastEstimate = null;
  var ERR_KEYS = { required: 'calc.err.required', positive: 'calc.err.positive', range: 'calc.err.rate' };

  calcReduction.value = Math.round(CFG.avoidedLossReduction * 100);
  calcReductionOut.textContent = calcReduction.value + '%';

  function money(n) {
    return 'S/ ' + n.toLocaleString(lang === 'es' ? 'es-PE' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function setFieldError(input, key) {
    var field = input.closest('.field');
    var err = field.querySelector('.error');
    field.classList.toggle('invalid', !!key);
    input.setAttribute('aria-invalid', key ? 'true' : 'false');
    err.textContent = key ? t(key) : '';
    err.dataset.key = key || '';
  }

  function validateCalc() {
    var errors = CALC.validate(calcValue.value, calcRate.value);
    setFieldError(calcValue, errors.value ? ERR_KEYS[errors.value] : '');
    setFieldError(calcRate, errors.rate ? ERR_KEYS[errors.rate] : '');
    return !errors.value && !errors.rate;
  }

  function computeEstimate() {
    lastEstimate = CALC.estimate(calcValue.value, calcRate.value, calcReduction.value);
  }

  function renderCalcResult() {
    document.querySelectorAll('.error[data-key]').forEach(function (e) { if (e.dataset.key) e.textContent = t(e.dataset.key); });
    calcReductionOut.textContent = calcReduction.value + '%';
    var has = !!lastEstimate;
    calcAnnual.hidden = !has;
    calcCta.hidden = !has;
    if (!has) { calcOut.textContent = 'S/ —'; calcDetail.textContent = t('calc.resultHelp'); return; }
    calcOut.textContent = money(lastEstimate.avoided);
    calcDetail.textContent = t('calc.resultDetail').replace('{loss}', money(lastEstimate.loss)).replace('{pct}', String(lastEstimate.reductionPct));
    calcAnnual.textContent = t('calc.annual').replace('{annual}', money(lastEstimate.annual));
  }

  calcForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validateCalc()) { lastEstimate = null; renderCalcResult(); return; }
    computeEstimate();
    renderCalcResult();
  });
  calcReduction.addEventListener('input', function () {
    if (lastEstimate && validateCalc()) computeEstimate();
    renderCalcResult();
  });
  [calcValue, calcRate].forEach(function (i) {
    i.addEventListener('input', function () {
      if (i.closest('.field').classList.contains('invalid')) validateCalc();
      if (lastEstimate) { if (validateCalc()) computeEstimate(); else lastEstimate = null; renderCalcResult(); }
    });
  });

  /* ---------- Pilot request (US15) ---------- */
  var dialog = document.getElementById('pilot-dialog');
  var form = document.getElementById('pilot-form');
  var success = document.getElementById('pilot-success');
  var status = document.getElementById('pilot-status');
  var lastOpener = null;
  var PILOT = window.MG_PILOT;
  var PILOT_ERR_KEYS = { invalid: 'pilot.err.invalid', throttled: 'pilot.err.throttled', timeout: 'pilot.err.timeout', error: 'pilot.err.network' };
  var pilotSubmit = form.querySelector('[type="submit"]');
  var pilotStatusKey = '';

  function setPilotStatus(key) {
    pilotStatusKey = key || '';
    status.textContent = pilotStatusKey ? t(pilotStatusKey) : '';
    status.classList.toggle('is-progress', pilotStatusKey === 'pilot.connecting');
  }

  function openPilot(opener) {
    lastOpener = opener;
    form.hidden = false; success.hidden = true;
    var loss = form.elements.estimatedMonthlyLoss;
    if (!pilotSubmit.disabled && lastEstimate && (opener.id === 'calc-cta' || !loss.value)) {
      loss.value = lastEstimate.loss.toFixed(2);
    }
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    form.elements.companyName.focus();
  }
  function closePilot() {
    if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
    if (lastOpener) lastOpener.focus();
  }
  document.querySelectorAll('.js-open-pilot').forEach(function (b) { b.addEventListener('click', function () { openPilot(b); }); });
  document.querySelectorAll('.js-close-pilot').forEach(function (b) { b.addEventListener('click', closePilot); });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) closePilot(); });

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^\+?[0-9\s().-]{7,20}$/;

  function fieldError(el, key) {
    var field = el.closest('.field');
    field.classList.toggle('invalid', !!key);
    el.setAttribute('aria-invalid', key ? 'true' : 'false');
    var err = field.querySelector('.error');
    if (err) { err.textContent = key ? t(key) : ''; err.dataset.key = key || ''; }
  }

  function validatePilot() {
    var f = form.elements, ok = true, firstBad = null;
    function bad(el, key) { fieldError(el, key); ok = false; if (!firstBad) firstBad = el; }
    ['companyName', 'contactName'].forEach(function (n) { f[n].value.trim() ? fieldError(f[n], '') : bad(f[n], 'pilot.err.required'); });
    if (!f.contactEmail.value.trim()) bad(f.contactEmail, 'pilot.err.required');
    else if (!EMAIL_RE.test(f.contactEmail.value.trim())) bad(f.contactEmail, 'pilot.err.email'); else fieldError(f.contactEmail, '');
    if (!f.contactPhone.value.trim()) bad(f.contactPhone, 'pilot.err.required');
    else if (!PHONE_RE.test(f.contactPhone.value.trim())) bad(f.contactPhone, 'pilot.err.phone'); else fieldError(f.contactPhone, '');
    f.industry.value ? fieldError(f.industry, '') : bad(f.industry, 'pilot.err.required');
    var loss = f.estimatedMonthlyLoss;
    if (loss.validity.badInput || loss.validity.rangeUnderflow || loss.validity.rangeOverflow) {
      bad(loss, 'pilot.err.loss');
    } else fieldError(loss, '');
    f.acceptTerms.checked ? fieldError(f.acceptTerms, '') : bad(f.acceptTerms, 'pilot.err.terms');
    if (firstBad) firstBad.focus();
    return ok;
  }

  function buildPayload() {
    var f = form.elements;
    var loss = f.estimatedMonthlyLoss.value;
    return {
      companyName: f.companyName.value.trim(),
      contactName: f.contactName.value.trim(),
      contactEmail: f.contactEmail.value.trim().toLowerCase(),
      contactPhone: f.contactPhone.value.trim(),
      industry: f.industry.value,
      estimatedMonthlyLoss: loss === '' ? null : Number(loss)
    };
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (pilotSubmit.disabled) return;
    setPilotStatus('');
    if (!validatePilot()) return;
    pilotSubmit.disabled = true;
    pilotSubmit.textContent = t('pilot.sending');
    var connectingTimer = setTimeout(function () { setPilotStatus('pilot.connecting'); }, 3000);
    PILOT.send(CFG, buildPayload(), lang).then(function (result) {
      if (result.ok) {
        setPilotStatus('');
        form.hidden = true; success.hidden = false; form.reset();
        success.querySelector('button').focus();
        return;
      }
      setPilotStatus(PILOT_ERR_KEYS[result.reason] || 'pilot.err.network');
    }).finally(function () {
      clearTimeout(connectingTimer);
      pilotSubmit.disabled = false;
      pilotSubmit.textContent = t('pilot.submit');
    });
  });

  /* ---------- Init ---------- */
  applyLang(initialLang(), false);
})();
