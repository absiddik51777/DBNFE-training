// ==UserScript==
// @name         BNFE Trainee Form Filler
// @namespace    https://bnfe.mysoftheaven.com/
// @version      1.1.0
// @description  Fills https://bnfe.mysoftheaven.com/students/create (and SPA student routes) from JSON copied from the BNFE Trainee Prep tool. Never auto-submits or logs in.
// @match        https://bnfe.mysoftheaven.com/*
// @match        http://bnfe.mysoftheaven.com/*
// @match        https://*.bnfe.mysoftheaven.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const PANEL_ID = 'bnfe-userscript-helper-panel';
  const STORAGE_KEY = 'bnfe_userscript_loaded_records_v1';

  let records = [];
  let currentIndex = 0;

  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed.records)) {
        records = parsed.records;
        currentIndex = Number(parsed.currentIndex) || 0;
        if (currentIndex >= records.length) currentIndex = 0;
      }
    }
  } catch {
    // ignore storage errors
  }

  function persistState() {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ records, currentIndex })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  function normalizeText(val) {
    return String(val || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function setNativeValue(el, value) {
    if (!el) return;
    const proto =
      el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function findFieldElement(keys) {
    for (const key of keys) {
      const byName = document.querySelector(
        `[name="${key}"], [name$="[${key}]"], #${CSS.escape(key)}`
      );
      if (byName) return byName;
    }
    const inputs = Array.from(
      document.querySelectorAll('input, select, textarea')
    );
    for (const input of inputs) {
      if (input.closest('#' + PANEL_ID)) continue;
      const attrText = [
        input.name,
        input.id,
        input.getAttribute('placeholder'),
        input.getAttribute('aria-label'),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (keys.some((k) => attrText.includes(k.toLowerCase()))) {
        return input;
      }
    }
    return null;
  }

  function selectDropdownByText(selectEl, optionText) {
    if (!selectEl || !optionText) return false;
    const target = normalizeText(optionText);
    const options = Array.from(selectEl.options || []);
    let matched = options.find((opt) => normalizeText(opt.text) === target);
    if (!matched) {
      matched = options.find((opt) => normalizeText(opt.value) === target);
    }
    if (!matched) {
      matched = options.find((opt) => normalizeText(opt.text).includes(target));
    }
    if (!matched) return false;

    selectEl.value = matched.value;
    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.jQuery) {
      try {
        window.jQuery(selectEl).val(matched.value).trigger('change');
      } catch {
        // ignore jQuery error
      }
    }
    return true;
  }

  function dataUrlToFile(dataUrl, fileName) {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      return null;
    }
    try {
      const parts = dataUrl.split(',');
      if (parts.length < 2 || !parts[1]) return null;
      const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
      const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const binary = atob(parts[1]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new File([bytes], fileName, { type: mime });
    } catch {
      return null;
    }
  }

  function setFileInput(inputEl, dataUrl, fileName) {
    if (!inputEl || !dataUrl) return false;
    const file = dataUrlToFile(dataUrl, fileName);
    if (!file) return false;
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      inputEl.files = dt.files;
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    } catch {
      return false;
    }
  }

  function fillRecord(rec) {
    if (!rec || typeof rec !== 'object') return 0;
    let filledCount = 0;

    const dropdownMap = [
      { keys: ['program', 'program_id'], val: rec.program },
      { keys: ['instituteType', 'institute_type'], val: rec.instituteType },
      { keys: ['institution', 'institute', 'institute_id'], val: rec.institution },
      { keys: ['trade', 'trade_id'], val: rec.trade },
      { keys: ['gender'], val: rec.gender },
      { keys: ['upazila', 'upazila_id'], val: rec.upazila },
      { keys: ['studentType', 'student_type'], val: rec.studentType },
    ];

    dropdownMap.forEach(({ keys, val }) => {
      if (!val) return;
      const el = findFieldElement(keys);
      if (el && el.tagName === 'SELECT') {
        if (selectDropdownByText(el, val)) filledCount += 1;
      } else if (el) {
        setNativeValue(el, val);
        filledCount += 1;
      }
    });

    const textMap = [
      { keys: ['nameBn', 'name_bn'], val: rec.nameBn },
      { keys: ['nameEn', 'name_en', 'name'], val: rec.nameEn },
      { keys: ['fatherNameEn', 'father_name_en', 'father_name'], val: rec.fatherNameEn },
      { keys: ['fatherNameBn', 'father_name_bn'], val: rec.fatherNameBn },
      { keys: ['motherNameEn', 'mother_name_en', 'mother_name'], val: rec.motherNameEn },
      { keys: ['motherNameBn', 'mother_name_bn'], val: rec.motherNameBn },
      { keys: ['address', 'present_address'], val: rec.address },
      { keys: ['email'], val: rec.email },
      { keys: ['dateOfBirth', 'dob', 'date_of_birth'], val: rec.dateOfBirth },
      { keys: ['brn', 'birth_reg_no', 'birth_registration_no'], val: rec.brn },
      { keys: ['nid', 'nid_no', 'national_id'], val: rec.nid },
      { keys: ['mobile', 'mobile_no', 'phone'], val: rec.mobile },
      { keys: ['startDate', 'start_date', 'training_start_date'], val: rec.startDate },
      { keys: ['education', 'class', 'last_education'], val: rec.education },
    ];

    textMap.forEach(({ keys, val }) => {
      if (val === undefined || val === null || val === '') return;
      const el = findFieldElement(keys);
      if (!el) return;
      if (el.tagName === 'SELECT') {
        if (selectDropdownByText(el, String(val))) filledCount += 1;
      } else {
        setNativeValue(el, String(val));
        filledCount += 1;
      }
    });

    if (rec.photo) {
      const photoInput = findFieldElement(['photo', 'image', 'avatar']);
      if (photoInput && photoInput.type === 'file') {
        if (setFileInput(photoInput, rec.photo, 'trainee-photo.jpg')) filledCount += 1;
      }
    }

    if (rec.attachment) {
      const attachInput = findFieldElement(['attachment', 'document', 'file']);
      if (attachInput && attachInput.type === 'file') {
        if (setFileInput(attachInput, rec.attachment, 'trainee-attachment')) filledCount += 1;
      }
    }

    return filledCount;
  }

  function isCreateRoute() {
    return /\/students\/create|\/student\/create/i.test(window.location.href);
  }

  function mountPanel() {
    if (!document.body || document.getElementById(PANEL_ID)) return;
    if (window.innerWidth < 250 && window.innerHeight < 150) return;

    const panel = document.createElement('div');
    panel.id = PANEL_ID;
    const isTouchDevice = (navigator.maxTouchPoints || 0) > 0;
    const lacksMobileViewport = !document.querySelector('meta[name="viewport"]');
    const scaleRule =
      isTouchDevice && lacksMobileViewport && window.innerWidth >= 760
        ? 'transform:scale(1.6);transform-origin:bottom right;'
        : '';

    panel.style.cssText =
      `position:fixed;right:12px;bottom:12px;z-index:2147483647;width:310px;max-width:calc(100vw - 24px);background:#ffffff;color:#0f172a;border:2px solid #059669;border-radius:12px;box-shadow:0 8px 24px rgba(15,23,42,0.22);padding:10px 12px;font-family:sans-serif;font-size:13px;${scaleRule}`;

    const startExpanded = isCreateRoute();

    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <strong style="color:#059669;font-size:14px;">BNFE Form Filler</strong>
        <button type="button" id="bnfe-us-toggle" style="min-height:32px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;border-radius:6px;padding:2px 10px;font-weight:600;cursor:pointer;">${startExpanded ? 'Hide' : 'Open'}</button>
      </div>
      <div id="bnfe-us-body" style="display:${startExpanded ? 'block' : 'none'};margin-top:8px;">
        <textarea id="bnfe-us-json" rows="3" placeholder="Paste JSON copied from app..." style="width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:8px;padding:6px;font-size:12px;margin-bottom:8px;background:#ffffff;color:#0f172a;"></textarea>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button type="button" id="bnfe-us-load" style="flex:1;min-height:38px;border:1px solid #059669;background:#d1fae5;color:#047857;border-radius:8px;font-weight:600;cursor:pointer;">Load JSON</button>
          <button type="button" id="bnfe-us-fill" style="flex:1;min-height:38px;border:none;background:#059669;color:#ffffff;border-radius:8px;font-weight:600;cursor:pointer;">Fill Form</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <button type="button" id="bnfe-us-prev" style="min-height:36px;padding:0 10px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;border-radius:8px;cursor:pointer;">Prev</button>
          <span id="bnfe-us-status" style="font-size:12px;color:#475569;text-align:center;flex:1;">0 loaded</span>
          <button type="button" id="bnfe-us-next" style="min-height:36px;padding:0 10px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;border-radius:8px;cursor:pointer;">Next</button>
        </div>
      </div>
    `;

    document.body.appendChild(panel);

    const bodyEl = panel.querySelector('#bnfe-us-body');
    const toggleBtn = panel.querySelector('#bnfe-us-toggle');
    const jsonInput = panel.querySelector('#bnfe-us-json');
    const loadBtn = panel.querySelector('#bnfe-us-load');
    const fillBtn = panel.querySelector('#bnfe-us-fill');
    const prevBtn = panel.querySelector('#bnfe-us-prev');
    const nextBtn = panel.querySelector('#bnfe-us-next');
    const statusEl = panel.querySelector('#bnfe-us-status');

    function updateStatus(extraNote) {
      if (!records.length) {
        statusEl.textContent = extraNote || '0 loaded';
        return;
      }
      const current = records[currentIndex];
      const label = current.nameBn || current.nameEn || `Item ${currentIndex + 1}`;
      statusEl.textContent = extraNote
        ? `${currentIndex + 1}/${records.length}: ${label} (${extraNote})`
        : `${currentIndex + 1}/${records.length}: ${label}`;
    }

    updateStatus();

    toggleBtn.addEventListener('click', () => {
      const hidden = bodyEl.style.display === 'none';
      bodyEl.style.display = hidden ? 'block' : 'none';
      toggleBtn.textContent = hidden ? 'Hide' : 'Open';
    });

    loadBtn.addEventListener('click', () => {
      try {
        const parsed = JSON.parse(jsonInput.value.trim());
        records = Array.isArray(parsed) ? parsed : [parsed];
        currentIndex = 0;
        persistState();
        updateStatus('Ready');
      } catch {
        statusEl.textContent = 'Invalid JSON';
      }
    });

    fillBtn.addEventListener('click', () => {
      if (!records.length) {
        statusEl.textContent = 'Load JSON first';
        return;
      }
      const count = fillRecord(records[currentIndex]);
      updateStatus(`${count} filled`);
    });

    prevBtn.addEventListener('click', () => {
      if (!records.length) return;
      currentIndex = (currentIndex - 1 + records.length) % records.length;
      persistState();
      updateStatus();
    });

    nextBtn.addEventListener('click', () => {
      if (!records.length) return;
      currentIndex = (currentIndex + 1) % records.length;
      persistState();
      updateStatus();
    });
  }

  function init() {
    mountPanel();
    const observer = new MutationObserver(() => {
      if (document.body && !document.getElementById(PANEL_ID)) {
        mountPanel();
      }
    });
    if (document.documentElement) {
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    window.addEventListener('popstate', mountPanel);
    window.addEventListener('hashchange', mountPanel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
