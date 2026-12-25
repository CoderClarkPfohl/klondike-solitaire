// Joins the files in src/ into one page that needs nothing else.
//   node build.mjs          writes index.html, the game
//   node build.mjs --test   writes test/page.html, the same page with its insides reachable as window.__t
import { readFileSync, writeFileSync } from 'node:fs';

const file = name => new URL(name, import.meta.url);
const read = name => readFileSync(file(name), 'utf8').trimEnd();
const test = process.argv.includes('--test');

function put(text, mark, value) {
  const parts = text.split(mark);
  if (parts.length !== 2) throw new Error(`${mark} should appear once, not ${parts.length - 1} times`);
  return parts.join(value);
}

const grades = JSON.parse(read('src/grades.json'));
const script = [
  read('src/rules.js'),
  put(read('src/art.js'), '/*GLYPHS*/{}', read('src/glyphs.json')),
  read('src/scene.js'),
  read('src/decks.js'),
  put(read('src/game.js'), '/*GRADES*/{}', `{\n  1: "${grades[1]}",\n  3: "${grades[3]}"\n}`),
  ...(test ? [read('test/handle.js')] : [])
].join('\n\n');

let page = readFileSync(file('src/page.html'), 'utf8');
page = put(page, '/*FONT*/', readFileSync(file('src/besley.woff2')).toString('base64'));
page = put(page, '/*GAME*/', `'use strict';\n{\n${script}\n}`);

const out = test ? 'test/page.html' : 'index.html';
writeFileSync(file(out), page);
console.log(`${out}: ${Math.round(Buffer.byteLength(page) / 1024)} KB`);
