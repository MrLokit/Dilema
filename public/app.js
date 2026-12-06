import { ACM_HINTS, ACM_PRINCIPLES } from './acm.js';

const app = document.getElementById('app');
const headerCount = document.getElementById('header-count');
const fileInput = document.getElementById('file-input');
const toastRegion = document.getElementById('toast-region');

const ACM_ID_SET = new Set(Object.keys(ACM_PRINCIPLES));
const DILEMMA_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const MAX_IMPORT_BYTES = 1024 * 1024;
const numberFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});

const ICONS = {
  arrowUpRight:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrowRight:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrowLeft:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13.5 8h-11M7 3.5 2.5 8 7 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrowUp:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 12.5V3.5M4 7.5 8 3.5l4 4M3 13.5h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  reset:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.46-3.54M13 2.75V6H9.75" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  undo:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.5 3 3 6.5 6.5 10M3.25 6.5H9.5a4 4 0 0 1 0 8H7.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  edit:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M11.9 2.9a1.5 1.5 0 0 1 2.1 0l.1.1a1.5 1.5 0 0 1 0 2.1l-7.7 7.7L3 13.9l1.1-3.4 7.8-7.6Z" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><path d="m10.4 4.4 2.1 2.1" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  trash:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8.2c.1.8.7 1.3 1.5 1.3h2.8c.8 0 1.4-.5 1.5-1.3l.6-8.2M6.8 7v4.5M9.2 7v4.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  log:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 3.25h9v9.5h-9zM6 6h4M6 8.5h4M6 11h2.25" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  play:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5 3.1 12.6 8 5 12.9V3.1Z" fill="currentColor"/></svg>',
  pause:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="4.1" y="3" width="2.5" height="10" rx="0.8" fill="currentColor"/><rect x="9.4" y="3" width="2.5" height="10" rx="0.8" fill="currentColor"/></svg>',
  stop:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="4" y="4" width="8" height="8" rx="1.2" fill="currentColor"/></svg>',
  link:
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.7 9.3a3.1 3.1 0 0 0 4.4 0l2-2a3.1 3.1 0 0 0-4.4-4.4l-1 1M9.3 6.7a3.1 3.1 0 0 0-4.4 0l-2 2a3.1 3.1 0 0 0 4.4 4.4l1-1" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

let libraryCache = [];
let currentView = null;
let routeToken = 0;
let importInProgress = false;
let contextMenuCleanup = null;

function dilemmaPath(id) {
  return `/dilemma/${encodeURIComponent(id)}`;
}

function compareAcmIds(a, b) {
  return a.localeCompare(b, 'en', { numeric: true });
}

function chunkNarrationText(text, maxLength = 180) {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return [];

  const sentences =
    clean.match(/[^.!?]+[.!?]+(?:["')\]]+)?|[^.!?]+$/g) || [clean];
  const chunks = [];
  let buffer = '';

  const flush = () => {
    if (buffer) {
      chunks.push(buffer);
      buffer = '';
    }
  };

  sentences.forEach((rawSentence) => {
    const sentence = rawSentence.trim();
    if (!sentence) return;

    if (sentence.length > maxLength) {
      flush();
      let piece = '';
      sentence.split(' ').forEach((word) => {
        const next = piece ? `${piece} ${word}` : word;
        if (next.length > maxLength && piece) {
          chunks.push(piece);
          piece = word;
        } else {
          piece = next;
        }
      });
      if (piece) chunks.push(piece);
      return;
    }

    const next = buffer ? `${buffer} ${sentence}` : sentence;
    if (next.length > maxLength && buffer) {
      flush();
      buffer = sentence;
    } else {
      buffer = next;
    }
  });

  flush();
  return chunks;
}

function narrationSegmentsForNode(node) {
  if (!node || typeof node !== 'object') return [];

  const segments = [];

  if (node.type === 'ending') {
    [node.title, node.text, node.summary].forEach((part) => {
      if (typeof part === 'string' && part.trim()) segments.push(part.trim());
    });
  } else {
    if (typeof node.text === 'string' && node.text.trim()) {
      segments.push(node.text.trim());
    }
    const choices = Array.isArray(node.choices) ? node.choices : [];
    choices.forEach((choice, index) => {
      if (choice && typeof choice.text === 'string' && choice.text.trim()) {
        segments.push(`Choice ${choiceLetter(index)}: ${choice.text.trim()}`);
      }
    });
  }

  return segments.flatMap((segment) => chunkNarrationText(segment));
}

const speechNarration = (() => {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;
  const pauseSupported =
    supported &&
    typeof window.speechSynthesis.pause === 'function' &&
    typeof window.speechSynthesis.resume === 'function';

  let panel = null;
  let state = supported ? 'idle' : 'unsupported';
  let script = [];
  let token = 0;
  let utterances = [];
  let startTimer = null;
  let englishVoice = null;

  function refreshVoices() {
    if (!supported) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      englishVoice =
        voices.find((voice) => voice.lang === 'en-US' && voice.localService) ||
        voices.find((voice) => voice.lang === 'en-US') ||
        voices.find((voice) => /^en[-_]/i.test(voice.lang)) ||
        null;
    } catch {
      englishVoice = null;
    }
    updatePanel();
  }

  function updatePanel() {
    if (!panel) return;
    panel({
      supported,
      pauseSupported,
      state,
      hasScript: script.length > 0
    });
  }

  function setState(next) {
    state = next;
    updatePanel();
  }

  function cancelSpeech() {
    token += 1;
    window.clearTimeout(startTimer);
    startTimer = null;
    utterances = [];
    if (supported) {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    }
  }

  function finish(tokenId) {
    if (tokenId !== token) return;
    utterances = [];
    setState('finished');
  }

  function playScript() {
    if (!supported) {
      setState('unsupported');
      return;
    }

    if (script.length === 0) {
      setState('idle');
      return;
    }

    cancelSpeech();
    const tokenId = token;
    setState('playing');

    // Cancelling and speaking in the same task can be ignored by some browsers.
    startTimer = window.setTimeout(() => {
      startTimer = null;
      if (tokenId !== token) return;

      const segments = [...script];
      let completed = 0;

      utterances = segments.map((segment, index) => {
        const utterance = new window.SpeechSynthesisUtterance(segment);
        utterance.lang = 'en-US';
        utterance.rate = 1;
        utterance.pitch = 1;
        if (englishVoice) utterance.voice = englishVoice;

        const settle = () => {
          if (tokenId !== token) return;
          completed += 1;
          if (completed >= segments.length) finish(tokenId);
        };

        utterance.onend = settle;
        utterance.onerror = (event) => {
          if (tokenId !== token) return;
          if (event.error === 'canceled' || event.error === 'interrupted') return;
          settle();
        };

        return utterance;
      });

      utterances.forEach((utterance) => {
        window.speechSynthesis.speak(utterance);
      });
    }, 40);
  }

  if (supported) {
    refreshVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    } else {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
    window.addEventListener('pagehide', () => {
      window.speechSynthesis.cancel();
    });
  }

  return {
    attach(nextPanel) {
      panel = nextPanel;
      updatePanel();
    },
    detach() {
      panel = null;
    },
    narrate(segments) {
      script = segments.filter((segment) => typeof segment === 'string' && segment.trim());
      if (!supported) {
        setState('unsupported');
        return;
      }
      if (script.length === 0) {
        cancelSpeech();
        setState('idle');
        return;
      }
      playScript();
    },
    prepare(segments) {
      cancelSpeech();
      script = segments.filter((segment) => typeof segment === 'string' && segment.trim());
      setState(supported ? 'idle' : 'unsupported');
    },
    replay() {
      if (!supported) return;
      playScript();
    },
    stop() {
      cancelSpeech();
      setState(supported ? 'idle' : 'unsupported');
    },
    pause() {
      if (!pauseSupported || state !== 'playing') return;
      window.speechSynthesis.pause();
      setState('paused');
    },
    resume() {
      if (!pauseSupported || state !== 'paused') return;
      window.speechSynthesis.resume();
      setState('playing');
    },
    togglePause() {
      if (state === 'paused') this.resume();
      else if (state === 'playing') this.pause();
    },
    clear() {
      cancelSpeech();
      script = [];
      setState(supported ? 'idle' : 'unsupported');
    }
  };
})();

function stopNarration() {
  speechNarration.detach();
  speechNarration.clear();
}

function readLegacyHashDilemmaId() {
  const hash = window.location.hash;
  if (!hash.startsWith('#/dilemma/')) return null;

  const encoded = hash.slice('#/dilemma/'.length);
  if (!encoded) return null;

  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

function parseRoute() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';

  if (path === '/') return { name: 'home' };

  const match = path.match(/^\/dilemma\/([^/]+)$/);
  if (match) {
    try {
      return { name: 'detail', id: decodeURIComponent(match[1]) };
    } catch {
      return { name: 'home' };
    }
  }

  const legacyId = readLegacyHashDilemmaId();
  if (legacyId) return { name: 'detail', id: legacyId };

  return { name: 'home' };
}

function navigateTo(path) {
  closeContextMenu();

  if (window.location.pathname + window.location.search === path) return;

  window.history.pushState({}, '', path);
  handleRoute({ focus: true });
}

function handleRouteLinkClick(event) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const target = event.target instanceof Element ? event.target : null;
  const link = target?.closest('a[data-route-link]');
  if (!link) return;

  const destination = new URL(link.getAttribute('href'), window.location.origin);
  if (destination.origin !== window.location.origin) return;

  event.preventDefault();
  navigateTo(`${destination.pathname}${destination.search}`);
}

function el(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function icon(name, className = '') {
  const node = el('span', className);
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = ICONS[name];
  return node;
}

function setHeaderCount(text) {
  headerCount.textContent = text;
}

function countLabel(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function formatNumber(value) {
  return numberFormatter.format(value);
}

function formatSigned(value) {
  return `${value > 0 ? '+' : ''}${formatNumber(value)}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function percentFor(value, scale) {
  return ((clamp(value, scale.min, scale.max) - scale.min) / (scale.max - scale.min)) * 100;
}

async function handleRoute({ focus = true, resetScroll = true } = {}) {
  const token = ++routeToken;
  const route = parseRoute();

  stopNarration();

  if (resetScroll) {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }

  if (route.name === 'detail') {
    await loadDetail(route.id, token);
  } else {
    await loadHome(token);
  }

  if (focus && token === routeToken) {
    app.focus({ preventScroll: true });
  }
}

async function requestJson(url, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch {
    throw new Error('Could not reach the server. Check that it is running and try again.');
  }

  const contentType = response.headers.get('content-type') || '';
  let payload = null;

  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else {
    try {
      const text = await response.text();
      if (text) payload = { error: text };
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const error = new Error(payload?.error || `The server returned status ${response.status}.`);
    error.status = response.status;
    error.details = payload?.details ?? null;
    throw error;
  }

  if (!payload) {
    throw new Error('The server returned an unexpected response.');
  }

  return payload;
}

async function loadHome(token) {
  currentView = 'loading';
  setHeaderCount('Library');
  document.title = 'Ethical Dilemmas';
  renderLoading('Opening the library…');

  try {
    const payload = await requestJson('/api/dilemmas');
    if (token !== routeToken) return;

    const dilemmas = Array.isArray(payload?.dilemmas)
      ? payload.dilemmas.filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            typeof item.title === 'string' &&
            item.id.length > 0
        )
      : [];

    libraryCache = dilemmas;
    renderHome(dilemmas, { animate: true });
  } catch (error) {
    if (token !== routeToken) return;
    renderHomeError(error);
  }
}

function renderLoading(message) {
  const state = el('div', 'page-state');
  state.setAttribute('role', 'status');
  state.setAttribute('aria-live', 'polite');
  const loader = el('span', 'loader');
  loader.setAttribute('aria-hidden', 'true');
  state.append(loader, el('p', 'state-message', message));
  app.replaceChildren(state);
}

function renderHome(dilemmas, { newId = null, animate = true } = {}) {
  currentView = 'home';
  document.title = 'Ethical Dilemmas';
  setHeaderCount(countLabel(dilemmas.length, 'dilemma'));

  libraryCache = dilemmas;
  const home = el('div', 'home');
  if (animate) home.classList.add('view-enter');

  const hero = el('section', 'hero');
  const heroMain = el('div', 'hero-main');
  const eyebrow = el('p', 'eyebrow');
  eyebrow.append(el('span', 'eyebrow-mark'), document.createTextNode('A field guide to hard choices'));

  const title = el('h1', 'hero-title');
  title.append(document.createTextNode('Every choice'));
  title.append(document.createElement('br'));
  title.append(el('em', '', 'has a cost.'));

  heroMain.append(eyebrow, title);

  const heroSide = el('div', 'hero-side');
  heroSide.append(
    el(
      'p',
      'hero-description',
      'Step into a dilemma, make a decision, and watch your principles move. Every choice is measured against the ACM Code of Ethics.'
    )
  );

  const stat = el('div', 'hero-stat');
  stat.append(
    el('span', 'hero-stat-number', String(dilemmas.length).padStart(2, '0')),
    el(
      'span',
      'hero-stat-label',
      dilemmas.length === 1 ? 'dilemma in the library' : 'dilemmas in the library'
    )
  );
  heroSide.append(stat);
  hero.append(heroMain, heroSide);

  const library = el('section', 'library');
  library.setAttribute('aria-labelledby', 'library-title');

  const sectionHeading = el('div', 'section-heading');
  const sectionTitle = el('h2', '', 'Library');
  sectionTitle.id = 'library-title';
  sectionHeading.append(
    sectionTitle,
    el('span', 'section-rule'),
    el('span', 'section-note', 'Select a case to begin')
  );

  const grid = el('div', 'dilemma-grid');
  grid.append(createAddCard());

  dilemmas.forEach((dilemma) => {
    grid.append(createDilemmaCard(dilemma, dilemma.id === newId));
  });

  library.append(sectionHeading, grid);
  home.append(hero, library);
  app.replaceChildren(home);
}

function createAddCard() {
  const button = el('button', 'add-card');
  button.type = 'button';
  button.id = 'add-card';

  const top = el('span', 'add-card-top');
  const plus = el('span', 'add-plus', '+');
  plus.setAttribute('aria-hidden', 'true');
  const uploadIcon = icon('arrowUp', 'add-icon');
  top.append(plus, uploadIcon);

  const bottom = el('span', 'add-card-bottom');
  bottom.append(
    el('span', 'add-label', 'Import a dilemma'),
    el('span', 'add-hint', '.json file')
  );

  button.append(top, bottom);
  button.addEventListener('click', () => {
    if (!importInProgress) fileInput.click();
  });

  return button;
}

function createDilemmaCard(dilemma, isNew) {
  const card = el('a', `dilemma-card${isNew ? ' is-new' : ''}`);
  card.href = dilemmaPath(dilemma.id);
  card.dataset.id = dilemma.id;
  card.setAttribute('data-route-link', '');

  const top = el('span', 'card-top');
  const mark = el('span', 'card-mark');
  mark.setAttribute('aria-hidden', 'true');
  const arrow = icon('arrowUpRight', 'card-arrow');
  top.append(mark, arrow);

  card.append(top, el('span', 'card-title', dilemma.title));

  card.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    const rect = card.getBoundingClientRect();
    showDilemmaContextMenu(
      dilemma,
      event.clientX || rect.left + 24,
      event.clientY || rect.top + 24,
      card
    );
  });

  card.addEventListener('keydown', (event) => {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) {
      return;
    }
    event.preventDefault();
    const rect = card.getBoundingClientRect();
    showDilemmaContextMenu(dilemma, rect.left + 24, rect.top + 24, card);
  });

  return card;
}

function closeContextMenu() {
  if (contextMenuCleanup) contextMenuCleanup();
}

function showDilemmaContextMenu(dilemma, x, y, trigger) {
  closeContextMenu();

  const menu = el('div', 'context-menu');
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', `Actions for ${dilemma.title}`);

  const editItem = el('button', 'context-menu-item');
  editItem.type = 'button';
  editItem.setAttribute('role', 'menuitem');
  editItem.append(icon('edit', 'context-menu-icon'), el('span', '', 'Edit'));

  const deleteItem = el('button', 'context-menu-item context-menu-item--danger');
  deleteItem.type = 'button';
  deleteItem.setAttribute('role', 'menuitem');
  deleteItem.append(icon('trash', 'context-menu-icon'), el('span', '', 'Delete'));

  menu.append(editItem, deleteItem);

  let closed = false;
  const close = ({ restoreFocus = false } = {}) => {
    if (closed) return;
    closed = true;
    document.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('scroll', onViewportChange, true);
    window.removeEventListener('resize', onViewportChange);
    document.removeEventListener('keydown', onKeyDown, true);
    menu.remove();
    contextMenuCleanup = null;
    if (restoreFocus && trigger?.isConnected) {
      trigger.focus({ preventScroll: true });
    }
  };

  const onPointerDown = (event) => {
    if (!menu.contains(event.target)) close();
  };
  const onViewportChange = () => close();
  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close({ restoreFocus: true });
    }
  };

  editItem.addEventListener('click', () => {
    close();
    openEditDilemma(dilemma.id);
  });

  deleteItem.addEventListener('click', () => {
    close();
    openDeleteDilemma(dilemma);
  });

  menu.addEventListener('contextmenu', (event) => event.preventDefault());

  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
  document.body.append(menu);

  const maxLeft = Math.max(8, window.innerWidth - menu.offsetWidth - 8);
  const maxTop = Math.max(8, window.innerHeight - menu.offsetHeight - 8);
  menu.style.left = `${Math.max(8, Math.min(x, maxLeft))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, maxTop))}px`;

  document.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('scroll', onViewportChange, true);
  window.addEventListener('resize', onViewportChange);
  document.addEventListener('keydown', onKeyDown, true);

  contextMenuCleanup = () => close();
  editItem.focus({ preventScroll: true });
}

function formatMutationError(error) {
  if (Array.isArray(error?.details) && error.details.length > 0) {
    return error.details.join('\n');
  }
  if (typeof error?.details === 'string' && error.details.trim()) {
    return error.details;
  }
  return error?.message || 'Something went wrong.';
}

function mountDialog(dialog) {
  const returnFocus = document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null;
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    if (dialog.open) dialog.close();
    dialog.remove();
    if (!document.querySelector('dialog[open]')) {
      document.body.classList.remove('modal-open');
    }
    if (returnFocus?.isConnected) {
      returnFocus.focus({ preventScroll: true });
    }
  };

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (dialog.dataset.busy === 'true') return;
    close();
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && dialog.dataset.busy !== 'true') {
      close();
    }
  });

  document.body.append(dialog);
  document.body.classList.add('modal-open');
  dialog.showModal();
  return close;
}

async function openEditDilemma(id) {
  closeContextMenu();
  speechNarration.stop();

  try {
    const payload = await requestJson(`/api/dilemmas/${encodeURIComponent(id)}`);
    const dilemma = payload?.dilemma;

    if (!dilemma) {
      throw new Error('The server returned an unexpected response.');
    }

    openEditDialog(dilemma);
  } catch (error) {
    showToast({
      type: 'error',
      title: 'Could not open editor',
      message: formatMutationError(error)
    });
  }
}

function openEditDialog(dilemma) {
  speechNarration.stop();

  const dialog = el('dialog', 'modal edit-modal');
  dialog.setAttribute('aria-labelledby', 'edit-dialog-title');

  const head = el('div', 'modal-head');
  const headCopy = el('div', 'modal-head-copy');
  const heading = el('h2', 'modal-title', `Edit “${dilemma.title}”`);
  heading.id = 'edit-dialog-title';
  headCopy.append(
    el('p', 'section-label', 'Edit dilemma'),
    heading,
    el('p', 'modal-id', `id: ${dilemma.id}`)
  );

  const closeButton = el('button', 'modal-close', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Close edit dialog');
  head.append(headCopy, closeButton);

  const body = el('div', 'modal-body');
  const hint = el(
    'p',
    'modal-hint',
    'Edit the full JSON below. The dilemma ID cannot be changed.'
  );
  const textarea = el('textarea', 'json-editor');
  textarea.value = JSON.stringify(dilemma, null, 2);
  textarea.spellcheck = false;
  textarea.setAttribute('wrap', 'off');
  textarea.setAttribute('aria-label', 'Dilemma JSON');

  body.append(hint, textarea);

  const footer = el('footer', 'modal-footer');
  const errorBox = el('p', 'modal-error');
  errorBox.hidden = true;
  errorBox.setAttribute('role', 'alert');

  const actions = el('div', 'modal-actions');
  const cancelButton = el('button', 'button', 'Cancel');
  cancelButton.type = 'button';
  const saveButton = el('button', 'button button--primary', 'Save');
  saveButton.type = 'button';
  actions.append(cancelButton, saveButton);
  footer.append(errorBox, actions);
  dialog.append(head, body, footer);

  const close = mountDialog(dialog);
  let saving = false;

  const setSaving = (next) => {
    saving = next;
    dialog.dataset.busy = String(next);
    saveButton.disabled = next;
    cancelButton.disabled = next;
    closeButton.disabled = next;
    saveButton.textContent = next ? 'Saving…' : 'Save';
  };

  const showError = (message) => {
    errorBox.textContent = message;
    errorBox.hidden = false;
  };

  cancelButton.addEventListener('click', close);
  closeButton.addEventListener('click', close);

  saveButton.addEventListener('click', async () => {
    if (saving) return;

    errorBox.hidden = true;
    errorBox.textContent = '';

    let parsed;
    try {
      parsed = JSON.parse(textarea.value);
    } catch (parseError) {
      showError(`The JSON is not valid. ${parseError.message}`);
      textarea.focus();
      return;
    }

    setSaving(true);

    try {
      const payload = await requestJson(
        `/api/dilemmas/${encodeURIComponent(dilemma.id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed)
        }
      );

      const saved = payload?.dilemma;
      if (!saved || typeof saved.id !== 'string' || typeof saved.title !== 'string') {
        throw new Error('The server returned an unexpected response.');
      }

      setSaving(false);
      close();

      libraryCache = libraryCache.map((item) =>
        item.id === saved.id ? { ...item, title: saved.title } : item
      );

      if (currentView === 'home' && parseRoute().name === 'home') {
        renderHome(libraryCache, { animate: false });
      }

      showToast({
        type: 'success',
        title: 'Dilemma updated',
        message: `“${saved.title}” has been saved.`
      });
    } catch (error) {
      setSaving(false);
      showError(formatMutationError(error));
      saveButton.focus();
    }
  });

  textarea.focus();
  textarea.setSelectionRange(0, 0);
  textarea.scrollTop = 0;
  textarea.scrollLeft = 0;
}

function openDeleteDilemma(dilemma) {
  closeContextMenu();
  speechNarration.stop();

  const dialog = el('dialog', 'modal confirm-modal');
  dialog.setAttribute('aria-labelledby', 'delete-dialog-title');
  dialog.setAttribute('aria-describedby', 'delete-dialog-message');

  const head = el('div', 'modal-head');
  const headCopy = el('div', 'modal-head-copy');
  const heading = el('h2', 'modal-title', 'Delete dilemma?');
  heading.id = 'delete-dialog-title';
  headCopy.append(el('p', 'section-label', 'Remove from library'), heading);
  head.append(headCopy);

  const body = el('div', 'modal-body confirm-body');
  const confirmMessage = el(
    'p',
    'confirm-message',
    'Are you sure you want to delete this dilemma? This cannot be undone.'
  );
  confirmMessage.id = 'delete-dialog-message';
  body.append(el('p', 'confirm-target', dilemma.title), confirmMessage);

  const footer = el('footer', 'modal-footer');
  const actions = el('div', 'modal-actions');
  const cancelButton = el('button', 'button', 'Cancel');
  cancelButton.type = 'button';
  const deleteButton = el('button', 'button button--danger', 'Delete');
  deleteButton.type = 'button';
  actions.append(cancelButton, deleteButton);
  footer.append(actions);
  dialog.append(head, body, footer);

  const close = mountDialog(dialog);
  let deleting = false;

  cancelButton.addEventListener('click', close);

  deleteButton.addEventListener('click', async () => {
    if (deleting) return;
    deleting = true;
    dialog.dataset.busy = 'true';
    deleteButton.disabled = true;
    cancelButton.disabled = true;
    deleteButton.textContent = 'Deleting…';

    try {
      const payload = await requestJson(
        `/api/dilemmas/${encodeURIComponent(dilemma.id)}`,
        { method: 'DELETE' }
      );

      if (!payload?.success) {
        throw new Error('The server returned an unexpected response.');
      }

      deleting = false;
      dialog.dataset.busy = 'false';
      close();

      libraryCache = libraryCache.filter((item) => item.id !== dilemma.id);

      if (currentView === 'home' && parseRoute().name === 'home') {
        renderHome(libraryCache, { animate: false });
      }

      showToast({
        type: 'success',
        title: 'Dilemma deleted',
        message: `“${dilemma.title}” was removed from the library.`
      });
    } catch (error) {
      deleting = false;
      dialog.dataset.busy = 'false';
      close();
      showToast({
        type: 'error',
        title: 'Delete failed',
        message: formatMutationError(error)
      });
    }
  });

  cancelButton.focus();
}

function renderHomeError(error) {
  currentView = 'error';
  document.title = 'Library unavailable · Ethical Dilemmas';
  setHeaderCount('Unavailable');

  const state = el('div', 'page-state page-state--error view-enter');
  state.append(
    el('p', 'state-kicker', 'Library unavailable'),
    el('h1', '', 'We couldn’t load the library.'),
    el('p', 'state-copy', error.message || 'Please try again in a moment.')
  );

  const retry = el('button', 'button button--primary', 'Try again');
  retry.type = 'button';
  retry.addEventListener('click', () => handleRoute({ focus: true }));
  state.append(retry);

  app.replaceChildren(state);
}

async function loadDetail(id, token) {
  currentView = 'loading';
  setHeaderCount('Case file');
  document.title = 'Opening case file · Ethical Dilemmas';
  renderLoading('Opening the case file…');

  try {
    const payload = await requestJson(`/api/dilemmas/${encodeURIComponent(id)}`);
    if (token !== routeToken) return;

    const dilemma = payload?.dilemma;
    if (!isRenderableDilemma(dilemma)) {
      throw new Error('The server returned an invalid dilemma.');
    }

    renderDetail(dilemma);
  } catch (error) {
    if (token !== routeToken) return;
    renderDetailError(error);
  }
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function isRenderableDilemma(dilemma) {
  if (
    !dilemma ||
    typeof dilemma !== 'object' ||
    typeof dilemma.id !== 'string' ||
    typeof dilemma.title !== 'string' ||
    typeof dilemma.startNodeId !== 'string' ||
    !dilemma.nodes ||
    typeof dilemma.nodes !== 'object' ||
    Array.isArray(dilemma.nodes) ||
    !Array.isArray(dilemma.scales) ||
    dilemma.scales.length === 0 ||
    !hasOwn(dilemma.nodes, dilemma.startNodeId)
  ) {
    return false;
  }

  const startNode = dilemma.nodes[dilemma.startNodeId];
  return (
    startNode &&
    typeof startNode === 'object' &&
    (startNode.type === 'scenario' || startNode.type === 'ending')
  );
}

function initialScaleValues(dilemma) {
  return Object.fromEntries(dilemma.scales.map((scale) => [scale.id, scale.initial]));
}

function collectAcmHints(dilemma) {
  const ids = new Set();

  Object.values(dilemma.nodes).forEach((node) => {
    if (!node || node.type !== 'scenario' || !Array.isArray(node.choices)) return;
    node.choices.forEach((choice) => {
      if (!Array.isArray(choice?.violations)) return;
      choice.violations.forEach((id) => {
        if (typeof id === 'string' && ACM_PRINCIPLES[id]) ids.add(id);
      });
    });
  });

  return [...ids].sort(compareAcmIds).map((id) => ({
    id,
    hint: ACM_HINTS[id] || `Review ACM principle ${id} before choosing.`
  }));
}

function createHintBox(hints) {
  const box = el('aside', 'hint-box');
  box.setAttribute('aria-labelledby', 'acm-hints-title');

  const heading = el('div', 'hint-heading');
  const mark = el('span', 'hint-mark', '!');
  mark.setAttribute('aria-hidden', 'true');
  const title = el('h2', 'hint-title', 'ACM pre-choice hints');
  title.id = 'acm-hints-title';
  heading.append(mark, title);

  const intro = el(
    'p',
    'hint-intro',
    'In this dilemma, you might violate the following ACM principles:'
  );

  const list = el('ul', 'hint-list');
  hints.forEach(({ id, hint }) => {
    const item = el('li', 'hint-item');
    item.append(
      el('span', 'hint-id', id),
      el('span', 'hint-text', hint)
    );
    list.append(item);
  });

  box.append(heading, intro, list);
  return box;
}

function createAudioPanel() {
  const panel = el('div', 'audio-panel');
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Narration controls');

  const meta = el('span', 'audio-meta');
  const status = el('span', 'audio-status', 'Ready');
  status.setAttribute('aria-live', 'polite');
  meta.append(el('span', 'audio-label', 'Audio'), status);

  const actions = el('div', 'audio-actions');

  const playButton = el('button', 'audio-button');
  playButton.type = 'button';
  playButton.append(icon('play'));
  playButton.setAttribute('aria-label', 'Play narration');
  playButton.title = 'Play narration';

  const pauseButton = el('button', 'audio-button');
  pauseButton.type = 'button';
  pauseButton.append(icon('pause'));
  pauseButton.setAttribute('aria-label', 'Pause narration');
  pauseButton.title = 'Pause narration';

  const stopButton = el('button', 'audio-button');
  stopButton.type = 'button';
  stopButton.append(icon('stop'));
  stopButton.setAttribute('aria-label', 'Stop narration');
  stopButton.title = 'Stop narration';

  playButton.addEventListener('click', () => speechNarration.replay());
  pauseButton.addEventListener('click', () => speechNarration.togglePause());
  stopButton.addEventListener('click', () => speechNarration.stop());

  actions.append(playButton, pauseButton, stopButton);
  panel.append(meta, actions);

  const statusLabels = {
    idle: 'Ready',
    playing: 'Reading aloud',
    paused: 'Paused',
    finished: 'Finished',
    unsupported: 'Not supported'
  };

  speechNarration.attach(({ supported, pauseSupported, state, hasScript }) => {
    panel.dataset.state = state;
    panel.dataset.supported = String(supported);
    status.textContent = statusLabels[state] || 'Ready';

    playButton.disabled = !supported || !hasScript;
    playButton.setAttribute(
      'aria-label',
      state === 'playing' ? 'Restart narration' : 'Play narration'
    );
    playButton.title = state === 'playing' ? 'Restart narration' : 'Play narration';

    const canPause =
      pauseSupported && (state === 'playing' || state === 'paused');
    pauseButton.disabled = !canPause;
    pauseButton.replaceChildren(icon(state === 'paused' ? 'play' : 'pause'));
    pauseButton.setAttribute(
      'aria-label',
      state === 'paused' ? 'Resume narration' : 'Pause narration'
    );
    pauseButton.title = state === 'paused' ? 'Resume narration' : 'Pause narration';

    stopButton.disabled = !supported || (state !== 'playing' && state !== 'paused');
  });

  return panel;
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    let timer = null;
    try {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise((resolve, reject) => {
          timer = window.setTimeout(
            () => reject(new Error('The clipboard request timed out.')),
            900
          );
        })
      ]);
      window.clearTimeout(timer);
      return;
    } catch {
      window.clearTimeout(timer);
      // Fall through to the legacy path.
    }
  }

  const field = el('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.top = '-1000px';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  field.remove();

  if (!copied) {
    throw new Error('Copying is not available in this browser.');
  }
}

async function copyCurrentDilemmaLink() {
  try {
    await copyTextToClipboard(window.location.href);
    showToast({
      type: 'success',
      title: 'Copied!',
      message: 'The link to this dilemma is on your clipboard.',
      duration: 2600
    });
  } catch {
    showToast({
      type: 'error',
      title: 'Could not copy link',
      message: 'Select the address bar and copy the URL manually.'
    });
  }
}

function createCopyLinkButton() {
  const button = el('button', 'reset-button copy-link-button');
  button.type = 'button';
  button.append(icon('link'), el('span', 'reset-label', 'Copy Link'));
  button.setAttribute('aria-label', 'Copy link to this dilemma');
  button.title = 'Copy link to this dilemma';
  button.addEventListener('click', copyCurrentDilemmaLink);
  return button;
}

function renderDetail(dilemma) {
  currentView = 'detail';
  document.title = `${dilemma.title} · Ethical Dilemmas`;
  setHeaderCount('Case file');

  const session = {
    currentNodeId: dilemma.startNodeId,
    values: initialScaleValues(dilemma),
    log: [],
    path: [],
    stack: []
  };

  const acmHints = collectAcmHints(dilemma);
  const detail = el('div', 'detail view-enter');

  const nav = el('div', 'detail-nav');
  const backLink = el('a', 'back-link');
  backLink.href = '/';
  backLink.setAttribute('data-route-link', '');
  backLink.append(icon('arrowLeft', 'back-icon'), document.createTextNode('All dilemmas'));

  const actions = el('div', 'detail-actions');
  const undoButton = el('button', 'reset-button undo-button');
  undoButton.type = 'button';
  undoButton.innerHTML = ICONS.undo;
  undoButton.append(el('span', 'reset-label', 'Undo last step'));
  undoButton.setAttribute('aria-label', 'Undo last step');
  undoButton.disabled = true;

  const restartButton = el('button', 'reset-button restart-button');
  restartButton.type = 'button';
  restartButton.innerHTML = ICONS.reset;
  restartButton.append(el('span', 'reset-label', 'Restart dilemma'));
  restartButton.setAttribute('aria-label', 'Restart dilemma');

  actions.append(undoButton, restartButton);
  nav.append(backLink, actions);

  const hero = el('header', 'detail-hero');
  const eyebrow = el('p', 'eyebrow');
  eyebrow.append(el('span', 'eyebrow-mark'), document.createTextNode('Case file'));
  const title = el('h1', 'detail-title', dilemma.title);

  const meta = el('div', 'detail-meta');
  meta.append(
    el('span', '', countLabel(dilemma.scales.length, 'scale')),
    el('span', '', countLabel(Object.keys(dilemma.nodes).length, 'node')),
    el('span', '', 'ACM Code of Ethics')
  );

  const tools = el('div', 'detail-tools');
  tools.append(createAudioPanel(), createCopyLinkButton());

  hero.append(eyebrow, title, meta, tools);

  const layout = el('div', 'detail-layout');
  const main = el('div', 'detail-main');

  if (typeof dilemma.backstory === 'string' && dilemma.backstory.trim()) {
    const backstory = el('section', 'prose-section');
    backstory.append(
      el('p', 'section-label', 'Backstory'),
      el('p', 'backstory', dilemma.backstory)
    );
    main.append(backstory);
  }

  const breadcrumb = el('nav', 'breadcrumb');
  breadcrumb.setAttribute('aria-label', 'Dilemma path');

  const nodeView = el('div', 'node-view-host');
  const feedback = el('p', 'choice-feedback');
  feedback.id = 'choice-feedback';
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-live', 'polite');

  main.append(breadcrumb, nodeView, feedback);

  const scaleRefs = new Map();
  const scaleList = el('div', 'scale-list');
  dilemma.scales.forEach((scale) => {
    scaleList.append(createScaleRow(scale, session, scaleRefs));
  });

  const logList = el('div', 'log-list');
  const logEmpty = el('div', 'log-empty');
  logEmpty.append(
    icon('log', 'empty-icon'),
    el('p', 'empty-title', 'No decisions yet'),
    el('p', 'empty-copy', 'Choose an option to see which ACM principles you cross.')
  );
  logEmpty.id = 'log-empty';

  const logScroll = el('div', 'log-scroll');
  logScroll.id = 'log-scroll';
  logScroll.append(logEmpty, logList);

  const logCount = el('span', 'log-count', countLabel(session.log.length, 'decision'));
  logCount.id = 'log-count';

  const aside = el('aside', 'detail-aside');
  aside.setAttribute('aria-label', 'Decision feedback');

  const scalesPanel = el('section', 'panel scales-panel');
  const scalesHeading = el('div', 'panel-heading');
  scalesHeading.append(el('h2', '', 'Ethical scales'), el('span', 'panel-tag', 'Live'));
  scalesPanel.append(
    scalesHeading,
    el('p', 'panel-description', 'Each choice moves the balance.'),
    scaleList
  );

  const logPanel = el('section', 'panel log-panel');
  logPanel.id = 'decision-log';
  const logHeading = el('div', 'panel-heading');
  logHeading.append(el('h2', '', 'Decision log'), logCount);
  logPanel.append(logHeading, logScroll);

  aside.append(scalesPanel, logPanel);
  layout.append(main, aside);
  detail.append(nav, hero, layout);
  app.replaceChildren(detail);

  function updateUndoState() {
    undoButton.disabled = session.stack.length === 0;
  }

  function setFeedback(text) {
    feedback.textContent = text;
    feedback.classList.toggle('is-visible', Boolean(text));
  }

  function clearFeedback() {
    feedback.textContent = '';
    feedback.classList.remove('is-visible');
  }

  function currentNarrationSegments() {
    const node = hasOwn(dilemma.nodes, session.currentNodeId)
      ? dilemma.nodes[session.currentNodeId]
      : null;
    return narrationSegmentsForNode(node);
  }

  function narrateCurrentNode() {
    speechNarration.narrate(currentNarrationSegments());
  }

  function prepareCurrentNodeNarration() {
    speechNarration.prepare(currentNarrationSegments());
  }

  function renderBreadcrumb() {
    const parts = [];
    const start = el('button', 'breadcrumb-step', 'Start');
    start.type = 'button';
    start.addEventListener('click', () => rewindTo(-1));
    if (session.path.length === 0) start.setAttribute('aria-current', 'step');
    parts.push(start);

    session.path.forEach((step, index) => {
      const separator = el('span', 'breadcrumb-separator', '→');
      separator.setAttribute('aria-hidden', 'true');
      parts.push(separator);

      const button = el('button', 'breadcrumb-step', step.choiceText);
      button.type = 'button';
      button.title = step.choiceText;
      button.addEventListener('click', () => rewindTo(index));
      if (index === session.path.length - 1) {
        button.setAttribute('aria-current', 'step');
      }
      parts.push(button);
    });

    breadcrumb.replaceChildren(...parts);
  }

  function violationFrequency() {
    const counts = new Map();

    session.log.forEach((entry) => {
      (entry.violations || []).forEach((principleId) => {
        counts.set(principleId, (counts.get(principleId) || 0) + 1);
      });
    });

    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en', { numeric: true }))
      .map(([id, count]) => ({
        id,
        count,
        description: ACM_PRINCIPLES[id] || 'Principle description unavailable.'
      }));
  }

  function renderScenarioNode(node) {
    const section = el('section', 'scenario-node node-view view-enter');
    section.append(el('p', 'section-label', 'The scenario'));

    if (session.path.length === 0 && acmHints.length > 0) {
      section.append(createHintBox(acmHints));
    }

    section.append(el('p', 'scenario', node.text));

    const choicesSection = el('section', 'choices-section');
    const choicesHeading = el('div', 'choices-heading');
    const choicesTitleWrap = el('div');
    choicesTitleWrap.append(
      el('p', 'section-label', 'Your move'),
      el('h2', '', 'Make a choice')
    );
    choicesHeading.append(
      choicesTitleWrap,
      el('p', 'choices-note', 'Follow this branch. Every decision is recorded.')
    );

    const choiceList = el('div', 'choice-list');
    const choices = Array.isArray(node.choices) ? node.choices : [];

    choices.forEach((choice, index) => {
      const button = el('button', 'choice-button');
      button.type = 'button';
      button.append(
        el('span', 'choice-key', choiceLetter(index)),
        el('span', 'choice-text', choice.text),
        icon('arrowRight', 'choice-arrow')
      );
      button.addEventListener('click', () => choose(choice));
      choiceList.append(button);
    });

    choicesSection.append(choicesHeading, choiceList);
    section.append(choicesSection);
    return section;
  }

  function renderEndingNode(node) {
    const section = el('section', 'ending-view node-view view-enter');
    section.append(
      el('p', 'section-label', 'Ending'),
      el('h2', 'ending-title', node.title),
      el('p', 'ending-text', node.text)
    );

    const summary = el('div', 'ending-summary');
    summary.append(
      el('span', 'ending-summary-label', 'Ethical takeaway'),
      el('p', 'ending-summary-text', node.summary)
    );
    section.append(summary);

    const finalScales = el('section', 'final-scales');
    finalScales.append(el('p', 'section-label', 'Final scales'));
    const finalScaleGrid = el('div', 'final-scale-grid');

    dilemma.scales.forEach((scale) => {
      const item = el('div', 'final-scale');
      item.append(
        el('span', 'final-scale-label', scale.label),
        el(
          'span',
          'final-scale-value',
          formatNumber(clamp(session.values[scale.id], scale.min, scale.max))
        )
      );
      finalScaleGrid.append(item);
    });

    finalScales.append(finalScaleGrid);
    section.append(finalScales);

    const frequency = el('section', 'violation-frequency');
    frequency.append(el('p', 'section-label', 'Violations by frequency'));
    const frequencies = violationFrequency();

    if (frequencies.length === 0) {
      frequency.append(
        el('p', 'frequency-empty', 'No ACM principles were crossed on this path.')
      );
    } else {
      const list = el('ul', 'frequency-list');
      frequencies.forEach(({ id, count, description }) => {
        const item = el('li', 'frequency-item');
        item.append(
          el('span', 'frequency-id', id),
          el('span', 'frequency-description', description),
          el('span', 'frequency-count', `${count}×`)
        );
        list.append(item);
      });
      frequency.append(list);
    }

    section.append(frequency);

    const endingActions = el('div', 'ending-actions');
    const endingRestart = el('button', 'button button--primary', 'Restart dilemma');
    endingRestart.type = 'button';
    endingRestart.addEventListener('click', () => restartDilemma({ notify: true }));
    endingActions.append(endingRestart);
    section.append(endingActions);

    return section;
  }

  function renderNode() {
    const node = hasOwn(dilemma.nodes, session.currentNodeId)
      ? dilemma.nodes[session.currentNodeId]
      : null;

    if (!node) {
      const state = el('section', 'node-error view-enter');
      state.append(
        el('p', 'section-label', 'Missing node'),
        el(
          'p',
          'state-copy',
          'This branch points to a node that does not exist. Restart the dilemma to try another path.'
        )
      );
      nodeView.replaceChildren(state);
      return;
    }

    nodeView.replaceChildren(
      node.type === 'ending' ? renderEndingNode(node) : renderScenarioNode(node)
    );
  }

  function renderLog({ scrollToEnd = false } = {}) {
    logList.replaceChildren();
    session.log.forEach((entry, index) => {
      logList.append(createLogEntry(entry, index));
    });

    updateLogState({ logCount, logEmpty }, session.log.length);

    if (scrollToEnd) {
      requestAnimationFrame(() => {
        logScroll.scrollTop = logScroll.scrollHeight;
      });
    }
  }

  function updateAllScales() {
    dilemma.scales.forEach((scale) => {
      const value = clamp(session.values[scale.id], scale.min, scale.max);
      session.values[scale.id] = value;
      const rowRefs = scaleRefs.get(scale.id);
      if (rowRefs) {
        updateScaleRow(scale, value, rowRefs, 0, { showDelta: false });
      }
    });
  }

  function captureSnapshot() {
    return {
      nodeId: session.currentNodeId,
      scales: { ...session.values },
      log: [...session.log],
      path: [...session.path]
    };
  }

  function restoreSnapshot(snapshot) {
    session.currentNodeId = snapshot.nodeId;
    session.values = { ...snapshot.scales };
    session.log = [...snapshot.log];
    session.path = [...snapshot.path];
    updateAllScales();
    renderLog();
    renderBreadcrumb();
    renderNode();
    updateUndoState();
    clearFeedback();
    prepareCurrentNodeNarration();
  }

  function choose(choice) {
    session.stack.push(captureSnapshot());

    dilemma.scales.forEach((scale) => {
      const effect = typeof choice.effects?.[scale.id] === 'number' ? choice.effects[scale.id] : 0;
      if (!effect) return;

      const previous = session.values[scale.id];
      const next = clamp(previous + effect, scale.min, scale.max);
      const actualDelta = next - previous;
      session.values[scale.id] = next;

      const rowRefs = scaleRefs.get(scale.id);
      if (rowRefs) {
        updateScaleRow(scale, next, rowRefs, actualDelta);
      }
    });

    const entry = {
      nodeId: session.currentNodeId,
      choiceId: choice.id,
      choiceText: choice.text,
      violations: Array.isArray(choice.violations) ? [...choice.violations] : [],
      at: new Date()
    };

    session.log.push(entry);
    session.path.push({
      nodeId: session.currentNodeId,
      choiceId: choice.id,
      choiceText: choice.text,
      nextNodeId: choice.next
    });
    session.currentNodeId = choice.next;

    renderLog({ scrollToEnd: true });
    renderBreadcrumb();
    renderNode();
    updateUndoState();
    setChoiceFeedback(feedback, session.log.length, entry.violations.length);
    narrateCurrentNode();
  }

  function undoLastStep() {
    if (session.stack.length === 0) return;

    speechNarration.stop();
    const snapshot = session.stack.pop();
    restoreSnapshot(snapshot);
    setFeedback('Last step undone.');
  }

  function rewindTo(stepIndex) {
    if (stepIndex < -1 || stepIndex >= session.path.length) return;
    if (stepIndex === session.path.length - 1) return;

    speechNarration.stop();
    let snapshot;

    if (stepIndex === -1) {
      if (session.stack.length === 0) return;
      snapshot = session.stack[0];
      session.stack.length = 0;
    } else {
      const snapshotIndex = stepIndex + 1;
      if (snapshotIndex >= session.stack.length) return;
      snapshot = session.stack[snapshotIndex];
      session.stack.length = snapshotIndex;
    }

    restoreSnapshot(snapshot);
    setFeedback(stepIndex === -1 ? 'Back at the start.' : 'Returned to an earlier step.');
  }

  function restartDilemma({ notify = false } = {}) {
    speechNarration.stop();
    session.stack.length = 0;
    session.currentNodeId = dilemma.startNodeId;
    session.values = initialScaleValues(dilemma);
    session.log = [];
    session.path = [];

    updateAllScales();
    renderLog();
    logScroll.scrollTop = 0;
    renderBreadcrumb();
    renderNode();
    updateUndoState();
    clearFeedback();
    prepareCurrentNodeNarration();

    if (notify) {
      showToast({
        type: 'success',
        title: 'Dilemma restarted',
        message: 'The path and decision log are clear, and the scales are back to their starting values.',
        duration: 4000
      });
    }
  }

  renderLog();
  renderBreadcrumb();
  renderNode();
  updateUndoState();
  narrateCurrentNode();

  undoButton.addEventListener('click', undoLastStep);
  restartButton.addEventListener('click', () => restartDilemma({ notify: true }));
}

function choiceLetter(index) {
  return index < 26 ? String.fromCharCode(65 + index) : `#${index + 1}`;
}

function createScaleRow(scale, session, refsMap) {
  const value = clamp(session.values[scale.id], scale.min, scale.max);
  const initialPercent = percentFor(scale.initial, scale);
  const valuePercent = percentFor(value, scale);

  const row = el('div', 'scale-row');
  row.dataset.scaleId = scale.id;
  row.style.setProperty('--initial', `${initialPercent}%`);
  row.style.setProperty('--value', `${valuePercent}%`);

  const heading = el('div', 'scale-heading');
  const label = el('span', 'scale-label', scale.label);
  const reading = el('span', 'scale-reading');
  const delta = el('span', 'scale-delta');
  delta.setAttribute('aria-hidden', 'true');
  const valueOutput = el('span', 'scale-value', formatNumber(value));
  reading.append(delta, valueOutput);
  heading.append(label, reading);

  const track = el('div', 'scale-track');
  track.setAttribute('role', 'meter');
  track.setAttribute('aria-label', scale.label);
  track.setAttribute('aria-valuemin', String(scale.min));
  track.setAttribute('aria-valuemax', String(scale.max));
  track.setAttribute('aria-valuenow', String(value));
  track.setAttribute(
    'aria-valuetext',
    `${formatNumber(value)} out of ${formatNumber(scale.max)}`
  );

  const fill = el('span', 'scale-fill');
  fill.setAttribute('aria-hidden', 'true');
  fill.style.left = `${Math.min(initialPercent, valuePercent)}%`;
  fill.style.width = `${Math.abs(valuePercent - initialPercent)}%`;

  const initialMark = el('span', 'scale-initial');
  initialMark.setAttribute('aria-hidden', 'true');
  const thumb = el('span', 'scale-thumb');
  thumb.setAttribute('aria-hidden', 'true');
  track.append(fill, initialMark, thumb);

  const bounds = el('div', 'scale-bounds');
  bounds.append(
    el('span', '', formatNumber(scale.min)),
    el('span', '', formatNumber(scale.max))
  );

  row.append(heading, track, bounds);
  refsMap.set(scale.id, {
    row,
    track,
    fill,
    value: valueOutput,
    delta,
    initialPercent,
    deltaTimer: null,
    highlightTimer: null
  });

  return row;
}

function updateScaleRow(scale, nextValue, refs, delta, { showDelta = true } = {}) {
  const value = clamp(nextValue, scale.min, scale.max);
  const percent = percentFor(value, scale);
  const start = Math.min(refs.initialPercent, percent);
  const width = Math.abs(percent - refs.initialPercent);

  refs.row.style.setProperty('--value', `${percent}%`);
  refs.fill.style.left = `${start}%`;
  refs.fill.style.width = `${width}%`;
  refs.value.textContent = formatNumber(value);
  refs.track.setAttribute('aria-valuenow', String(value));
  refs.track.setAttribute(
    'aria-valuetext',
    `${formatNumber(value)} out of ${formatNumber(scale.max)}`
  );

  clearTimeout(refs.deltaTimer);
  clearTimeout(refs.highlightTimer);

  if (showDelta && delta !== 0) {
    refs.delta.textContent = formatSigned(delta);
    refs.delta.classList.add('is-visible');
    refs.row.classList.remove('is-changing');
    void refs.row.offsetWidth;
    refs.row.classList.add('is-changing');

    refs.deltaTimer = setTimeout(() => {
      refs.delta.classList.remove('is-visible');
    }, 2200);

    refs.highlightTimer = setTimeout(() => {
      refs.row.classList.remove('is-changing');
    }, 850);
  } else {
    refs.delta.classList.remove('is-visible');
    refs.delta.textContent = '';
    refs.row.classList.remove('is-changing');
  }
}

function createLogEntry(entry, index) {
  const article = el('article', 'log-entry');
  const meta = el('div', 'log-meta');
  const time = el('time', '', formatTime(entry.at));
  time.dateTime = entry.at instanceof Date ? entry.at.toISOString() : '';
  meta.append(
    el('span', 'log-number', `Decision ${String(index + 1).padStart(2, '0')}`),
    time
  );

  const choiceText = el('p', 'log-choice', entry.choiceText ?? entry.text ?? '');
  const heading = el('div', 'log-violations-heading');
  heading.append(
    el('span', '', 'ACM principles crossed'),
    el('span', '', String(entry.violations.length))
  );

  article.append(meta, choiceText, heading);

  if (entry.violations.length === 0) {
    article.append(el('p', 'no-violations', 'No ACM principles crossed.'));
  } else {
    const list = el('ul', 'violation-list');
    entry.violations.forEach((principleId) => {
      const item = el('li', 'violation');
      item.append(
        el('span', 'violation-id', principleId),
        el(
          'span',
          'violation-description',
          ACM_PRINCIPLES[principleId] || 'Principle description unavailable.'
        )
      );
      list.append(item);
    });
    article.append(list);
  }

  return article;
}

function updateLogState(refs, count) {
  refs.logCount.textContent = countLabel(count, 'decision');
  refs.logEmpty.hidden = count > 0;
}

function setChoiceFeedback(feedback, decisionNumber, violationCount) {
  const principleText =
    violationCount === 0
      ? 'no ACM principles crossed'
      : `${violationCount} ACM ${violationCount === 1 ? 'principle' : 'principles'} crossed`;

  feedback.textContent = `Decision ${String(decisionNumber).padStart(2, '0')} recorded — ${principleText}.`;
  feedback.classList.add('is-visible');
}

function formatTime(date) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return '—';
  return timeFormatter.format(value);
}

function renderDetailError(error) {
  currentView = 'error';
  document.title = 'Case file unavailable · Ethical Dilemmas';
  setHeaderCount('Case file');

  const state = el('div', 'page-state page-state--error view-enter');
  state.append(
    el('p', 'state-kicker', 'Case file unavailable'),
    el('h1', '', 'This dilemma could not be opened.'),
    el(
      'p',
      'state-copy',
      error.status === 404
        ? 'No dilemma with that ID exists in the library. It may have been removed.'
        : error.message || 'Please return to the library and try again.'
    )
  );

  const back = el('a', 'button', 'Back to library');
  back.href = '/';
  back.setAttribute('data-route-link', '');
  state.append(back);
  app.replaceChildren(state);
}

function showToast({ type = 'success', title, message = '', details = [], duration }) {
  const toast = el('div', `toast toast--${type}`);
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const toastIcon = el('span', 'toast-icon', type === 'error' ? '!' : '✓');
  toastIcon.setAttribute('aria-hidden', 'true');

  const content = el('div', 'toast-content');
  content.append(el('p', 'toast-title', title));
  if (message) content.append(el('p', 'toast-message', message));

  if (Array.isArray(details) && details.length > 0) {
    const list = el('ul', 'toast-details');
    details.forEach((detail) => list.append(el('li', '', detail)));
    content.append(list);
  }

  const close = el('button', 'toast-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Dismiss notification');

  toast.append(toastIcon, content, close);
  toastRegion.append(toast);

  while (toastRegion.children.length > 3) {
    toastRegion.firstElementChild.remove();
  }

  const dismiss = () => {
    if (!toast.isConnected) return;
    toast.classList.add('is-leaving');
    window.setTimeout(() => toast.remove(), 220);
  };

  close.addEventListener('click', dismiss);
  window.setTimeout(dismiss, duration ?? (type === 'error' ? 9000 : 5000));
}

class ImportError extends Error {
  constructor(issues) {
    super(issues[0] || 'The file could not be imported.');
    this.name = 'ImportError';
    this.issues = issues;
  }
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.onabort = () => reject(new Error('Reading the file was cancelled.'));
    reader.readAsText(file);
  });
}

function validateScalePayload(rawScales, issues) {
  const scaleIds = new Set();

  if (!Array.isArray(rawScales) || rawScales.length === 0) {
    issues.push('The "scales" field must be a non-empty array.');
    return scaleIds;
  }

  rawScales.forEach((scale, index) => {
    const prefix = `scales[${index}]`;

    if (!scale || typeof scale !== 'object' || Array.isArray(scale)) {
      issues.push(`${prefix} must be an object.`);
      return;
    }

    const scaleId = typeof scale.id === 'string' ? scale.id.trim() : '';
    if (!scaleId) {
      issues.push(`${prefix}.id is required.`);
    } else if (scaleId.length > 100) {
      issues.push(`${prefix}.id must be 100 characters or fewer.`);
    } else if (scaleIds.has(scaleId)) {
      issues.push(`The scale id "${scaleId}" is used more than once.`);
    } else {
      scaleIds.add(scaleId);
    }

    if (typeof scale.label !== 'string' || !scale.label.trim()) {
      issues.push(`${prefix}.label is required.`);
    }

    if (typeof scale.min !== 'number' || !Number.isFinite(scale.min)) {
      issues.push(`${prefix}.min must be a number.`);
    }
    if (typeof scale.max !== 'number' || !Number.isFinite(scale.max)) {
      issues.push(`${prefix}.max must be a number.`);
    }
    if (typeof scale.initial !== 'number' || !Number.isFinite(scale.initial)) {
      issues.push(`${prefix}.initial must be a number.`);
    }

    if (
      typeof scale.min === 'number' &&
      Number.isFinite(scale.min) &&
      typeof scale.max === 'number' &&
      Number.isFinite(scale.max) &&
      scale.min >= scale.max
    ) {
      issues.push(`${prefix}.min must be less than ${prefix}.max.`);
    }

    if (
      typeof scale.initial === 'number' &&
      Number.isFinite(scale.initial) &&
      typeof scale.min === 'number' &&
      Number.isFinite(scale.min) &&
      typeof scale.max === 'number' &&
      Number.isFinite(scale.max) &&
      (scale.initial < scale.min || scale.initial > scale.max)
    ) {
      issues.push(`${prefix}.initial must be between its min and max values.`);
    }
  });

  return scaleIds;
}

function validateChoicePayload(choice, prefix, scaleIds, seenChoiceIds, issues) {
  if (!choice || typeof choice !== 'object' || Array.isArray(choice)) {
    issues.push(`${prefix} must be an object.`);
    return;
  }

  const choiceId = typeof choice.id === 'string' ? choice.id.trim() : '';
  if (!choiceId) {
    issues.push(`${prefix}.id is required.`);
  } else if (choiceId.length > 100) {
    issues.push(`${prefix}.id must be 100 characters or fewer.`);
  } else if (seenChoiceIds.has(choiceId)) {
    issues.push(`The choice id "${choiceId}" is used more than once.`);
  } else {
    seenChoiceIds.add(choiceId);
  }

  if (typeof choice.text !== 'string' || !choice.text.trim()) {
    issues.push(`${prefix}.text is required.`);
  }

  if (!choice.effects || typeof choice.effects !== 'object' || Array.isArray(choice.effects)) {
    issues.push(`${prefix}.effects must be an object.`);
  } else {
    Object.entries(choice.effects).forEach(([scaleId, effect]) => {
      if (!scaleIds.has(scaleId)) {
        issues.push(`${prefix}.effects refers to an unknown scale "${scaleId}".`);
      }
      if (typeof effect !== 'number' || !Number.isFinite(effect)) {
        issues.push(`${prefix}.effects.${scaleId} must be a number.`);
      }
    });
  }

  if (!Array.isArray(choice.violations)) {
    issues.push(`${prefix}.violations must be an array of ACM principle IDs.`);
  } else {
    choice.violations.forEach((violation) => {
      if (typeof violation !== 'string') {
        issues.push(`${prefix}.violations must contain only strings.`);
      } else if (!ACM_ID_SET.has(violation)) {
        issues.push(`Unknown ACM principle ID "${violation}" in ${prefix}.violations.`);
      }
    });
  }
}

function validateLinearPayload(data, scaleIds, issues) {
  if (typeof data.scenario !== 'string' || !data.scenario.trim()) {
    issues.push('The "scenario" field is required.');
  }

  if (!Array.isArray(data.choices) || data.choices.length === 0) {
    issues.push('The "choices" field must be a non-empty array.');
    return;
  }

  const choiceIds = new Set();
  data.choices.forEach((choice, index) => {
    validateChoicePayload(choice, `choices[${index}]`, scaleIds, choiceIds, issues);
  });
}

function validateBranchingPayload(data, scaleIds, issues) {
  const rawNodes = data.nodes;
  const nodeIds = new Set();

  if (!rawNodes || typeof rawNodes !== 'object' || Array.isArray(rawNodes)) {
    issues.push('The "nodes" field must be a non-empty object keyed by node ID.');
  } else if (Object.keys(rawNodes).length === 0) {
    issues.push('The "nodes" field must be a non-empty object keyed by node ID.');
  } else {
    Object.keys(rawNodes).forEach((nodeId) => {
      nodeIds.add(nodeId);
      if (!nodeId.trim()) {
        issues.push('Node IDs must not be empty.');
      } else if (nodeId.length > 100) {
        issues.push('Node IDs must be 100 characters or fewer.');
      }
    });
  }

  const startNodeId = typeof data.startNodeId === 'string' ? data.startNodeId.trim() : '';
  if (!startNodeId) {
    issues.push('The "startNodeId" field is required.');
  } else if (!nodeIds.has(startNodeId)) {
    issues.push(`The "startNodeId" field references unknown node "${startNodeId}".`);
  }

  if (!rawNodes || typeof rawNodes !== 'object' || Array.isArray(rawNodes)) {
    return;
  }

  Object.entries(rawNodes).forEach(([nodeId, node]) => {
    const prefix = `nodes[${JSON.stringify(nodeId)}]`;

    if (!node || typeof node !== 'object' || Array.isArray(node)) {
      issues.push(`${prefix} must be an object.`);
      return;
    }

    const type = typeof node.type === 'string' ? node.type.trim() : '';

    if (type === 'scenario') {
      if (typeof node.text !== 'string' || !node.text.trim()) {
        issues.push(`${prefix}.text is required.`);
      }

      if (!Array.isArray(node.choices) || node.choices.length === 0) {
        issues.push(`${prefix}.choices must be a non-empty array.`);
        return;
      }

      const choiceIds = new Set();
      node.choices.forEach((choice, index) => {
        const choicePrefix = `${prefix}.choices[${index}]`;
        validateChoicePayload(choice, choicePrefix, scaleIds, choiceIds, issues);

        if (!choice || typeof choice !== 'object' || Array.isArray(choice)) return;

        const next = typeof choice.next === 'string' ? choice.next.trim() : '';
        if (!next) {
          issues.push(`${choicePrefix}.next is required.`);
        } else if (!nodeIds.has(next)) {
          issues.push(`${choicePrefix}.next references unknown node "${next}".`);
        }
      });
      return;
    }

    if (type === 'ending') {
      if (hasOwn(node, 'choices')) {
        issues.push(`${prefix} must not include "choices".`);
      }
      if (hasOwn(node, 'next')) {
        issues.push(`${prefix} must not include "next".`);
      }
      if (typeof node.title !== 'string' || !node.title.trim()) {
        issues.push(`${prefix}.title is required.`);
      }
      if (typeof node.text !== 'string' || !node.text.trim()) {
        issues.push(`${prefix}.text is required.`);
      }
      if (typeof node.summary !== 'string' || !node.summary.trim()) {
        issues.push(`${prefix}.summary is required.`);
      }
      return;
    }

    issues.push(`${prefix}.type must be "scenario" or "ending".`);
  });
}

function validateDilemmaPayload(data) {
  const issues = [];

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['The file must contain a JSON object.'];
  }

  if (typeof data.title !== 'string' || !data.title.trim()) {
    issues.push('The "title" field is required.');
  }

  if (typeof data.id !== 'string' || !data.id.trim()) {
    issues.push('The "id" field is required.');
  } else if (!DILEMMA_ID_PATTERN.test(data.id.trim())) {
    issues.push(
      'The "id" field must start with a letter or number, use only letters, numbers, hyphens, and underscores, and be 80 characters or fewer.'
    );
  }

  if (
    data.backstory !== undefined &&
    data.backstory !== null &&
    typeof data.backstory !== 'string'
  ) {
    issues.push('The "backstory" field must be text.');
  }

  const scaleIds = validateScalePayload(data.scales, issues);
  const isBranching = hasOwn(data, 'nodes') || hasOwn(data, 'startNodeId');

  if (isBranching) {
    validateBranchingPayload(data, scaleIds, issues);
  } else if (hasOwn(data, 'choices')) {
    validateLinearPayload(data, scaleIds, issues);
  } else {
    issues.push(
      'The file must include either a top-level "choices" array or branching "nodes" with "startNodeId".'
    );
  }

  return issues;
}

function setImportCardState(loading) {
  const card = document.getElementById('add-card');
  if (!card) return;

  card.disabled = loading;
  card.classList.toggle('is-loading', loading);
  card.setAttribute('aria-busy', String(loading));

  const label = card.querySelector('.add-label');
  const hint = card.querySelector('.add-hint');
  if (label) label.textContent = loading ? 'Reading file…' : 'Import a dilemma';
  if (hint) hint.textContent = loading ? 'Validating and saving' : '.json file';
}

async function importFile(file) {
  if (importInProgress) return;

  importInProgress = true;
  setImportCardState(true);

  try {
    if (!file.name.toLowerCase().endsWith('.json')) {
      throw new ImportError(['Please choose a file with the .json extension.']);
    }

    if (file.size > MAX_IMPORT_BYTES) {
      throw new ImportError(['The file is too large. Keep it under 1 MB.']);
    }

    const text = await readFileAsText(file);
    let data;

    try {
      data = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch {
      throw new ImportError(['The file does not contain valid JSON.']);
    }

    const issues = validateDilemmaPayload(data);
    if (issues.length > 0) {
      throw new ImportError(issues);
    }

    const payload = await requestJson('/api/dilemmas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    const saved = payload?.dilemma;
    if (!saved || typeof saved.id !== 'string' || typeof saved.title !== 'string') {
      throw new Error('The server returned an unexpected response.');
    }

    libraryCache = [
      { id: saved.id, title: saved.title },
      ...libraryCache.filter((item) => item.id !== saved.id)
    ];

    if (currentView === 'home' && parseRoute().name === 'home') {
      renderHome(libraryCache, { newId: saved.id, animate: false });
    }

    if (payload.idChanged) {
      showToast({
        type: 'success',
        title: 'Dilemma imported with a new ID',
        message: `“${saved.title}” was saved as “${saved.id}” because “${payload.requestedId}” was already in the library.`,
        duration: 8000
      });
    } else {
      showToast({
        type: 'success',
        title: 'Dilemma imported',
        message: `“${saved.title}” is now in the library.`
      });
    }
  } catch (error) {
    const issues = error instanceof ImportError ? error.issues : error.details;
    const hasIssues = Array.isArray(issues) && issues.length > 0;
    const detailsMessage = typeof issues === 'string' && issues.trim() ? issues : '';

    showToast({
      type: 'error',
      title: 'Import failed',
      message:
        detailsMessage ||
        (hasIssues
          ? 'The file could not be imported. Fix the following and try again:'
          : error.message || 'The file could not be imported.'),
      details: hasIssues ? issues : [],
      duration: 10000
    });
  } finally {
    importInProgress = false;
    setImportCardState(false);
    fileInput.value = '';
  }
}

async function init() {
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) importFile(file);
  });

  const skipLink = document.querySelector('.skip-link');
  skipLink?.addEventListener('click', (event) => {
    event.preventDefault();
    app.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.addEventListener('click', handleRouteLinkClick);

  window.addEventListener('popstate', () => {
    closeContextMenu();
    handleRoute({ focus: true });
  });

  window.addEventListener('hashchange', () => {
    const legacyId = readLegacyHashDilemmaId();
    if (!legacyId) return;

    window.history.replaceState({}, '', dilemmaPath(legacyId));
    closeContextMenu();
    handleRoute({ focus: true });
  });

  const legacyId = readLegacyHashDilemmaId();
  if (legacyId) {
    window.history.replaceState({}, '', dilemmaPath(legacyId));
  } else if (window.location.hash === '#/') {
    window.history.replaceState({}, '', '/');
  }

  await handleRoute({ focus: false });
}

init();
