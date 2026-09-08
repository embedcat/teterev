const APP_VERSION = '1.10';

const LETTER_SET_COMPLEX = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯ'.split('');
const LETTER_SET_CLASSIC = 'ВДЗКЛМНОПРСТ'.split('');

const REVEAL_MS = 5000;

const SETTINGS_KEY = 'teterev:settings';
const INSTALL_DISMISS_KEY = 'teterev:installDismissed';
const DEFAULT_SETTINGS = { dictionary: 'default', letterSet: 'classic', twoWords: true, hideTask: true };

const wordEl = document.getElementById('word');
const letterEl = document.getElementById('letter');
const screenEl = document.getElementById('screen');
const nextBtn = document.getElementById('next');
const singleViewEl = document.getElementById('single-view');
const choiceViewEl = document.getElementById('choice-view');
const choiceCardEls = [document.getElementById('choice-0'), document.getElementById('choice-1')];

const settingsToggleBtn = document.getElementById('settings-toggle');
const settingsOverlayEl = document.getElementById('settings-overlay');
const settingsBackdropEl = document.getElementById('settings-backdrop');
const settingsCloseBtn = document.getElementById('settings-close');
const rulesToggleBtn = document.getElementById('rules-toggle');
const rulesOverlayEl = document.getElementById('rules-overlay');
const rulesBackdropEl = document.getElementById('rules-backdrop');
const rulesCloseBtn = document.getElementById('rules-close');
const settingTwoWordsEl = document.getElementById('setting-two-words');
const settingHideTaskEl = document.getElementById('setting-hide-task');
const settingLetterSetEls = document.querySelectorAll('input[name="letterSet"]');
const appVersionEl = document.getElementById('app-version');

const installBannerEl = document.getElementById('install-banner');
const installTextEl = document.getElementById('install-text');
const installBtn = document.getElementById('install-btn');
const installDismissBtn = document.getElementById('install-dismiss');

if (appVersionEl) appVersionEl.textContent = `v${APP_VERSION}`;

let settings = loadSettings();

let words = [];
let queue = [];
let cursor = 0;
let revealTimeout = null;

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(patch) {
  settings = { ...settings, ...patch };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function currentLetterSet() {
  return settings.letterSet === 'complex' ? LETTER_SET_COMPLEX : LETTER_SET_CLASSIC;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickLetter(word, letterSet, exclude = []) {
  const firstLetter = word[0].toUpperCase();
  const avoid = new Set([firstLetter, ...exclude]);
  let letter;
  do {
    letter = letterSet[Math.floor(Math.random() * letterSet.length)];
  } while (avoid.has(letter));
  return letter;
}

function drawWord() {
  if (cursor >= queue.length) {
    queue = shuffle(words);
    cursor = 0;
  }
  return queue[cursor++];
}

function renderSingle(word, letter) {
  wordEl.textContent = word;
  letterEl.textContent = letter;
  singleViewEl.hidden = false;
  choiceViewEl.hidden = true;
}

function renderChoice() {
  const letterSet = currentLetterSet();
  const pickedLetters = [];
  [drawWord(), drawWord()].forEach((word, i) => {
    const letter = pickLetter(word, letterSet, pickedLetters);
    pickedLetters.push(letter);
    const card = choiceCardEls[i];
    card.querySelector('.choice-word').textContent = word;
    card.querySelector('.choice-letter').textContent = letter;
  });
  singleViewEl.hidden = true;
  choiceViewEl.hidden = false;
}

function currentCards() {
  return settings.twoWords ? choiceCardEls : [singleViewEl];
}

function resetTimerBar(card) {
  const bar = card.querySelector('.reveal-timer');
  bar.style.transition = 'none';
  bar.style.transform = 'scaleX(1)';
  return bar;
}

function resetConcealment() {
  clearTimeout(revealTimeout);
  revealTimeout = null;
  screenEl.classList.toggle('conceal', settings.hideTask);
  currentCards().forEach((card) => {
    card.classList.toggle('blurred', settings.hideTask);
    resetTimerBar(card);
  });
}

function reveal() {
  clearTimeout(revealTimeout);
  currentCards().forEach((card) => {
    card.classList.remove('blurred');
    const bar = resetTimerBar(card);
    void bar.offsetWidth;
    bar.style.transition = `transform ${REVEAL_MS}ms linear`;
    bar.style.transform = 'scaleX(0)';
  });
  revealTimeout = setTimeout(resetConcealment, REVEAL_MS);
}

function playEnter() {
  const cards = currentCards();
  cards.forEach((card) => card.classList.remove('enter'));
  void screenEl.offsetWidth;
  cards.forEach((card) => card.classList.add('enter'));
}

function advance() {
  if (settings.twoWords) {
    renderChoice();
  } else {
    const word = drawWord();
    renderSingle(word, pickLetter(word, currentLetterSet()));
  }
  resetConcealment();
  playEnter();
}

function openSettings() {
  settingTwoWordsEl.checked = settings.twoWords;
  settingHideTaskEl.checked = settings.hideTask;
  settingLetterSetEls.forEach((el) => {
    el.checked = el.value === settings.letterSet;
  });
  settingsOverlayEl.hidden = false;
}

function closeSettings() {
  settingsOverlayEl.hidden = true;
  advance();
}

function openRules() {
  rulesOverlayEl.hidden = false;
}

function closeRules() {
  rulesOverlayEl.hidden = true;
}

async function init() {
  const res = await fetch('words.json');
  words = await res.json();
  queue = shuffle(words);
  advance();
}

screenEl.addEventListener('click', () => {
  if (!settings.hideTask) advance();
  else if (revealTimeout) resetConcealment();
  else reveal();
});

nextBtn.addEventListener('click', advance);

settingsToggleBtn.addEventListener('click', openSettings);

settingsCloseBtn.addEventListener('click', closeSettings);

settingsBackdropEl.addEventListener('click', closeSettings);

rulesToggleBtn.addEventListener('click', openRules);

rulesCloseBtn.addEventListener('click', closeRules);

rulesBackdropEl.addEventListener('click', closeRules);

settingTwoWordsEl.addEventListener('change', (e) => {
  saveSettings({ twoWords: e.target.checked });
});

settingHideTaskEl.addEventListener('change', (e) => {
  saveSettings({ hideTask: e.target.checked });
  resetConcealment();
});

settingLetterSetEls.forEach((el) => {
  el.addEventListener('change', (e) => {
    if (e.target.checked) saveSettings({ letterSet: e.target.value });
  });
});

init();

function isAppInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

let deferredInstallPrompt = null;

function showInstallBanner(mode) {
  if (localStorage.getItem(INSTALL_DISMISS_KEY)) return;
  installTextEl.textContent = mode === 'ios'
    ? 'Установите приложение: «Поделиться» → «На экран «Домой»»'
    : 'Установите приложение — работает без интернета';
  installBtn.hidden = mode === 'ios';
  installBannerEl.hidden = false;
}

function hideInstallBanner() {
  installBannerEl.hidden = true;
}

if (!isAppInstalled()) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    showInstallBanner('android');
  });

  if (isIOS()) {
    showInstallBanner('ios');
  }
}

window.addEventListener('appinstalled', () => {
  localStorage.setItem(INSTALL_DISMISS_KEY, '1');
  hideInstallBanner();
});

installBtn.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  hideInstallBanner();
});

installDismissBtn.addEventListener('click', () => {
  localStorage.setItem(INSTALL_DISMISS_KEY, '1');
  hideInstallBanner();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js');
  });
}
