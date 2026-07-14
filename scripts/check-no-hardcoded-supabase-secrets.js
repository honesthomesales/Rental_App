#!/usr/bin/env node
/**
 * Fails if tracked source contains hardcoded Supabase JWTs, service-role
 * fallbacks, or client modules that import server-only service-role helpers.
 *
 * Does not print credential values.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const SKIP_DIR = new Set([
  'node_modules',
  '.git',
  '.next',
  'out',
  '.turbo',
  'dist',
  'coverage',
  '.expo',
]);

const SKIP_FILE_NAMES = new Set([
  'check-no-hardcoded-supabase-secrets.js',
  'scan-browser-bundles.js',
  'run-client-security.js',
  'write-api-client-dist.js',
  'client-security.test.ts',
]);

const TRACKED = new Set(
  execSync('git ls-files -z', { cwd: ROOT, encoding: 'buffer' })
    .toString('utf8')
    .split('\0')
    .filter(Boolean),
);

/** Also scan untracked source under packages/api and scripts (pre-commit safety). */
function isSecuritySensitivePath(relPath) {
  return (
    relPath.startsWith('packages/api/src/') ||
    relPath.startsWith('scripts/') ||
    relPath === 'env.example' ||
    /\.(ts|tsx|js|jsx)$/.test(relPath)
  );
}

/** JWT-looking string literals (header.payload.signature). */
const JWT_LITERAL =
  /['"`]eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}['"`]/;

const HARDCODED_SERVICE_FALLBACK =
  /fallbackServiceKey|hardcoded.*service|serviceRoleKey\s*=\s*['"`]eyJ/i;

const HARDCODED_ANON_FALLBACK =
  /fallbackAnonKey|fallbackUrl\s*=\s*['"`]https?:\/\/[^'"`]+supabase\.co/i;

const CLIENT_IMPORTS_SERVER =
  /from\s+['"][^'"]*server-client['"]|from\s+['"]@rental-app\/api\/server['"]|require\(\s*['"][^'"]*server-client['"]\s*\)/;

const CLIENT_USE = /['"]use client['"]/;

const SERVICE_ROLE_ENV_IN_CLIENT =
  /process\.env\.SUPABASE_SERVICE_ROLE_KEY/;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIR.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (
      /\.(ts|tsx|js|jsx|mjs|cjs|md|txt|example|env)$/i.test(entry.name) ||
      entry.name === 'env.example'
    ) {
      if (!SKIP_FILE_NAMES.has(entry.name)) out.push(full);
    }
  }
  return out;
}

function rel(p) {
  return path.relative(ROOT, p).replace(/\\/g, '/');
}

function isClientComponent(file, source) {
  if (CLIENT_USE.test(source)) return true;
  const r = rel(file);
  if (r.startsWith('apps/web/components/')) return true;
  if (r.startsWith('apps/web/app/') && /\.(tsx|jsx)$/.test(r) && !r.includes('/api/')) {
    // pages often have client children; still scan "use client" only for env rules
  }
  return CLIENT_USE.test(source);
}

let failed = false;
const findings = [];

function fail(file, line, reason) {
  failed = true;
  findings.push({ file: rel(file), line, reason });
}

const files = walk(ROOT).filter((f) => {
  const r = rel(f);
  if (TRACKED.has(r)) return true;
  // Fail closed on untracked source that could reintroduce secrets before commit.
  return isSecuritySensitivePath(r) && !r.includes('node_modules');
});

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const lines = source.split(/\r?\n/);
  const r = rel(file);

  // env examples must not embed JWT material
  if (r === 'env.example' || r.endsWith('.env.example')) {
    if (JWT_LITERAL.test(source)) {
      fail(file, 0, 'env example contains JWT-looking literal');
    }
  }

  lines.forEach((line, idx) => {
    const n = idx + 1;
    if (JWT_LITERAL.test(line)) {
      fail(file, n, 'hardcoded JWT-looking string literal');
    }
    if (HARDCODED_SERVICE_FALLBACK.test(line)) {
      fail(file, n, 'hardcoded service-role fallback pattern');
    }
    if (HARDCODED_ANON_FALLBACK.test(line) && r !== 'scripts/check-no-hardcoded-supabase-secrets.js') {
      fail(file, n, 'hardcoded anon/url fallback pattern');
    }
  });

  if (CLIENT_USE.test(source)) {
    if (CLIENT_IMPORTS_SERVER.test(source)) {
      fail(file, 0, 'client component imports server-only Supabase module');
    }
    if (SERVICE_ROLE_ENV_IN_CLIENT.test(source)) {
      fail(file, 0, 'client component references SUPABASE_SERVICE_ROLE_KEY');
    }
  }

  // Public package entry must not import/export the server-only module
  if (
    r === 'packages/api/src/index.ts' &&
    /(from|require\()\s*['"]\.\/server-client['"]|export\s+.*server-client/.test(
      source,
    )
  ) {
    fail(file, 0, 'public package index must not export server-client');
  }

  // Browser/shared client must never mention privileged server env vars
  if (
    r === 'packages/api/src/client.ts' &&
    /SUPABASE_SERVICE_ROLE_KEY|fallbackService|service_role/.test(source)
  ) {
    fail(file, 0, 'shared anon client must not reference privileged credentials');
  }
}

if (failed) {
  console.error('SECURITY CHECK FAILED (credential values not shown):');
  for (const f of findings) {
    console.error(`- ${f.file}:${f.line} — ${f.reason}`);
  }
  process.exit(1);
}

console.log(`SECURITY CHECK PASSED (${files.length} tracked source files scanned)`);
