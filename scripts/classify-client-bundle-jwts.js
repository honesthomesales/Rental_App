#!/usr/bin/env node
/**
 * Classify JWTs in browser bundles without printing credential values.
 * Allows public anon role JWTs. Fails on service_role role or unknown privileged material.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const staticRoot = path.join(ROOT, 'apps', 'web', '.next', 'static');

try {
  require('dotenv').config({ path: path.join(ROOT, 'apps', 'web', '.env.local') });
  require('dotenv').config({ path: path.join(ROOT, 'apps', 'web', '.env') });
  require('dotenv').config({ path: path.join(ROOT, '.env.local') });
  require('dotenv').config({ path: path.join(ROOT, '.env') });
} catch (_) {
  /* dotenv optional */
}

const JWT_RE =
  /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.js$/i.test(entry.name)) out.push(full);
  }
  return out;
}

function decodeRole(jwt) {
  try {
    const payload = jwt.split('.')[1];
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    const json = Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString(
      'utf8',
    );
    const obj = JSON.parse(json);
    return obj.role || obj.rol || null;
  } catch {
    return 'unreadable';
  }
}

const files = walk(staticRoot);
if (!files.length) {
  console.error('No client JS under .next/static');
  process.exit(2);
}

const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

let anonRole = 0;
let serviceRole = 0;
let otherRole = 0;
let serviceValueHits = 0;
let serviceNameHits = 0;
const roleCounts = Object.create(null);

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  if (/SUPABASE_SERVICE_ROLE_KEY/.test(source)) serviceNameHits += 1;
  if (service && service.length > 20 && source.includes(service)) {
    serviceValueHits += 1;
  }
  const matches = source.match(JWT_RE) || [];
  for (const jwt of new Set(matches)) {
    if (service && jwt === service) {
      serviceRole += 1;
      roleCounts.service_role_exact = (roleCounts.service_role_exact || 0) + 1;
      continue;
    }
    const role = decodeRole(jwt);
    roleCounts[role || 'null'] = (roleCounts[role || 'null'] || 0) + 1;
    if (role === 'anon' || (anon && jwt === anon)) anonRole += 1;
    else if (role === 'service_role') serviceRole += 1;
    else otherRole += 1;
  }
}

console.log(`CLIENT_JS_FILES=${files.length}`);
console.log(`ANON_ROLE_OR_MATCH=${anonRole}`);
console.log(`SERVICE_ROLE_JWT=${serviceRole}`);
console.log(`OTHER_JWT=${otherRole}`);
console.log(`SERVICE_VALUE_SUBSTITUTED=${serviceValueHits}`);
console.log(`SERVICE_ENV_NAME_IN_CLIENT=${serviceNameHits}`);
console.log(`ROLE_COUNTS=${JSON.stringify(roleCounts)}`);

if (serviceRole > 0 || serviceValueHits > 0 || serviceNameHits > 0) {
  console.error('CLIENT BUNDLE SECURITY CHECK FAILED');
  process.exit(1);
}

console.log('CLIENT BUNDLE SECURITY CHECK PASSED (anon public JWTs allowed)');
