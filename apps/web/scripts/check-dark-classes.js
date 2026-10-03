/**
 * Dark-mode class guardrail.
 *
 * The Tailwind `slate` scale is CSS-variable remapped and INVERTED under
 * `.dark` (see tailwind.config.ts + app/globals.css), so low-number slate
 * utilities flip to near-black in dark mode:
 *   dark:text-slate-100|200|300  -> near-black text (invisible)
 *   dark:bg-slate-100|200|300    -> near-black fills
 * Use the (un-remapped) zinc scale or surface/ink tokens instead.
 *
 * Run: `node scripts/check-dark-classes.js` (wired as `pnpm lint`).
 * Escape hatch for genuinely intentional uses: add `dark-classes-ignore`
 * anywhere on the offending line.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIRS = ['app', 'components'];
const EXT = new Set(['.ts', '.tsx', '.js', '.jsx']);

const RULES = [
  {
    re: /dark:(?:hover:|focus:|focus-within:|active:|disabled:)?text-slate-(100|200|300)\b/g,
    message:
      'renders near-black in dark mode (inverted slate scale). Use dark:text-zinc-100/200/300 or an ink token.',
  },
  {
    re: /dark:(?:hover:|focus:|focus-within:|active:|disabled:)?bg-slate-(100|200|300)\b/g,
    message:
      'renders a near-black fill in dark mode (inverted slate scale). Use dark:bg-zinc-* or a surface token.',
  },
  {
    re: /dark:(?:hover:|focus:|focus-within:|active:|disabled:)?placeholder-slate-(100|200|300)\b/g,
    message:
      'renders near-black in dark mode (inverted slate scale). Use dark:placeholder-zinc-*.',
  },
];

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      walk(full, out);
    } else if (EXT.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

let violations = 0;
for (const sub of DIRS) {
  const base = path.join(ROOT, sub);
  if (!fs.existsSync(base)) continue;
  for (const file of walk(base, [])) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (line.includes('dark-classes-ignore')) return;
      for (const rule of RULES) {
        rule.re.lastIndex = 0;
        let m;
        while ((m = rule.re.exec(line))) {
          violations += 1;
          console.log(`${path.relative(ROOT, file)}:${i + 1}: \`${m[0]}\` ${rule.message}`);
        }
      }
    });
  }
}

if (violations > 0) {
  console.error(
    `\n${violations} forbidden dark-mode class(es) found. Fix them or mark the line with dark-classes-ignore.`
  );
  process.exit(1);
}
console.log('dark-classes check passed.');
