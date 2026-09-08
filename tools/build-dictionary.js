// Generates words.json (the game's word-to-guess pool) by cross-referencing
// two dictionaries:
//   1. Badestrand's Russian noun dictionary (source-nouns.csv, tab-separated,
//      roughly frequency-ordered, nominative singular in the "bare" column)
//      https://github.com/Badestrand/russian-dictionary
//   2. Harrix's noun list derived from Efremova's explanatory dictionary
//      (source-common-nouns.txt, one word per line, alphabetical) — this list
//      excludes proper nouns/toponyms/abbreviations, so it's used here as a
//      validity filter rather than for its (nonexistent) frequency order.
//      https://github.com/Harrix/Russian-Nouns
//
// A word only makes it into words.json if it appears in BOTH: Badestrand
// gives us frequency order, Harrix confirms it's a genuine common noun (not
// "россия", "ссср", etc). Harrix alone isn't enough, though — see the
// HAS_UPPERCASE note below.
//
// The two source files are large third-party downloads, so they're
// gitignored rather than committed. Fetch them with:
//
//   curl -sL -o tools/source-nouns.csv \
//     https://raw.githubusercontent.com/Badestrand/russian-dictionary/master/nouns.csv
//   curl -sL -o tools/source-common-nouns.txt \
//     https://raw.githubusercontent.com/Harrix/Russian-Nouns/main/dist/russian_nouns.txt
//
// Usage: node tools/build-dictionary.js tools/source-nouns.csv tools/source-common-nouns.txt words.json

const fs = require('fs');
const path = require('path');

const [, , frequencyPath, commonNounsPath, outputPath] = process.argv;

if (!frequencyPath || !commonNounsPath || !outputPath) {
  console.error('Usage: node build-dictionary.js <source-nouns.csv> <source-common-nouns.txt> <output.json>');
  process.exit(1);
}

// Small blacklist covering common profanity/vulgar slang that shows up in the
// source dictionary alongside normal vocabulary.
const BLACKLIST = new Set(`
падло ссыкуха бабло бабломёт хуй хер пизда блядь сука сучка мудак мудило
говно дерьмо жопа сволочь тварь гад гнида курва шалава давалка проститутка
шлюха педик пидор наркоман алкаш бомж дебил идиот кретин ублюдок
`.trim().split(/\s+/));

const MIN_LENGTH = 4;
const MAX_LENGTH = 12;
const TARGET_COUNT = 2500;

const CYRILLIC_ONLY = /^[а-яё]+$/;

// Badestrand capitalizes the `bare` form of proper nouns ("Украина", "Берлин",
// "Россия", "СССР"), so casing is the source's own proper-noun marker. It has to
// be checked BEFORE lowercasing, otherwise the signal is gone: the Harrix list
// happens to contain archaic/obsolete lowercase homonyms of a few toponyms
// ("украина" = окраина/borderland, "берлин" = a kind of old carriage), and a
// lowercased "Украина" matches those and passes the common-noun filter.
const HAS_UPPERCASE = /[А-ЯЁ]/;

const commonNouns = new Set(
  fs.readFileSync(commonNounsPath, 'utf-8')
    .split('\n')
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean)
);

const raw = fs.readFileSync(frequencyPath, 'utf-8');
const lines = raw.split('\n');
const header = lines[0].split('\t');
const bareIdx = header.indexOf('bare');
const deIdx = header.indexOf('translations_de');

const seen = new Set();
const words = [];

for (let i = 1; i < lines.length; i++) {
  const line = lines[i];
  if (!line) continue;
  const cols = line.split('\t');
  const bare = (cols[bareIdx] || '').trim();
  const word = bare.toLowerCase();
  const deTranslation = cols[deIdx] || '';

  if (!word) continue;
  if (deTranslation.includes('Zeichensatzfehler')) continue; // corrupt source entry
  if (HAS_UPPERCASE.test(bare)) continue; // capitalized in the source — a proper noun
  if (!CYRILLIC_ONLY.test(word)) continue;
  if (word.length < MIN_LENGTH || word.length > MAX_LENGTH) continue;
  if (BLACKLIST.has(word)) continue;
  if (seen.has(word)) continue;
  if (!commonNouns.has(word)) continue; // not a recognized common noun — likely a proper noun/toponym/abbreviation

  seen.add(word);
  words.push(word);
  if (words.length >= TARGET_COUNT) break;
}

fs.writeFileSync(outputPath, JSON.stringify(words, null, 0), 'utf-8');
console.log(`Wrote ${words.length} words to ${path.resolve(outputPath)}`);
