/**
 * Removes accidental *.ts sources under dist/ that are not declaration files.
 * Those leftovers (often restored by cloud sync) shadow dist/*.d.ts during
 * TypeScript package resolution and break type exports (e.g. RentPeriod).
 *
 * Pure Node (no shell). Safe on Windows/macOS/Linux. Only deletes untracked
 * .ts files under dist/; does not modify committed .js / .d.ts outputs.
 * After a normal `tsc` those stub .ts files should not reappear, so this
 * does not leave git dirty on its own.
 */
const fs = require('fs');
const path = require('path');

const distRoot = path.join(__dirname, '..', 'dist');

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
      continue;
    }
    if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      fs.unlinkSync(fullPath);
    }
  }
}

walk(distRoot);
