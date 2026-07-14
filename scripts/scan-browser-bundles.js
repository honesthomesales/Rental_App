#!/usr/bin/env node
/**
 * Scan Next.js browser bundles for credential leakage.
 * Scans both Next build output and static-export output when present:
 *   - apps/web/.next/static
 *   - apps/web/out/_next/static
 * Allows public anon-role JWTs. Fails on service_role or substituted service values.
 * Never prints credential values.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const STATIC_ROOTS = [
  path.join(ROOT, 'apps', 'web', '.next', 'static'),
  path.join(ROOT, 'apps', 'web', 'out', '_next', 'static'),
];

try {
  require('dotenv').config({ path: path.join(ROOT, 'apps', 'web', '.env.local') });
  require('dotenv').config({ path: path.join(ROOT, 'apps', 'web', '.env') });
  require('dotenv').config({ path: path.join(ROOT, '.env.local') });
  require('dotenv').config({ path: path.join(ROOT, '.env') });
} catch (_) {
  /* optional */
}

const existingRoots = STATIC_ROOTS.filter((dir) => fs.existsSync(dir));
if (existingRoots.length === 0) {
  console.error(
    'BUNDLE SCAN FAILED: neither apps/web/.next/static nor apps/web/out/_next/static found (run production build first)',
  );
  process.exit(2);
}

const JWT =
  /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;
const SERVICE_ENV = /SUPABASE_SERVICE_ROLE_KEY/;
const ANON_ENV = /NEXT_PUBLIC_SUPABASE_ANON_KEY/;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|css|json|html|txt|map)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

function decodeRole(jwt) {
  try {
    const payload = jwt.split('.')[1];
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    const json = Buffer.from(
      padded.replace(/-/g, '+').replace(/_/g, '/'),
      'base64',
    ).toString('utf8');
    return JSON.parse(json).role || null;
  } catch {
    return 'unreadable';
  }
}

const files = existingRoots.flatMap((root) => walk(root));
const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

let anonEnvRefs = 0;
let serviceNameHits = 0;
let serviceValueHits = 0;
let serviceRoleJwts = 0;
let otherJwts = 0;
let anonJwts = 0;
const badFiles = [];

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (ANON_ENV.test(source)) anonEnvRefs += 1;
  if (SERVICE_ENV.test(source)) {
    serviceNameHits += 1;
    badFiles.push(rel);
  }
  if (service && service.length > 20 && source.includes(service)) {
    serviceValueHits += 1;
    badFiles.push(rel);
  }
  const matches = source.match(JWT) || [];
  for (const jwt of new Set(matches)) {
    if (service && jwt === service) {
      serviceRoleJwts += 1;
      badFiles.push(rel);
      continue;
    }
    const role = decodeRole(jwt);
    if (role === 'anon' || (anon && jwt === anon)) {
      anonJwts += 1;
    } else if (role === 'service_role') {
      serviceRoleJwts += 1;
      badFiles.push(rel);
    } else {
      otherJwts += 1;
      badFiles.push(rel);
    }
  }
}

console.log(
  `BUNDLE_ROOTS_SCANNED=${existingRoots
    .map((r) => path.relative(ROOT, r).replace(/\\/g, '/'))
    .join(',')}`,
);
console.log(`BUNDLE_FILES_SCANNED=${files.length}`);
console.log(`ANON_ROLE_JWTS=${anonJwts}`);
console.log(`SERVICE_ROLE_JWTS=${serviceRoleJwts}`);
console.log(`OTHER_JWTS=${otherJwts}`);
console.log(`SERVICE_VALUE_SUBSTITUTED=${serviceValueHits}`);
console.log(`SERVICE_ENV_NAME_IN_CLIENT=${serviceNameHits}`);
console.log(`ANON_ENV_NAME_REFERENCES=${anonEnvRefs}`);

if (serviceRoleJwts || serviceValueHits || serviceNameHits || otherJwts) {
  console.error('BUNDLE SCAN FAILED (paths only):');
  for (const f of [...new Set(badFiles)].slice(0, 30)) {
    console.error(`- ${f}`);
  }
  process.exit(1);
}

console.log('BUNDLE SCAN PASSED');
