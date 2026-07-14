#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      ['node_modules', '.git', '.next', '.turbo', 'dist', 'scripts'].includes(
        entry.name,
      )
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const bad = [];
for (const file of walk(process.cwd())) {
  const source = fs.readFileSync(file, 'utf8');
  if (!/['"]use client['"]/.test(source)) continue;
  if (
    /@rental-app\/api\/server|server-client|SUPABASE_SERVICE_ROLE_KEY|supabase\/admin/.test(
      source,
    )
  ) {
    bad.push(path.relative(process.cwd(), file).replace(/\\/g, '/'));
  }
}

console.log(`USE_CLIENT_FILES_WITH_SERVICE_REFS=${bad.length}`);
if (bad.length) {
  for (const f of bad) console.log(`- ${f}`);
  process.exit(1);
}
console.log('CLIENT_BOUNDARY_OK');
