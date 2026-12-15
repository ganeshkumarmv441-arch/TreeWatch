/* TreeWatch Shared Application Logic */
'use strict';

const STORAGE_KEYS = {
  TREES: 'treewatch_trees_v2',
  USERS: 'treewatch_users_v2',
  ADMINS: 'treewatch_admins_v2',
  REQUESTS: 'treewatch_admin_requests_v2',
  SESSION: 'treewatch_session_v2',
  GOOGLE_AI_KEY: 'treewatch_google_ai_key_v1'
};

const PHOTO_DISEASE_TERMS =
  'Preliminary photo-based screening only (not final). Verify with a certified arborist or plant pathologist.';

const DEFAULT_USERS = [
  { name: 'Community Observer', email: 'user@treewatch.in', password: 'tree123' }
];

const DEFAULT_ADMINS = [
  { name: 'Project Owner (Super Admin)', email: 'owner@treewatch.in', password: 'owner123', isSuper: true },
  { name: 'Lead Arborist Admin', email: 'admin@treewatch.in', password: 'admin123', isSuper: false }
];

const DEFAULT_TREES = [
  {
    id: 'TW-001',
    name: 'Heritage Neem Tree',
    species: 'Azadirachta indica',
    location: 'North Gate Botanical Quad',
    street: 'Bellary Road, Hebbal',
    city: 'Bengaluru',
    pincode: '560024',
    lat: 13.0358,
    lng: 77.5970,
    status: 'No major visible change recorded',
    obsDate: '2026-12-05',
    photo: '',
    photos: [],
    expert: 'Dr. R. Kulkarni (Urban Forester)',
    expertDate: '2026-12-06',
    reviewed: true,
    advice: 'Healthy crown density and active seasonal foliage. Continue quarterly baseline monitoring.',
    history: [
      {
        date: '2026-11-18',
        status: 'No major visible change recorded',
        checks: ['Buds or new shoots observed'],
        notes: 'Initial baseline inspection: full canopy coverage, clean trunk flare, no fungal brackets.',
        photo: '',
        photos: []
      },
      {
        date: '2026-12-05',
        status: 'No major visible change recorded',
        checks: ['Buds or new shoots observed'],
        notes: 'Follow-up check: post-monsoon shoot growth remains strong and bark is intact.',
        photo: '',
        photos: []
      }
    ]
  },
  {
    id: 'TW-002',
    name: 'Lakeside Rain Tree',
    species: 'Samanea saman',
    location: 'Hebbal Lake Promenade West',
    street: 'Outer Ring Road Service Lane',
    city: 'Bengaluru',
    pincode: '560024',
    lat: 13.0412,
    lng: 77.5915,
    status: 'Monitoring',
    obsDate: '2026-12-02',
    photo: '',
    photos: [],
    expert: 'S. Menon (Certified Arborist)',
    expertDate: '2026-12-04',
    reviewed: true,
    advice: 'Minor deadwood on lower east limb; schedule light pruning and re-check soil moisture in 30 days.',
    history: [
      {
        date: '2026-12-02',
        status: 'Monitoring',
        checks: ['Dry or damaged branches', 'Soil appears very dry / waterlogged'],
        notes: 'Compacted root zone near walking path; upper canopy remains green.',
        photo: '',
        photos: []
      }
    ]
  },
  {
    id: 'TW-003',
    name: 'Old Banyan Grove',
    species: 'Ficus benghalensis',
    location: 'Central Community Park',
    street: 'Sahakarnagar Main Road',
    city: 'Bengaluru',
    pincode: '560092',
    lat: 13.0621,
    lng: 77.5872,
    status: 'Further inspection recommended',
    obsDate: '2026-12-09',
    photo: '',
    photos: [],
    expert: '',
    expertDate: '',
    reviewed: false,
    advice: '',
    history: [
      {
        date: '2026-12-09',
        status: 'Further inspection recommended',
        checks: ['Bark / trunk damage', 'Sparse canopy / leaf loss'],
        notes: 'Localized bark peeling on western prop root; flagged for arborist evaluation.',
        photo: '',
        photos: []
      }
    ]
  }
];

let activeMap = null;
let activeScanner = null;
let pendingUserPhotos = [];
let pendingAdminPhotos = [];
let userFormMode = 'new';

/* ---------- Storage & Normalization Helpers ---------- */
function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return JSON.parse(JSON.stringify(fallback));
    }
    return JSON.parse(raw);
  } catch (err) {
    return JSON.parse(JSON.stringify(fallback));
  }
}

function writeStore(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    alert('Browser storage limit reached. Try uploading fewer or smaller photos.');
  }
}

function getGoogleAiKey() {
  try {
    return (localStorage.getItem(STORAGE_KEYS.GOOGLE_AI_KEY) || '').trim();
  } catch {
    return '';
  }
}

function setGoogleAiKey(key) {
  try {
    const cleaned = String(key || '').trim();
    if (cleaned) {
      localStorage.setItem(STORAGE_KEYS.GOOGLE_AI_KEY, cleaned);
    } else {
      localStorage.removeItem(STORAGE_KEYS.GOOGLE_AI_KEY);
    }
  } catch (_) {
    // Ignore storage errors
  }
}

function normalizeEntryPhotos(entry) {
  if (Array.isArray(entry.photos) && entry.photos.length) return entry.photos;
  if (entry.photo) return [entry.photo];
  return [];
}

function getAllTreePhotos(tree) {
  const collected = [];
  (tree.history || []).forEach(h => {
    normalizeEntryPhotos(h).forEach(src => {
      if (src && !collected.includes(src)) collected.push(src);
    });
  });
  normalizeEntryPhotos(tree).forEach(src => {
    if (src && !collected.includes(src)) collected.push(src);
  });
  return collected;
}

function getTrees() {
  return readStore(STORAGE_KEYS.TREES, DEFAULT_TREES);
}

function saveTrees(trees) {
  writeStore(STORAGE_KEYS.TREES, trees);
}

function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEYS.SESSION) || 'null');
  } catch {
    return null;
  }
}

function setSession(session) {
  sessionStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
}

function logout() {
  sessionStorage.removeItem(STORAGE_KEYS.SESSION);
  window.location.href = 'index.html';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatToday() {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function generateNextTreeId() {
  const trees = getTrees();
  let max = 0;
  trees.forEach(t => {
    const m = String(t.id).match(/(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  return `TW-${String(max + 1).padStart(3, '0')}`;
}

function getStatusClass(status) {
  const s = (status || '').toLowerCase();
  if (s.includes('no major') || s.includes('healthy')) return 'status-stable';
  if (s.includes('monitoring')) return 'status-monitoring';
  if (s.includes('expert')) return 'status-review';
  return 'status-alert';
}

function getMarkerColor(status) {
  const cls = getStatusClass(status);
  if (cls === 'status-stable') return '#1b6b4a';
  if (cls === 'status-monitoring') return '#d99b26';
  if (cls === 'status-review') return '#29597d';
  return '#a33b3b';
}

/* ---------- Google Lens & Photo-Based Disease Screening ---------- */
async function openPhotoInGoogleLens(dataUrl, statusEl) {
  if (!dataUrl) {
    if (statusEl) statusEl.textContent = 'Please upload a tree photo first to search with Google Lens.';
    return;
  }

  let copied = false;
  try {
    if (navigator.clipboard && window.ClipboardItem) {
      const resp = await fetch(dataUrl);
      const blob = await resp.blob();
      const pngBlob = blob.type === 'image/png' ? blob : await convertDataUrlToPngBlob(dataUrl);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      copied = true;
    }
  } catch (_) {
    copied = false;
  }

  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `treewatch-google-lens-${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (_) {
    // Ignore download fallback errors
  }

  window.open('https://lens.google.com/', '_blank', 'noopener,noreferrer');

  if (statusEl) {
    statusEl.textContent = copied
      ? '✓ Google Lens opened! Photo copied to clipboard & downloaded — paste (Ctrl+V) or upload it in Google Lens to cross-check disease matches (photo-based, not final).'
      : '✓ Google Lens opened! Photo downloaded to your device — upload it in Google Lens to cross-check disease matches (photo-based, not final).';
  }
}

function convertDataUrlToPngBlob(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Blob failed'))), 'image/png');
    };
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = dataUrl;
  });
}

function analyzePhotoPixelsLocally(dataUrl, context) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 120;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;

      let greenPx = 0;
      let yellowPx = 0;
      let brownPx = 0;
      let whitePowderyPx = 0;
      let darkLesionPx = 0;
      const total = size * size;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        if (g > r + 15 && g > b + 15 && g > 55) {
          greenPx++;
        } else if (r > 150 && g > 135 && b < 110 && Math.abs(r - g) < 55) {
          yellowPx++;
        } else if (r > 85 && r < 185 && g > 45 && g < 125 && b < 85 && r > g + 15) {
          brownPx++;
        } else if (r > 205 && g > 205 && b > 205) {
          whitePowderyPx++;
        } else if (r < 55 && g < 55 && b < 55) {
          darkLesionPx++;
        }
      }

      const greenPct = Math.round((greenPx / total) * 100);
      const yellowPct = Math.round((yellowPx / total) * 100);
      const brownPct = Math.round((brownPx / total) * 100);
      const whitePct = Math.round((whitePowderyPx / total) * 100);
      const darkPct = Math.round((darkLesionPx / total) * 100);
      const checksText = (context.checks || []).join(', ').toLowerCase();

      let result;
      if (checksText.includes('bark') || (brownPct > 28 && darkPct > 18)) {
        result = {
          diseaseName: 'Possible Bark Canker / Fungal Trunk Decay (Visual Screening)',
          cause:
            'Dark bark lesions, cracking, or deadwood areas can be caused by fungal canker pathogens (such as Botryosphaeria), mechanical trunk injury, or borer entry points.',
          solution:
            'Avoid peeling bark or applying unverified sealants. Keep soil and mulch away from the root flare, prune only dead twigs with sanitized tools, and schedule a certified arborist inspection.',
          basis: `Visual photo cues: ${brownPct}% brown/woody tones, ${darkPct}% dark/lesion areas, ${greenPct}% green foliage${context.checks.length ? `; checklist: ${context.checks.join(', ')}` : ''}.`
        };
      } else if (checksText.includes('leaves') || yellowPct >= 14) {
        result = {
          diseaseName: 'Possible Leaf Chlorosis / Nutrient Deficiency or Early Leaf Spot',
          cause:
            'Yellowing foliage often stems from iron/nitrogen deficiency, compacted or waterlogged roots, heat stress, or early-stage fungal leaf spot infections.',
          solution:
            'Check root-zone drainage and soil moisture, apply organic compost mulch around the drip line (not touching the trunk), and verify specific fungal spots using Google Lens or a local horticulture lab.',
          basis: `Visual photo cues: ${yellowPct}% yellow/chlorotic tones, ${greenPct}% healthy green tones, ${brownPct}% dry/brown areas.`
        };
      } else if (brownPct >= 18 || checksText.includes('branches') || checksText.includes('canopy')) {
        result = {
          diseaseName: 'Possible Leaf Blight / Dieback or Moisture Stress',
          cause:
            'Browning edges, dry twigs, or thinning canopy may result from fungal leaf blight, prolonged drought, root compaction, or vascular stress.',
          solution:
            'Deep-water slowly during dry periods, remove fallen diseased leaves from around the base to reduce fungal spores, avoid over-fertilizing, and monitor canopy recovery over 2–4 weeks.',
          basis: `Visual photo cues: ${brownPct}% dry/brown tones, ${greenPct}% green foliage, ${yellowPct}% yellowing.`
        };
      } else if (whitePct >= 22 && greenPct >= 15) {
        result = {
          diseaseName: 'Possible Powdery Mildew / Surface Fungal Coating',
          cause:
            'Pale white patches on foliage or shoots can be caused by powdery mildew fungi thriving in humid, shaded, low-airflow canopies (or bright glare in the photo).',
          solution:
            'Improve air circulation via selective light thinning if safe, avoid overhead evening watering, and confirm in Google Lens before considering neem oil or horticultural soap.',
          basis: `Visual photo cues: ${whitePct}% pale/white areas alongside ${greenPct}% green foliage.`
        };
      } else {
        result = {
          diseaseName: 'No Distinct Visual Disease Pattern Detected (General Monitoring)',
          cause:
            'Uploaded image shows predominantly normal foliage/bark tones without strong yellowing or necrotic spotting, though subtle pests or internal issues may not appear in a single photo.',
          solution:
            'Continue routine seasonal watering, mulching, and dated photo monitoring. Use "Search in Google Lens" with a close-up of affected leaves or bark for closer visual matching.',
          basis: `Visual photo cues: ${greenPct}% green foliage, ${brownPct}% bark/brown tones, ${yellowPct}% yellow tones.`
        };
      }

      resolve({ ...result, source: 'On-Device Visual Photo Screening' });
    };

    img.onerror = () => {
      resolve({
        diseaseName: 'Unable to Read Photo Pixels — Use Google Lens',
        cause: 'The photo could not be decoded for local visual screening.',
        solution: 'Click "Search in Google Lens" or add a Google AI API key to analyze the uploaded photo.',
        basis: 'Photo decoding fallback.',
        source: 'Fallback'
      });
    };
    img.src = dataUrl;
  });
}

async function analyzePhotoWithGoogleGemini(dataUrl, context, apiKey) {
  const match = String(dataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) throw new Error('Invalid image data URL');

  const mimeType = match[1];
  const base64Data = match[2];

  const promptText = [
    'You are an arboriculture visual screening assistant inside TreeWatch.',
    `Tree Name: ${context.treeName || 'Unknown'}`,
    `Species: ${context.species || 'Unknown'}`,
    `Checked Field Observations: ${(context.checks || []).join(', ') || 'None checked'}`,
    `Additional Notes: ${context.notes || 'None'}`,
    'Analyze the uploaded tree photograph carefully and return ONLY valid JSON (no markdown fences) with these exact string keys:',
    '{',
    '  "diseaseName": "Most likely visible tree disease, pest issue, or healthy/no-clear-disease observation (clearly phrased as preliminary)",',
    '  "cause": "Concise explanation of the probable biological or environmental cause based on visible signs in the photo",',
    '  "solution": "Practical, safe, non-destructive recommended care steps and when to consult a certified arborist",',
    '  "basis": "1-sentence summary of what visual features were observed in the photo"',
    '}',
    'Remember: state clearly if the photo is unclear or shows no obvious disease.'
  ].join('\n');

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: promptText },
            { inline_data: { mime_type: mimeType, data: base64Data } }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) {
    throw new Error(`Google AI request failed (${res.status})`);
  }

  const payload = await res.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleanedJson);

  return {
    diseaseName: parsed.diseaseName || 'Preliminary visual observation',
    cause: parsed.cause || '',
    solution: parsed.solution || '',
    basis: parsed.basis || 'Analyzed from uploaded tree photo using Google Gemini Vision AI.',
    source: 'Google AI (Gemini Vision)'
  };
}

function setupDiseaseAnalysisController(cfg) {
  const panel = document.getElementById(cfg.panelId);
  const statusEl = document.getElementById(cfg.statusId);
  const basisEl = document.getElementById(cfg.basisId);
  const nameInput = document.getElementById(cfg.diseaseNameId);
  const causeInput = document.getElementById(cfg.diseaseCauseId);
  const solutionInput = document.getElementById(cfg.diseaseSolutionId);
  const analyzeBtn = document.getElementById(cfg.analyzeBtnId);
  const lensBtn = document.getElementById(cfg.lensBtnId);
  const toggleKeyBtn = document.getElementById(cfg.toggleKeyBtnId);
  const keyWrap = document.getElementById(cfg.keyWrapId);
  const keyInput = document.getElementById(cfg.keyInputId);
  const saveKeyBtn = document.getElementById(cfg.saveKeyBtnId);
  const clearKeyBtn = document.getElementById(cfg.clearKeyBtnId);

  if (!panel) return { onPhotosChanged: () => {}, readAnalysis: () => null, reset: () => {} };

  if (keyInput) keyInput.value = getGoogleAiKey();

  toggleKeyBtn?.addEventListener('click', () => {
    keyWrap?.classList.toggle('hidden');
    if (keyInput) keyInput.value = getGoogleAiKey();
  });

  saveKeyBtn?.addEventListener('click', () => {
    const val = keyInput?.value.trim() || '';
    setGoogleAiKey(val);
    if (statusEl) {
      statusEl.textContent = val
        ? '✓ Google AI API key saved in browser. Re-analyzing photo with Google Vision...'
        : 'API key cleared. Using on-device photo screening + Google Lens.';
    }
    keyWrap?.classList.add('hidden');
    if (cfg.getPhotos().length) runAnalysis();
  });

  clearKeyBtn?.addEventListener('click', () => {
    setGoogleAiKey('');
    if (keyInput) keyInput.value = '';
    if (statusEl) statusEl.textContent = 'Google AI API key removed. Using on-device photo screening + Google Lens.';
  });

  lensBtn?.addEventListener('click', () => {
    const photos = cfg.getPhotos();
    const latest = photos.length ? photos[photos.length - 1] : '';
    openPhotoInGoogleLens(latest, statusEl);
  });

  async function runAnalysis() {
    const photos = cfg.getPhotos();
    if (!photos.length) {
      panel.classList.add('hidden');
      return;
    }

    panel.classList.remove('hidden');
    const latestPhoto = photos[photos.length - 1];
    const context = cfg.getContext();
    const apiKey = getGoogleAiKey();

    if (analyzeBtn) {
      analyzeBtn.disabled = true;
      analyzeBtn.textContent = '⏳ Analyzing...';
    }

    if (statusEl) {
      statusEl.textContent = apiKey
        ? 'Analyzing uploaded tree photo with Google AI Vision...'
        : 'Running instant photo-based visual screening (add Google AI key or click Google Lens for deeper Google matching)...';
    }

    let result = null;
    if (apiKey) {
      try {
        result = await analyzePhotoWithGoogleGemini(latestPhoto, context, apiKey);
      } catch (err) {
        result = await analyzePhotoPixelsLocally(latestPhoto, context);
        result.source = 'On-Device Screening (Google AI key check failed)';
      }
    } else {
      result = await analyzePhotoPixelsLocally(latestPhoto, context);
    }

    if (nameInput) nameInput.value = result.diseaseName || '';
    if (causeInput) causeInput.value = result.cause || '';
    if (solutionInput) solutionInput.value = result.solution || '';
    if (basisEl) {
      basisEl.innerHTML = `<b>Observation Basis (${escapeHtml(result.source)}):</b> ${escapeHtml(result.basis)}`;
      basisEl.classList.remove('hidden');
    }
    if (statusEl) {
      statusEl.textContent = `✓ Preliminary analysis ready via ${result.source}. Based only on photo — not final.`;
    }
    if (analyzeBtn) {
      analyzeBtn.disabled = false;
      analyzeBtn.textContent = '🔬 Re-Analyze Photo';
    }
  }

  analyzeBtn?.addEventListener('click', runAnalysis);

  function onPhotosChanged(photos) {
    if (!photos.length) {
      reset();
      return;
    }
    panel.classList.remove('hidden');
    runAnalysis();
  }

  function readAnalysis() {
    const diseaseName = nameInput?.value.trim() || '';
    const cause = causeInput?.value.trim() || '';
    const solution = solutionInput?.value.trim() || '';
    if (!diseaseName && !cause && !solution) return null;
    return {
      diseaseName,
      cause,
      solution,
      basis: basisEl?.textContent.trim() || '',
      disclaimer: PHOTO_DISEASE_TERMS
    };
  }

  function reset() {
    panel.classList.add('hidden');
    if (nameInput) nameInput.value = '';
    if (causeInput) causeInput.value = '';
    if (solutionInput) solutionInput.value = '';
    if (basisEl) {
      basisEl.textContent = '';
      basisEl.classList.add('hidden');
    }
    if (statusEl) {
      statusEl.textContent = 'Upload a tree photo to run preliminary visual disease screening.';
    }
  }

  return { onPhotosChanged, readAnalysis, reset, runAnalysis };
}

/* ---------- Authentication & Registration ---------- */
function setupLogin(role) {
  const tabs = document.querySelectorAll('.auth-tab');
  const loginPanel = document.getElementById('loginPanel');
  const registerPanel = document.getElementById('registerPanel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const mode = tab.dataset.authTab;
      if (loginPanel && registerPanel) {
        loginPanel.classList.toggle('hidden', mode !== 'login');
        registerPanel.classList.toggle('hidden', mode !== 'register');
      }
    });
  });

  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', e => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim().toLowerCase();
      const password = document.getElementById('password').value;
      const errorEl = document.getElementById('error');
      errorEl.textContent = '';

      if (role === 'user') {
        const users = readStore(STORAGE_KEYS.USERS, DEFAULT_USERS);
        const found = users.find(u => u.email.toLowerCase() === email && u.password === password);
        if (!found) {
          errorEl.textContent = 'Invalid email or password. Try the demo credentials or create an account.';
          return;
        }
        setSession({ role: 'user', name: found.name, email: found.email });
        window.location.href = 'user-dashboard.html';
      } else {
        const admins = readStore(STORAGE_KEYS.ADMINS, DEFAULT_ADMINS);
        const found = admins.find(a => a.email.toLowerCase() === email && a.password === password);
        if (!found) {
          const requests = readStore(STORAGE_KEYS.REQUESTS, []);
          const pending = requests.find(r => r.email.toLowerCase() === email);
          errorEl.textContent = pending
            ? 'Your admin access request is still awaiting Super Admin approval.'
            : 'Invalid administrator credentials.';
          return;
        }
        setSession({
          role: 'admin',
          name: found.name,
          email: found.email,
          isSuper: Boolean(found.isSuper)
        });
        window.location.href = 'admin-dashboard.html';
      }
    });
  }

  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    registerForm.addEventListener('submit', e => {
      e.preventDefault();
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim().toLowerCase();
      const password = document.getElementById('regPassword').value;
      const msgEl = document.getElementById('regMessage');

      const users = readStore(STORAGE_KEYS.USERS, DEFAULT_USERS);
      if (users.some(u => u.email.toLowerCase() === email)) {
        msgEl.textContent = 'An account with this email already exists. Please sign in.';
        return;
      }
      users.push({ name, email, password });
      writeStore(STORAGE_KEYS.USERS, users);
      setSession({ role: 'user', name, email });
      window.location.href = 'user-dashboard.html';
    });
  }

  const requestForm = document.getElementById('requestForm');
  if (requestForm) {
    requestForm.addEventListener('submit', e => {
      e.preventDefault();
      const name = document.getElementById('requestName').value.trim();
      const email = document.getElementById('requestEmail').value.trim().toLowerCase();
      const password = document.getElementById('requestPassword').value;
      const msgEl = document.getElementById('requestMessage');

      const admins = readStore(STORAGE_KEYS.ADMINS, DEFAULT_ADMINS);
      const requests = readStore(STORAGE_KEYS.REQUESTS, []);
      if (admins.some(a => a.email.toLowerCase() === email) || requests.some(r => r.email.toLowerCase() === email)) {
        msgEl.className = 'error';
        msgEl.textContent = 'An admin account or pending request already exists for this email.';
        return;
      }

      requests.push({ id: `REQ-${Date.now()}`, name, email, password, date: todayIso() });
      writeStore(STORAGE_KEYS.REQUESTS, requests);
      requestForm.reset();
      msgEl.className = 'success';
      msgEl.textContent = 'Request submitted. Log in as owner@treewatch.in to approve it.';
    });
  }
}

/* ---------- Live Geolocation + Parallel Reverse Geocoding ---------- */
async function fetchIpFallbackLocation() {
  const ipEndpoints = [
    async () => {
      const res = await fetch('https://ipapi.co/json/');
      if (!res.ok) throw new Error('ipapi failed');
      const d = await res.json();
      if (!d.latitude || !d.longitude) throw new Error('no coords');
      return {
        lat: Number(d.latitude),
        lng: Number(d.longitude),
        city: d.city || '',
        pincode: d.postal || '',
        source: 'IP Geolocation'
      };
    },
    async () => {
      const res = await fetch('https://ipwho.is/');
      if (!res.ok) throw new Error('ipwhois failed');
      const d = await res.json();
      if (!d.success || !d.latitude) throw new Error('no coords');
      return {
        lat: Number(d.latitude),
        lng: Number(d.longitude),
        city: d.city || '',
        pincode: d.postal || '',
        source: 'IP Geolocation'
      };
    }
  ];

  for (const fn of ipEndpoints) {
    try {
      return await fn();
    } catch (_) {
      // Try next provider
    }
  }
  throw new Error('All location providers unavailable');
}

async function reverseGeocodeParallel(lat, lng) {
  const nominatimReq = fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1`,
    { headers: { 'Accept-Language': 'en' } }
  )
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(data => {
      const a = data.address || {};
      return {
        landmark: a.park || a.amenity || a.building || a.university || a.neighbourhood || a.suburb || '',
        street: [a.house_number, a.road, a.suburb || a.residential].filter(Boolean).join(', '),
        city: a.city || a.town || a.village || a.state_district || a.county || '',
        pincode: a.postcode || ''
      };
    });

  const photonReq = fetch(
    `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`
  )
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(data => {
      const p = (data.features && data.features[0] && data.features[0].properties) || {};
      return {
        landmark: p.name || p.district || '',
        street: [p.street, p.locality || p.district].filter(Boolean).join(', '),
        city: p.city || p.county || p.state || '',
        pincode: p.postcode || ''
      };
    });

  const bigDataCloudReq = fetch(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`
  )
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(d => ({
      landmark: d.locality || '',
      street: d.principalSubdivision ? `${d.locality || ''}` : '',
      city: d.city || d.locality || '',
      pincode: d.postcode || ''
    }));

  const results = await Promise.allSettled([nominatimReq, photonReq, bigDataCloudReq]);
  const merged = { landmark: '', street: '', city: '', pincode: '' };

  results.forEach(res => {
    if (res.status === 'fulfilled' && res.value) {
      const v = res.value;
      if (!merged.landmark && v.landmark) merged.landmark = v.landmark;
      if (!merged.street && v.street) merged.street = v.street;
      if (!merged.city && v.city) merged.city = v.city;
      if (!merged.pincode && v.pincode) merged.pincode = v.pincode;
    }
  });

  return merged;
}

async function detectAndPopulateLocation(fieldMap, statusEl, triggerBtn) {
  const originalLabel = triggerBtn.innerHTML;
  triggerBtn.disabled = true;
  triggerBtn.innerHTML = '⏳ Locating...';
  statusEl.textContent = 'Requesting browser GPS (Wi-Fi/network friendly) & reverse geocoding...';

  let coords = null;

  try {
    coords = await new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation unsupported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        pos =>
          resolve({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            source: 'Browser GPS / Wi-Fi'
          }),
        err => reject(err),
        {
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 60000
        }
      );
    });
  } catch (_) {
    statusEl.textContent = 'Browser GPS unavailable or blocked — switching to IP geolocation fallback...';
    try {
      coords = await fetchIpFallbackLocation();
    } catch (ipErr) {
      statusEl.textContent = 'Unable to auto-detect location. Please enter coordinates or address manually.';
      triggerBtn.disabled = false;
      triggerBtn.innerHTML = originalLabel;
      return;
    }
  }

  fieldMap.lat.value = coords.lat;
  fieldMap.lng.value = coords.lng;

  try {
    const geo = await reverseGeocodeParallel(coords.lat, coords.lng);
    if (geo.landmark) fieldMap.landmark.value = geo.landmark;
    if (geo.street) fieldMap.street.value = geo.street;
    if (geo.city || coords.city) fieldMap.city.value = geo.city || coords.city;
    if (geo.pincode || coords.pincode) fieldMap.pincode.value = geo.pincode || coords.pincode;

    statusEl.textContent = `✓ Auto-filled via ${coords.source} (${coords.lat}, ${coords.lng})`;
  } catch (_) {
    if (coords.city) fieldMap.city.value = coords.city;
    if (coords.pincode) fieldMap.pincode.value = coords.pincode;
    statusEl.textContent = `✓ Coordinates set via ${coords.source}; please verify street/landmark.`;
  } finally {
    triggerBtn.disabled = false;
    triggerBtn.innerHTML = originalLabel;
  }
}

/* ---------- Multi-Photo Compression & Gallery Preview ---------- */
function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Read failed'));
    reader.onload = ev => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image decode failed'));
      img.onload = () => {
        const maxDim = 800;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function setupMultiPhotoUploader(config) {
  const input = document.getElementById(config.inputId);
  const wrap = document.getElementById(config.wrapId);
  const grid = document.getElementById(config.gridId);
  const countLabel = document.getElementById(config.countLabelId);
  const clearBtn = document.getElementById(config.clearBtnId);

  if (!input || !wrap || !grid || !countLabel || !clearBtn) return { render: () => {} };

  function render() {
    const list = config.getList();
    if (!list.length) {
      wrap.classList.add('hidden');
      grid.innerHTML = '';
      countLabel.textContent = '0 photos selected';
      return;
    }
    wrap.classList.remove('hidden');
    countLabel.textContent = `${list.length} photo${list.length > 1 ? 's' : ''} attached to this inspection`;
    grid.innerHTML = list
      .map(
        (src, idx) => `
        <div class="thumb-item">
          <img src="${escapeHtml(src)}" alt="Preview ${idx + 1}">
          <button type="button" class="thumb-remove-btn" data-idx="${idx}" title="Remove photo">✕</button>
          <button type="button" class="thumb-lens-btn" data-lens-idx="${idx}" title="Search this photo in Google Lens">🔍 Lens</button>
        </div>
      `
      )
      .join('');

    grid.querySelectorAll('.thumb-remove-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx, 10);
        const updated = config.getList().filter((_, i) => i !== idx);
        config.setList(updated);
        render();
        if (typeof config.onPhotosChanged === 'function') {
          config.onPhotosChanged(updated);
        }
      });
    });

    grid.querySelectorAll('.thumb-lens-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.lensIdx, 10);
        const src = config.getList()[idx];
        const statusEl = config.diseaseStatusId ? document.getElementById(config.diseaseStatusId) : null;
        openPhotoInGoogleLens(src, statusEl);
      });
    });
  }

  input.addEventListener('change', async () => {
    const files = Array.from(input.files || []);
    if (!files.length) return;
    const compressed = await Promise.all(files.map(f => compressImageFile(f).catch(() => null)));
    const valid = compressed.filter(Boolean);
    const updated = [...config.getList(), ...valid];
    config.setList(updated);
    input.value = '';
    render();
    if (typeof config.onPhotosChanged === 'function') {
      config.onPhotosChanged(updated);
    }
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    config.setList([]);
    render();
    if (typeof config.onPhotosChanged === 'function') {
      config.onPhotosChanged([]);
    }
  });

  return { render };
}

/* ---------- Interactive Leaflet Map ---------- */
function renderInteractiveMap(containerId, trees) {
  const container = document.getElementById(containerId);
  if (!container || typeof L === 'undefined') return;

  if (activeMap) {
    activeMap.remove();
    activeMap = null;
  }

  const validTrees = trees.filter(t => Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lng)));
  const center = validTrees.length
    ? [Number(validTrees[0].lat), Number(validTrees[0].lng)]
    : [13.0358, 77.5970];

  activeMap = L.map(containerId, { scrollWheelZoom: false }).setView(center, validTrees.length ? 13 : 11);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(activeMap);

  const bounds = [];

  validTrees.forEach(tree => {
    const lat = Number(tree.lat);
    const lng = Number(tree.lng);
    bounds.push([lat, lng]);

    const color = getMarkerColor(tree.status);
    const marker = L.circleMarker([lat, lng], {
      radius: 10,
      fillColor: color,
      color: '#ffffff',
      weight: 2.5,
      opacity: 1,
      fillOpacity: 0.92
    }).addTo(activeMap);

    const inspectionCount = (tree.history || []).length;
    const popupEl = document.createElement('div');
    popupEl.style.minWidth = '200px';
    popupEl.innerHTML = `
      <strong style="font-size:13px;color:#12382c;">${escapeHtml(tree.name)} (${escapeHtml(tree.id)})</strong><br>
      <span style="font-size:11px;color:#64756d;">${escapeHtml(tree.location || '')}${tree.pincode ? ' • ' + escapeHtml(tree.pincode) : ''}</span><br>
      <span style="font-size:10.5px;color:#1b6b4a;font-weight:700;">${inspectionCount} dated inspection${inspectionCount === 1 ? '' : 's'}</span><br>
      <span style="display:inline-block;margin:6px 0;padding:2px 8px;border-radius:12px;font-size:10px;font-weight:700;background:#eef6f0;color:${color};">
        ${escapeHtml(tree.status)}
      </span><br>
    `;

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.textContent = 'View date-wise history →';
    viewBtn.style.cssText = 'border:0;background:#1b6b4a;color:#fff;padding:5px 10px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;margin-top:4px;';
    viewBtn.addEventListener('click', () => openTreeModal(tree.id));
    popupEl.appendChild(viewBtn);

    marker.bindPopup(popupEl);
  });

  if (bounds.length > 1) {
    activeMap.fitBounds(bounds, { padding: [36, 36] });
  }
}

/* ---------- Modal Lifecycle & Date-Wise Inspection Timeline ---------- */
function closeAllModals() {
  stopQrScanner();
  ['treeModal', 'qrModal'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('hidden');
      el.innerHTML = '';
    }
  });
}

function wireModalDismissal(modalEl) {
  if (!modalEl) return;
  modalEl.onclick = e => {
    if (e.target === modalEl) {
      closeAllModals();
    }
  };
  const closeBtn = modalEl.querySelector('.close-modal');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeAllModals);
  }
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeAllModals();
  }
});

function openTreeModal(treeId) {
  const modal = document.getElementById('treeModal');
  if (!modal) return;
  const tree = getTrees().find(t => t.id.toLowerCase() === String(treeId).toLowerCase());
  if (!tree) return;

  const session = getSession();
  const fullAddress = [tree.location, tree.street, tree.city, tree.pincode].filter(Boolean).join(', ');
  const coordsText =
    Number.isFinite(Number(tree.lat)) && Number.isFinite(Number(tree.lng))
      ? `${tree.lat}, ${tree.lng}`
      : 'Not recorded';

  const allPhotos = getAllTreePhotos(tree);
  const coverPhoto = allPhotos.length ? allPhotos[allPhotos.length - 1] : '';

  const sortedHistory = (tree.history || [])
    .slice()
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const historyHtml = sortedHistory
    .map((h, idx) => {
      const checks = (h.checks || []).length
        ? `<div style="margin:6px 0;font-size:11.5px;color:#1b6b4a;"><b>Checklist flags:</b> ${escapeHtml(h.checks.join(' • '))}</div>`
        : '';

      const da = h.diseaseAnalysis;
      const diseaseHtml = da && (da.diseaseName || da.cause || da.solution)
        ? `<div class="history-disease-card">
            <div><b>🔬 Photo Disease Screening:</b> ${escapeHtml(da.diseaseName || 'Not specified')}</div>
            ${da.cause ? `<div><b>Probable Cause:</b> ${escapeHtml(da.cause)}</div>` : ''}
            ${da.solution ? `<div><b>Suggested Solution:</b> ${escapeHtml(da.solution)}</div>` : ''}
            <div class="history-disease-disclaimer">⚠️ ${escapeHtml(da.disclaimer || PHOTO_DISEASE_TERMS)}</div>
          </div>`
        : '';

      const entryPhotos = normalizeEntryPhotos(h);
      const photosGridHtml = entryPhotos.length
        ? `<div class="history-photo-grid">
            ${entryPhotos
              .map(
                (src, pIdx) => `
                <div class="history-photo-card">
                  <a href="${escapeHtml(src)}" target="_blank" rel="noopener" title="Open full photo">
                    <img src="${escapeHtml(src)}" alt="Inspection ${escapeHtml(h.date)} photo ${pIdx + 1}">
                  </a>
                  <button type="button" class="thumb-lens-btn modal-lens-btn" data-hist-idx="${idx}" data-photo-idx="${pIdx}" title="Search in Google Lens">🔍 Lens</button>
                </div>
              `
              )
              .join('')}
          </div>`
        : '';

      return `
        <div class="history-item">
          <div class="history-item-head">
            <div>
              <span class="history-date-pill">📅 ${escapeHtml(h.date || 'Undated')}</span>
              <strong style="margin-left:8px;font-size:12.5px;">Inspection #${sortedHistory.length - idx}</strong>
            </div>
            <span class="status ${getStatusClass(h.status)}" style="margin:0;">${escapeHtml(h.status)}</span>
          </div>
          ${checks}
          <p>${escapeHtml(h.notes || 'No additional field notes recorded for this date.')}</p>
          ${diseaseHtml}
          ${photosGridHtml}
        </div>
      `;
    })
    .join('');

  modal.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <span class="eyebrow">QR ID: ${escapeHtml(tree.id)} • ${escapeHtml(tree.species || 'Species unconfirmed')}</span>
          <h2>${escapeHtml(tree.name)}</h2>
        </div>
        <button type="button" class="close-modal" aria-label="Close modal">✕</button>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <span class="status ${getStatusClass(tree.status)}" style="margin:0;">Current: ${escapeHtml(tree.status)}</span>
        <button type="button" id="modalAddInspectionBtn" class="btn btn-primary btn-sm">➕ Add New Dated Inspection</button>
      </div>

      ${coverPhoto ? `<img class="modal-photo" src="${escapeHtml(coverPhoto)}" alt="${escapeHtml(tree.name)}">` : ''}

      <div class="detail-grid">
        <div><b>Site &amp; Address:</b><br>${escapeHtml(fullAddress || 'Not specified')}</div>
        <div><b>GPS Coordinates:</b><br>${escapeHtml(coordsText)}</div>
        <div><b>Total Inspections / Photos:</b><br>${sortedHistory.length} visit${sortedHistory.length === 1 ? '' : 's'} • ${allPhotos.length} photo${allPhotos.length === 1 ? '' : 's'}</div>
        <div><b>Expert Review:</b><br>${tree.reviewed ? `✓ Verified (${escapeHtml(tree.expertDate || 'Reviewed')})` : 'Pending specialist review'}</div>
      </div>

      ${
        tree.expert || tree.advice
          ? `<div class="expert-box">
              <h3>Expert Consultation Notes</h3>
              <p style="font-size:12px;margin:4px 0;"><b>Consultant:</b> ${escapeHtml(tree.expert || 'Arborist')}</p>
              <p style="font-size:12.5px;color:#4f6358;margin:0;">${escapeHtml(tree.advice || '')}</p>
            </div>`
          : ''
      }

      <h3 style="font:800 15px Manrope,sans-serif;margin:20px 0 6px;">Date-Wise Inspection Log (${sortedHistory.length})</h3>
      ${historyHtml || '<p class="muted">No historical entries yet.</p>'}
    </div>
  `;

  modal.classList.remove('hidden');
  wireModalDismissal(modal);

  modal.querySelectorAll('.modal-lens-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const hIdx = parseInt(btn.dataset.histIdx, 10);
      const pIdx = parseInt(btn.dataset.photoIdx, 10);
      const entry = sortedHistory[hIdx];
      const photos = entry ? normalizeEntryPhotos(entry) : [];
      if (photos[pIdx]) {
        openPhotoInGoogleLens(photos[pIdx], null);
      }
    });
  });

  document.getElementById('modalAddInspectionBtn')?.addEventListener('click', () => {
    closeAllModals();
    if (session && session.role === 'admin') {
      loadTreeIntoAdminForm(tree.id);
    } else if (session && session.role === 'user') {
      selectExistingTreeInUserForm(tree.id);
    }
  });
}

/* ---------- QR Code Generation & Camera Scanning ---------- */
function openQrGeneratorModal(treeId) {
  const modal = document.getElementById('qrModal');
  if (!modal) return;
  const tree = getTrees().find(t => t.id === treeId);
  if (!tree) return;

  modal.innerHTML = `
    <div class="modal-card qr-modal-card">
      <div class="modal-head">
        <div>
          <span class="eyebrow">FIELD TAG LABEL</span>
          <h2>${escapeHtml(tree.name)} (${escapeHtml(tree.id)})</h2>
        </div>
        <button type="button" class="close-modal" aria-label="Close modal">✕</button>
      </div>
      <p class="muted">Scanning this QR tag opens all date-wise inspections and allows logging new visits to ${escapeHtml(tree.id)}.</p>
      <div id="qrCanvasBox" class="qr-code-box"></div>
      <p style="text-align:center;font-size:12px;color:#64756d;">
        Payload: <code>TREEWATCH:${escapeHtml(tree.id)}</code><br>
        ${escapeHtml(tree.location || '')} ${tree.pincode ? '• ' + escapeHtml(tree.pincode) : ''}
      </p>
      <div class="form-actions" style="justify-content:center;">
        <button id="printQrBtn" type="button" class="btn btn-dark">🖨️ Print Tag</button>
        <button id="doneQrBtn" type="button" class="btn btn-light">Close</button>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  wireModalDismissal(modal);

  const box = document.getElementById('qrCanvasBox');
  if (typeof QRCode !== 'undefined' && box) {
    new QRCode(box, {
      text: `TREEWATCH:${tree.id}`,
      width: 190,
      height: 190,
      colorDark: '#12382c',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M
    });
  }

  document.getElementById('printQrBtn')?.addEventListener('click', () => window.print());
  document.getElementById('doneQrBtn')?.addEventListener('click', closeAllModals);
}

function stopQrScanner() {
  if (activeScanner) {
    try {
      activeScanner.stop().then(() => activeScanner.clear()).catch(() => {});
    } catch (_) {
      // Ignore
    }
    activeScanner = null;
  }
}

function handleScannedPayload(rawText, portalRole) {
  const cleaned = String(rawText || '').trim();
  const id = cleaned.toUpperCase().startsWith('TREEWATCH:')
    ? cleaned.slice(10).trim()
    : cleaned;

  const tree = getTrees().find(t => t.id.toLowerCase() === id.toLowerCase());
  if (!tree) {
    const statusEl = document.getElementById('scannerStatus');
    if (statusEl) {
      statusEl.className = 'error';
      statusEl.textContent = `No tree record found matching "${id}".`;
    }
    return;
  }

  closeAllModals();
  if (portalRole === 'admin') {
    loadTreeIntoAdminForm(tree.id);
    openTreeModal(tree.id);
  } else {
    selectExistingTreeInUserForm(tree.id);
    openTreeModal(tree.id);
  }
}

function openScannerModal(portalRole) {
  const modal = document.getElementById('qrModal');
  if (!modal) return;

  modal.innerHTML = `
    <div class="modal-card qr-modal-card">
      <div class="modal-head">
        <div>
          <span class="eyebrow">QR TAG LOOKUP</span>
          <h2>Scan Tree QR Code</h2>
        </div>
        <button type="button" class="close-modal" aria-label="Close modal">✕</button>
      </div>
      <p class="muted">Scan a TreeWatch QR label to view its date-wise history or log a new inspection for that tree.</p>
      <div id="qrReader"></div>
      <p id="scannerStatus" class="muted" style="text-align:center;">Initializing camera...</p>

      <div class="manual-lookup">
        <label for="manualTreeIdInput"><b>Manual Tree ID lookup</b></label>
        <div class="manual-row">
          <input id="manualTreeIdInput" type="text" placeholder="e.g. TW-001">
          <button id="manualLookupBtn" type="button" class="btn btn-primary btn-sm">Open Record</button>
        </div>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  wireModalDismissal(modal);

  document.getElementById('manualLookupBtn')?.addEventListener('click', () => {
    const val = document.getElementById('manualTreeIdInput').value;
    handleScannedPayload(val, portalRole);
  });

  const statusEl = document.getElementById('scannerStatus');
  if (typeof Html5Qrcode === 'undefined') {
    if (statusEl) statusEl.textContent = 'Camera library unavailable offline. Use manual Tree ID lookup below.';
    return;
  }

  activeScanner = new Html5Qrcode('qrReader');
  activeScanner
    .start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      decodedText => handleScannedPayload(decodedText, portalRole),
      () => {}
    )
    .then(() => {
      if (statusEl) statusEl.textContent = 'Camera active — align QR code inside frame.';
    })
    .catch(() => {
      if (statusEl) {
        statusEl.textContent = 'Camera permission denied or unavailable. Enter Tree ID manually below.';
      }
    });
}

/* ---------- Shared Stats Renderer ---------- */
function renderStatsCards(containerId, trees) {
  const el = document.getElementById(containerId);
  if (!el) return;

  const total = trees.length;
  const totalInspections = trees.reduce((sum, t) => sum + ((t.history && t.history.length) || 1), 0);
  const monitoring = trees.filter(t => getStatusClass(t.status) === 'status-monitoring').length;
  const attention = trees.filter(t => {
    const cls = getStatusClass(t.status);
    return cls === 'status-alert' || cls === 'status-review';
  }).length;

  el.innerHTML = `
    <div class="stat-card">
      <span>Registered Trees</span>
      <strong>${total}</strong>
      <small>Unique QR-tagged specimens</small>
    </div>
    <div class="stat-card accent-blue">
      <span>Dated Inspections</span>
      <strong>${totalInspections}</strong>
      <small>Total logged field visits</small>
    </div>
    <div class="stat-card accent-amber">
      <span>Under Monitoring</span>
      <strong>${monitoring}</strong>
      <small>Scheduled follow-up checks</small>
    </div>
    <div class="stat-card accent-red">
      <span>Inspection / Review</span>
      <strong>${attention}</strong>
      <small>Flagged for specialist review</small>
    </div>
  `;
}

/* ---------- User Dashboard Initialization ---------- */
let userPhotoUploader = null;
let userDiseaseController = null;

function populateUserExistingTreeDropdown() {
  const select = document.getElementById('uExistingTreeSelect');
  if (!select) return;
  const current = select.value;
  const trees = getTrees();
  select.innerHTML =
    '<option value="">-- Choose an existing registered tree --</option>' +
    trees
      .map(
        t =>
          `<option value="${escapeHtml(t.id)}">${escapeHtml(t.id)} — ${escapeHtml(t.name)} (${escapeHtml(t.location || 'Site')})</option>`
      )
      .join('');
  if (current) select.value = current;
}

function setUserFormMode(mode) {
  userFormMode = mode;
  const newBtn = document.getElementById('uModeNewBtn');
  const existingBtn = document.getElementById('uModeExistingBtn');
  const pickerWrap = document.getElementById('uExistingPickerWrap');
  const heading = document.getElementById('uFormHeading');
  const submitBtn = document.getElementById('uSubmitBtn');
  const idInput = document.getElementById('uTreeId');

  newBtn?.classList.toggle('active', mode === 'new');
  existingBtn?.classList.toggle('active', mode === 'existing');
  pickerWrap?.classList.toggle('hidden', mode !== 'existing');

  if (mode === 'new') {
    if (heading) heading.textContent = 'Register a new tree';
    if (submitBtn) submitBtn.textContent = 'Register Tree & Save Inspection';
    if (idInput) {
      idInput.readOnly = false;
      idInput.value = generateNextTreeId();
    }
    document.getElementById('uTreeName').value = '';
    document.getElementById('uSpecies').value = '';
    document.getElementById('uLandmark').value = '';
    document.getElementById('uStreet').value = '';
    document.getElementById('uCity').value = '';
    document.getElementById('uPincode').value = '';
    document.getElementById('uLat').value = '';
    document.getElementById('uLng').value = '';
  } else {
    populateUserExistingTreeDropdown();
    if (heading) heading.textContent = 'Add dated inspection to existing tree';
    if (submitBtn) submitBtn.textContent = 'Append Dated Inspection';
    if (idInput) idInput.readOnly = true;
  }
}

function selectExistingTreeInUserForm(treeId) {
  const tree = getTrees().find(t => t.id.toLowerCase() === String(treeId).toLowerCase());
  if (!tree) return;

  setUserFormMode('existing');
  const select = document.getElementById('uExistingTreeSelect');
  if (select) select.value = tree.id;

  document.getElementById('uTreeName').value = tree.name || '';
  document.getElementById('uTreeId').value = tree.id || '';
  document.getElementById('uSpecies').value = tree.species || '';
  document.getElementById('uLandmark').value = tree.location || '';
  document.getElementById('uStreet').value = tree.street || '';
  document.getElementById('uCity').value = tree.city || '';
  document.getElementById('uPincode').value = tree.pincode || '';
  document.getElementById('uLat').value = tree.lat ?? '';
  document.getElementById('uLng').value = tree.lng ?? '';
  document.getElementById('uObsDate').value = todayIso();
  document.getElementById('uStatus').value = tree.status || 'Monitoring';

  document.getElementById('add-tree')?.scrollIntoView({ behavior: 'smooth' });
}

function getUserCheckedObservations() {
  return [
    ['uLeaves', 'Leaves / leaf colour concern'],
    ['uBranches', 'Dry or damaged branches'],
    ['uBark', 'Bark / trunk damage'],
    ['uCanopy', 'Sparse canopy / leaf loss'],
    ['uBuds', 'Buds or new shoots observed'],
    ['uSoil', 'Soil very dry / waterlogged']
  ]
    .filter(([cid]) => document.getElementById(cid)?.checked)
    .map(([, label]) => label);
}

function initUserDashboard() {
  const session = getSession();
  if (!session || session.role !== 'user') {
    window.location.href = 'user-login.html';
    return;
  }

  document.getElementById('welcomeName').textContent = session.name;
  document.getElementById('today').textContent = formatToday();
  document.getElementById('logoutBtn')?.addEventListener('click', logout);
  document.getElementById('scanQrUserBtn')?.addEventListener('click', () => openScannerModal('user'));

  document.getElementById('uModeNewBtn')?.addEventListener('click', () => setUserFormMode('new'));
  document.getElementById('uModeExistingBtn')?.addEventListener('click', () => setUserFormMode('existing'));
  document.getElementById('uExistingTreeSelect')?.addEventListener('change', e => {
    if (e.target.value) selectExistingTreeInUserForm(e.target.value);
  });

  setUserFormMode('new');
  document.getElementById('uObsDate').value = todayIso();

  userDiseaseController = setupDiseaseAnalysisController({
    panelId: 'uDiseasePanel',
    statusId: 'uDiseaseStatus',
    basisId: 'uDiseaseBasis',
    diseaseNameId: 'uDiseaseName',
    diseaseCauseId: 'uDiseaseCause',
    diseaseSolutionId: 'uDiseaseSolution',
    analyzeBtnId: 'uAnalyzeDiseaseBtn',
    lensBtnId: 'uOpenGoogleLensBtn',
    toggleKeyBtnId: 'uToggleApiKeyBtn',
    keyWrapId: 'uApiKeyWrap',
    keyInputId: 'uGoogleApiKeyInput',
    saveKeyBtnId: 'uSaveApiKeyBtn',
    clearKeyBtnId: 'uClearApiKeyBtn',
    getPhotos: () => pendingUserPhotos,
    getContext: () => ({
      treeName: document.getElementById('uTreeName')?.value.trim() || '',
      species: document.getElementById('uSpecies')?.value.trim() || '',
      checks: getUserCheckedObservations(),
      notes: document.getElementById('uNotes')?.value.trim() || ''
    })
  });

  userPhotoUploader = setupMultiPhotoUploader({
    inputId: 'uPhoto',
    wrapId: 'uPhotoPreviewWrap',
    gridId: 'uPhotoPreviewGrid',
    countLabelId: 'uPhotoCountLabel',
    clearBtnId: 'uClearPhotoBtn',
    diseaseStatusId: 'uDiseaseStatus',
    getList: () => pendingUserPhotos,
    setList: arr => {
      pendingUserPhotos = arr;
    },
    onPhotosChanged: photos => {
      userDiseaseController?.onPhotosChanged(photos);
    }
  });

  const liveBtn = document.getElementById('uLiveLocBtn');
  liveBtn?.addEventListener('click', () => {
    detectAndPopulateLocation(
      {
        lat: document.getElementById('uLat'),
        lng: document.getElementById('uLng'),
        landmark: document.getElementById('uLandmark'),
        street: document.getElementById('uStreet'),
        city: document.getElementById('uCity'),
        pincode: document.getElementById('uPincode')
      },
      document.getElementById('uLocStatus'),
      liveBtn
    );
  });

  const userForm = document.getElementById('userTreeForm');
  userForm?.addEventListener('submit', e => {
    e.preventDefault();
    const trees = getTrees();
    const treeId = document.getElementById('uTreeId').value.trim().toUpperCase();
    const checks = getUserCheckedObservations();

    const photosForEntry = [...pendingUserPhotos];
    const diseaseAnalysis = userDiseaseController?.readAnalysis() || null;
    const obsEntry = {
      date: document.getElementById('uObsDate').value || todayIso(),
      status: document.getElementById('uStatus').value,
      checks,
      notes: document.getElementById('uNotes').value.trim(),
      photo: photosForEntry[0] || '',
      photos: photosForEntry,
      diseaseAnalysis
    };

    const existingIdx = trees.findIndex(t => t.id.toLowerCase() === treeId.toLowerCase());
    if (existingIdx >= 0) {
      const existing = trees[existingIdx];
      existing.status = obsEntry.status;
      existing.obsDate = obsEntry.date;
      if (photosForEntry.length) {
        existing.photo = photosForEntry[0];
        existing.photos = [...(existing.photos || []), ...photosForEntry];
      }
      existing.history = existing.history || [];
      existing.history.push(obsEntry);
    } else {
      trees.unshift({
        id: treeId,
        name: document.getElementById('uTreeName').value.trim(),
        species: document.getElementById('uSpecies').value.trim(),
        location: document.getElementById('uLandmark').value.trim(),
        street: document.getElementById('uStreet').value.trim(),
        city: document.getElementById('uCity').value.trim(),
        pincode: document.getElementById('uPincode').value.trim(),
        lat: parseFloat(document.getElementById('uLat').value) || null,
        lng: parseFloat(document.getElementById('uLng').value) || null,
        status: obsEntry.status,
        obsDate: obsEntry.date,
        photo: photosForEntry[0] || '',
        photos: photosForEntry,
        expert: '',
        expertDate: '',
        reviewed: false,
        advice: '',
        history: [obsEntry]
      });
    }

    saveTrees(trees);
    userForm.reset();
    pendingUserPhotos = [];
    userPhotoUploader?.render();
    userDiseaseController?.reset();
    setUserFormMode('new');
    document.getElementById('uObsDate').value = todayIso();
    document.getElementById('uFormMessage').textContent = `✓ Inspection saved under ${treeId} (${obsEntry.date}) with ${photosForEntry.length} photo(s).`;

    refreshUserDashboard();
  });

  document.getElementById('uResetFormBtn')?.addEventListener('click', () => {
    userForm?.reset();
    pendingUserPhotos = [];
    userPhotoUploader?.render();
    userDiseaseController?.reset();
    setUserFormMode('new');
    document.getElementById('uObsDate').value = todayIso();
  });

  document.getElementById('treeSearch')?.addEventListener('input', renderUserTrees);
  document.getElementById('userStatusFilter')?.addEventListener('change', renderUserTrees);

  refreshUserDashboard();
}

function refreshUserDashboard() {
  const trees = getTrees();
  populateUserExistingTreeDropdown();
  renderStatsCards('userStats', trees);
  renderInteractiveMap('userTreeMap', trees);
  renderUserTrees();
}

function renderUserTrees() {
  const grid = document.getElementById('userTrees');
  if (!grid) return;

  const q = (document.getElementById('treeSearch')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('userStatusFilter')?.value || 'ALL';

  const filtered = getTrees().filter(t => {
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const hay = `${t.id} ${t.name} ${t.species} ${t.location} ${t.street} ${t.city} ${t.pincode}`.toLowerCase();
    return matchesStatus && (!q || hay.includes(q));
  });

  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">No matching tree records found. Try clearing your filter or log a new tree above.</div>';
    return;
  }

  grid.innerHTML = filtered
    .map(tree => {
      const place = [tree.location, tree.city, tree.pincode].filter(Boolean).join(' • ');
      const allPhotos = getAllTreePhotos(tree);
      const cover = allPhotos.length ? allPhotos[allPhotos.length - 1] : '';
      const visitCount = (tree.history || []).length;
      const topMedia = cover
        ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(tree.name)}">`
        : '🌳';
      return `
        <article class="tree-card hover-lift">
          <div class="tree-card-top">
            <span class="tree-id-badge">${escapeHtml(tree.id)}</span>
            ${allPhotos.length ? `<span class="tree-photo-count-badge">📷 ${allPhotos.length}</span>` : ''}
            ${topMedia}
          </div>
          <div class="tree-card-body">
            <h3>${escapeHtml(tree.name)}</h3>
            <div class="tree-meta">
              <div><em>${escapeHtml(tree.species || 'Species unrecorded')}</em></div>
              <div>📍 ${escapeHtml(place || 'Location unrecorded')}</div>
              <div>📅 ${visitCount} inspection${visitCount === 1 ? '' : 's'} logged</div>
            </div>
            <span class="status ${getStatusClass(tree.status)}">${escapeHtml(tree.status)}</span>
            <div class="card-bottom">
              <small>Latest: ${escapeHtml(tree.obsDate || 'N/A')}</small>
              <div>
                <button type="button" class="text-btn add-visit-btn" data-tree-id="${escapeHtml(tree.id)}">+ Inspect</button>
                <button type="button" class="text-btn inspect-tree-btn" data-tree-id="${escapeHtml(tree.id)}">History →</button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('.inspect-tree-btn').forEach(btn => {
    btn.addEventListener('click', () => openTreeModal(btn.dataset.treeId));
  });
  grid.querySelectorAll('.add-visit-btn').forEach(btn => {
    btn.addEventListener('click', () => selectExistingTreeInUserForm(btn.dataset.treeId));
  });
}

/* ---------- Admin Dashboard Initialization ---------- */
let adminPhotoUploader = null;
let adminDiseaseController = null;

function getAdminCheckedObservations() {
  return [
    ['leaves', 'Leaves / leaf colour concern'],
    ['branches', 'Dry or damaged branches'],
    ['bark', 'Bark / trunk damage'],
    ['canopy', 'Sparse canopy / leaf loss'],
    ['buds', 'Buds or new shoots observed'],
    ['soil', 'Soil appears very dry / waterlogged']
  ]
    .filter(([cid]) => document.getElementById(cid)?.checked)
    .map(([, label]) => label);
}

function initAdminDashboard() {
  const session = getSession();
  if (!session || session.role !== 'admin') {
    window.location.href = 'admin-login.html';
    return;
  }

  document.getElementById('welcomeName').textContent = session.name;
  document.getElementById('today').textContent = formatToday();
  document.getElementById('logoutBtn')?.addEventListener('click', logout);
  document.getElementById('scanQrAdminBtn')?.addEventListener('click', () => openScannerModal('admin'));

  if (session.isSuper) {
    renderPendingAdminRequests();
  }

  document.getElementById('treeId').value = generateNextTreeId();
  document.getElementById('obsDate').value = todayIso();

  adminDiseaseController = setupDiseaseAnalysisController({
    panelId: 'aDiseasePanel',
    statusId: 'aDiseaseStatus',
    basisId: 'aDiseaseBasis',
    diseaseNameId: 'aDiseaseName',
    diseaseCauseId: 'aDiseaseCause',
    diseaseSolutionId: 'aDiseaseSolution',
    analyzeBtnId: 'aAnalyzeDiseaseBtn',
    lensBtnId: 'aOpenGoogleLensBtn',
    toggleKeyBtnId: 'aToggleApiKeyBtn',
    keyWrapId: 'aApiKeyWrap',
    keyInputId: 'aGoogleApiKeyInput',
    saveKeyBtnId: 'aSaveApiKeyBtn',
    clearKeyBtnId: 'aClearApiKeyBtn',
    getPhotos: () => pendingAdminPhotos,
    getContext: () => ({
      treeName: document.getElementById('treeName')?.value.trim() || '',
      species: document.getElementById('species')?.value.trim() || '',
      checks: getAdminCheckedObservations(),
      notes: document.getElementById('notes')?.value.trim() || ''
    })
  });

  adminPhotoUploader = setupMultiPhotoUploader({
    inputId: 'photo',
    wrapId: 'photoPreviewWrap',
    gridId: 'photoPreviewGrid',
    countLabelId: 'photoCountLabel',
    clearBtnId: 'clearPhotoBtn',
    diseaseStatusId: 'aDiseaseStatus',
    getList: () => pendingAdminPhotos,
    setList: arr => {
      pendingAdminPhotos = arr;
    },
    onPhotosChanged: photos => {
      adminDiseaseController?.onPhotosChanged(photos);
    }
  });

  const liveBtn = document.getElementById('liveLocBtn');
  liveBtn?.addEventListener('click', () => {
    detectAndPopulateLocation(
      {
        lat: document.getElementById('lat'),
        lng: document.getElementById('lng'),
        landmark: document.getElementById('location'),
        street: document.getElementById('street'),
        city: document.getElementById('city'),
        pincode: document.getElementById('pincode')
      },
      document.getElementById('locStatus'),
      liveBtn
    );
  });

  const treeForm = document.getElementById('treeForm');
  treeForm?.addEventListener('submit', e => {
    e.preventDefault();
    const trees = getTrees();
    const editId = document.getElementById('editId').value.trim();
    const treeId = document.getElementById('treeId').value.trim().toUpperCase();

    const checks = getAdminCheckedObservations();
    const obsDate = document.getElementById('obsDate').value || todayIso();
    const status = document.getElementById('status').value;
    const notes = document.getElementById('notes').value.trim();
    const photosForEntry = [...pendingAdminPhotos];
    const diseaseAnalysis = adminDiseaseController?.readAnalysis() || null;

    const targetIndex = trees.findIndex(
      t => t.id.toLowerCase() === (editId || treeId).toLowerCase()
    );

    const historyEntry = {
      date: obsDate,
      status,
      checks,
      notes,
      photo: photosForEntry[0] || '',
      photos: photosForEntry,
      diseaseAnalysis
    };

    if (targetIndex >= 0) {
      const existing = trees[targetIndex];
      existing.id = treeId;
      existing.name = document.getElementById('treeName').value.trim();
      existing.species = document.getElementById('species').value.trim();
      existing.location = document.getElementById('location').value.trim();
      existing.street = document.getElementById('street').value.trim();
      existing.city = document.getElementById('city').value.trim();
      existing.pincode = document.getElementById('pincode').value.trim();
      existing.lat = parseFloat(document.getElementById('lat').value) || null;
      existing.lng = parseFloat(document.getElementById('lng').value) || null;
      existing.status = status;
      existing.obsDate = obsDate;
      if (photosForEntry.length) {
        existing.photo = photosForEntry[0];
        existing.photos = [...(existing.photos || []), ...photosForEntry];
      }
      existing.expert = document.getElementById('expert').value.trim();
      existing.expertDate = document.getElementById('expertDate').value;
      existing.advice = document.getElementById('advice').value.trim();
      existing.reviewed = document.getElementById('reviewed').checked;
      existing.history = existing.history || [];
      existing.history.push(historyEntry);
    } else {
      trees.unshift({
        id: treeId,
        name: document.getElementById('treeName').value.trim(),
        species: document.getElementById('species').value.trim(),
        location: document.getElementById('location').value.trim(),
        street: document.getElementById('street').value.trim(),
        city: document.getElementById('city').value.trim(),
        pincode: document.getElementById('pincode').value.trim(),
        lat: parseFloat(document.getElementById('lat').value) || null,
        lng: parseFloat(document.getElementById('lng').value) || null,
        status,
        obsDate,
        photo: photosForEntry[0] || '',
        photos: photosForEntry,
        expert: document.getElementById('expert').value.trim(),
        expertDate: document.getElementById('expertDate').value,
        advice: document.getElementById('advice').value.trim(),
        reviewed: document.getElementById('reviewed').checked,
        history: [historyEntry]
      });
    }

    saveTrees(trees);
    resetAdminTreeForm();
    document.getElementById('formMessage').textContent = `✓ Saved dated inspection for ${treeId} (${obsDate}) with ${photosForEntry.length} photo(s).`;
    refreshAdminDashboard();
  });

  document.getElementById('resetFormBtn')?.addEventListener('click', resetAdminTreeForm);
  document.getElementById('adminSearch')?.addEventListener('input', renderAdminTrees);

  refreshAdminDashboard();
}

function resetAdminTreeForm() {
  const form = document.getElementById('treeForm');
  if (!form) return;
  form.reset();
  document.getElementById('editId').value = '';
  document.getElementById('formTitle').textContent = 'Register a tree';
  document.getElementById('saveBtn').textContent = 'Save Tree Record';
  document.getElementById('treeId').value = generateNextTreeId();
  document.getElementById('obsDate').value = todayIso();
  pendingAdminPhotos = [];
  adminPhotoUploader?.render();
  adminDiseaseController?.reset();
}

function loadTreeIntoAdminForm(treeId) {
  const tree = getTrees().find(t => t.id === treeId);
  if (!tree) return;

  document.getElementById('editId').value = tree.id;
  document.getElementById('formTitle').textContent = `Add Inspection / Update ${tree.name} (${tree.id})`;
  document.getElementById('saveBtn').textContent = 'Append Dated Inspection & Save';
  document.getElementById('treeName').value = tree.name || '';
  document.getElementById('treeId').value = tree.id || '';
  document.getElementById('species').value = tree.species || '';
  document.getElementById('location').value = tree.location || '';
  document.getElementById('street').value = tree.street || '';
  document.getElementById('city').value = tree.city || '';
  document.getElementById('pincode').value = tree.pincode || '';
  document.getElementById('lat').value = tree.lat ?? '';
  document.getElementById('lng').value = tree.lng ?? '';
  document.getElementById('obsDate').value = todayIso();
  document.getElementById('status').value = tree.status || 'Monitoring';
  document.getElementById('expert').value = tree.expert || '';
  document.getElementById('expertDate').value = tree.expertDate || '';
  document.getElementById('advice').value = tree.advice || '';
  document.getElementById('reviewed').checked = Boolean(tree.reviewed);
  pendingAdminPhotos = [];
  adminPhotoUploader?.render();
  adminDiseaseController?.reset();

  document.getElementById('manage')?.scrollIntoView({ behavior: 'smooth' });
}

function refreshAdminDashboard() {
  const trees = getTrees();
  renderStatsCards('adminStats', trees);
  renderInteractiveMap('adminTreeMap', trees);
  renderAdminTrees();
}

function renderAdminTrees() {
  const wrap = document.getElementById('adminTrees');
  if (!wrap) return;

  const q = (document.getElementById('adminSearch')?.value || '').trim().toLowerCase();
  const filtered = getTrees().filter(t => {
    const hay = `${t.id} ${t.name} ${t.species} ${t.location} ${t.street} ${t.city} ${t.pincode} ${t.status}`.toLowerCase();
    return !q || hay.includes(q);
  });

  if (!filtered.length) {
    wrap.innerHTML = '<div class="empty-state">No tree records match your search query.</div>';
    return;
  }

  const rows = filtered
    .map(tree => {
      const loc = [tree.location, tree.city, tree.pincode].filter(Boolean).join(', ');
      const visitCount = (tree.history || []).length;
      const photoCount = getAllTreePhotos(tree).length;
      return `
        <tr>
          <td><b>${escapeHtml(tree.id)}</b></td>
          <td>
            <b>${escapeHtml(tree.name)}</b><br>
            <small class="muted">${escapeHtml(tree.species || 'Unidentified')}</small>
          </td>
          <td>${escapeHtml(loc || '—')}</td>
          <td><span class="status ${getStatusClass(tree.status)}">${escapeHtml(tree.status)}</span></td>
          <td>
            <b>${escapeHtml(tree.obsDate || '—')}</b><br>
            <small class="muted">${visitCount} visit${visitCount === 1 ? '' : 's'} • ${photoCount} photo${photoCount === 1 ? '' : 's'}</small>
          </td>
          <td>
            <div class="table-actions">
              <button type="button" class="text-btn act-view" data-id="${escapeHtml(tree.id)}">History</button>
              <button type="button" class="text-btn act-qr" data-id="${escapeHtml(tree.id)}">Generate QR</button>
              <button type="button" class="text-btn act-edit" data-id="${escapeHtml(tree.id)}">+ Inspect / Edit</button>
              <button type="button" class="text-btn danger act-del" data-id="${escapeHtml(tree.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  wrap.innerHTML = `
    <table class="records-table">
      <thead>
        <tr>
          <th>Tree ID</th>
          <th>Specimen</th>
          <th>Site &amp; Pincode</th>
          <th>Current Status</th>
          <th>Latest Visit &amp; Logs</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  wrap.querySelectorAll('.act-view').forEach(btn =>
    btn.addEventListener('click', () => openTreeModal(btn.dataset.id))
  );
  wrap.querySelectorAll('.act-qr').forEach(btn =>
    btn.addEventListener('click', () => openQrGeneratorModal(btn.dataset.id))
  );
  wrap.querySelectorAll('.act-edit').forEach(btn =>
    btn.addEventListener('click', () => loadTreeIntoAdminForm(btn.dataset.id))
  );
  wrap.querySelectorAll('.act-del').forEach(btn =>
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      saveTrees(getTrees().filter(t => t.id !== id));
      refreshAdminDashboard();
    })
  );
}

function renderPendingAdminRequests() {
  const panel = document.getElementById('accessPanel');
  const container = document.getElementById('adminRequests');
  if (!panel || !container) return;

  const requests = readStore(STORAGE_KEYS.REQUESTS, []);
  if (!requests.length) {
    panel.classList.add('hidden');
    return;
  }

  panel.classList.remove('hidden');
  container.innerHTML = requests
    .map(
      req => `
      <div class="request-row">
        <div>
          <b>${escapeHtml(req.name)}</b> (${escapeHtml(req.email)})
          <p class="muted">Requested on ${escapeHtml(req.date)}</p>
        </div>
        <div class="table-actions">
          <button type="button" class="btn btn-primary btn-sm req-approve" data-req-id="${escapeHtml(req.id)}">Approve</button>
          <button type="button" class="btn btn-danger btn-sm req-reject" data-req-id="${escapeHtml(req.id)}">Reject</button>
        </div>
      </div>
    `
    )
    .join('');

  container.querySelectorAll('.req-approve').forEach(btn => {
    btn.addEventListener('click', () => {
      const reqId = btn.dataset.reqId;
      const allReqs = readStore(STORAGE_KEYS.REQUESTS, []);
      const target = allReqs.find(r => r.id === reqId);
      if (target) {
        const admins = readStore(STORAGE_KEYS.ADMINS, DEFAULT_ADMINS);
        admins.push({ name: target.name, email: target.email, password: target.password, isSuper: false });
        writeStore(STORAGE_KEYS.ADMINS, admins);
        writeStore(STORAGE_KEYS.REQUESTS, allReqs.filter(r => r.id !== reqId));
        renderPendingAdminRequests();
      }
    });
  });

  container.querySelectorAll('.req-reject').forEach(btn => {
    btn.addEventListener('click', () => {
      const reqId = btn.dataset.reqId;
      const allReqs = readStore(STORAGE_KEYS.REQUESTS, []);
      writeStore(STORAGE_KEYS.REQUESTS, allReqs.filter(r => r.id !== reqId));
      renderPendingAdminRequests();
    });
  });
}