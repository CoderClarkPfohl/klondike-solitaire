// Works out which of the deals 1 to 8192 can be won and how hard they are, and writes src/grades.json.
//   node solver/grade.mjs      needs a C compiler and a few minutes
// solve.c looks for a win and then lets a plain player, who sees only the face-up cards, try the deal 100 times.
// How often that player wins decides the grade. Two bits a deal: 0 no win found, 1 easy, 2 medium, 3 hard.
import { execFile, execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const DEALS = 8192, BUDGET = 400000, PLAYS = 100;
const RULES = { 1: { easy: 70, medium: 35 }, 3: { easy: 35, medium: 10 } };            // wins out of 100, for draw 1 and draw 3
const path = name => fileURLToPath(new URL(name, import.meta.url)), solver = path('solve');

execFileSync('cc', ['-O3', '-o', solver, path('solve.c')], { stdio: 'inherit' });
const grades = {};
await Promise.all([1, 3].map(async draw => {
  const { stdout } = await promisify(execFile)(solver, [1, DEALS, draw, BUDGET, PLAYS].map(String), { maxBuffer: 1 << 26 }), bytes = Buffer.alloc(DEALS / 4), count = [0, 0, 0, 0];
  for (const line of stdout.trim().split('\n')) {                // deal, result, positions searched, moves, wins by the plain player
    const [deal, result, , , wins] = line.split(' ').map(Number), g = result !== 1 ? 0 : wins >= RULES[draw].easy ? 1 : wins >= RULES[draw].medium ? 2 : 3;
    bytes[deal - 1 >> 2] |= g << (deal - 1 & 3) * 2; count[g]++;
  }
  grades[draw] = bytes.toString('base64'); console.log(`draw ${draw}: ${count[1]} easy, ${count[2]} medium, ${count[3]} hard, ${count[0]} with no win found`);
}));
writeFileSync(path('../src/grades.json'), `{\n  "1": "${grades[1]}",\n  "3": "${grades[3]}"\n}\n`);
