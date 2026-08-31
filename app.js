const ALPHABET = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ'.split('');

const wordEl = document.getElementById('word');
const letterEl = document.getElementById('letter');
const screenEl = document.getElementById('screen');
const nextBtn = document.getElementById('next');

let queue = [];
let cursor = 0;

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickLetter(word) {
  const firstLetter = word[0].toUpperCase();
  let letter;
  do {
    letter = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  } while (letter === firstLetter);
  return letter;
}

function showNext() {
  if (cursor >= queue.length) {
    queue = shuffle(queue);
    cursor = 0;
  }
  const word = queue[cursor++];
  wordEl.textContent = word;
  letterEl.textContent = pickLetter(word);
}

async function init() {
  const res = await fetch('words.json');
  const words = await res.json();
  queue = shuffle(words);
  showNext();
}

screenEl.addEventListener('click', showNext);
nextBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  showNext();
});

init();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js');
  });
}
