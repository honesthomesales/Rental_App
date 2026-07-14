#!/usr/bin/env node
/**
 * Static security assertions for the public API client surface.
 * Does not print credential values.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, '..');
const client = fs.readFileSync(path.join(srcDir, 'client.ts'), 'utf8');
const index = fs.readFileSync(path.join(srcDir, 'index.ts'), 'utf8');

assert.doesNotMatch(client, /SUPABASE_SERVICE_ROLE_KEY/);
assert.doesNotMatch(client, /fallbackServiceKey/);
assert.doesNotMatch(client, /fallbackAnonKey/);
assert.doesNotMatch(client, /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\./);
assert.doesNotMatch(index, /server-client/);
assert.doesNotMatch(index, /getSupabaseServiceRoleClient/);

console.log('API client security assertions passed');
