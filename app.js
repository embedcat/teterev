const APP_VERSION = '1.0';

const ALPHABET_ALL = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ'.split('');
const ALPHABET_CLASSIC = 'ПОРСТКВМЗДНЛ'.split('');

const SETTINGS_KEY = 'teterev:settings';
const DEFAULT_SETTINGS = { dictionary: 'default', letters: 'classic', twoWords: false, hideTask: false };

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
const settingDictionaryEl = document.getElementById('setting-dictionary');
const settingTwoWordsEl = document.getElementById('setting-two-words');
const settingHideTaskEl = document.getElementById('setting-hide-task');
const settingLetterEls = document.querySelectorAll('input[name="letters"]');
const appVersionEl = document.getElementById('app-version');

if (appVersionEl) appVersionEl.textContent = `v${APP_VERSION}`;

let settings = loadSettings();

let words = [];
let queue = [];
let cursor = 0;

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

function currentAlphabet() {
  return settings.letters === 'all' ? ALPHABET_ALL : ALPHABET_CLASSIC;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickLetter(word, alphabet, exclude = []) {
  const firstLetter = word[0].toUpperCase();
  const avoid = new Set([firstLetter, ...exclude]);
  let letter;
  do {
    letter = alphabet[Math.floor(Math.random() * alphabet.length)];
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
  singleViewEl.classList.toggle('blurred', settings.hideTask);
  singleViewEl.hidden = false;
  choiceViewEl.hidden = true;
}

function renderChoice() {
  const alphabet = currentAlphabet();
  const pickedLetters = [];
  [drawWord(), drawWord()].forEach((word, i) => {
    const letter = pickLetter(word, alphabet, pickedLetters);
    pickedLetters.push(letter);
    const card = choiceCardEls[i];
    card.querySelector('.choice-word').textContent = word;
    card.querySelector('.choice-letter').textContent = letter;
    card.classList.toggle('blurred', settings.hideTask);
  });
  singleViewEl.hidden = true;
  choiceViewEl.hidden = false;
}

function makeRevealable(el) {
  const reveal = () => el.classList.remove('blurred');
  const hide = () => {
    if (settings.hideTask) el.classList.add('blurred');
  };
  el.addEventListener('pointerdown', reveal);
  el.addEventListener('pointerup', hide);
  el.addEventListener('pointerleave', hide);
  el.addEventListener('pointercancel', hide);
}

[singleViewEl, ...choiceCardEls].forEach(makeRevealable);

function advance() {
  if (settings.twoWords) {
    renderChoice();
  } else {
    const word = drawWord();
    renderSingle(word, pickLetter(word, currentAlphabet()));
  }
}

function openSettings() {
  settingDictionaryEl.value = settings.dictionary;
  settingTwoWordsEl.checked = settings.twoWords;
  settingHideTaskEl.checked = settings.hideTask;
  settingLetterEls.forEach((el) => {
    el.checked = el.value === settings.letters;
  });
  settingsOverlayEl.hidden = false;
}

function closeSettings() {
  settingsOverlayEl.hidden = true;
  advance();
}

async function init() {
  const res = await fetch('words.json');
  words = await res.json();
  queue = shuffle(words);
  advance();
}

screenEl.addEventListener('click', () => {
  if (!settings.hideTask) advance();
});

nextBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  advance();
});

settingsToggleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  openSettings();
});

settingsCloseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  closeSettings();
});

settingsBackdropEl.addEventListener('click', closeSettings);

settingDictionaryEl.addEventListener('change', (e) => {
  saveSettings({ dictionary: e.target.value });
});

settingTwoWordsEl.addEventListener('change', (e) => {
  saveSettings({ twoWords: e.target.checked });
});

settingHideTaskEl.addEventListener('change', (e) => {
  saveSettings({ hideTask: e.target.checked });
});

settingLetterEls.forEach((el) => {
  el.addEventListener('change', (e) => {
    if (e.target.checked) saveSettings({ letters: e.target.value });
  });
});

init();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js');
  });
}
