#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, '..', 'packages', 'api', 'dist');
fs.mkdirSync(distDir, { recursive: true });

const clientJs = `"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.__resetSupabaseClientForTests = exports.createApiResponse = exports.handleSupabaseError = exports.getSupabaseClient = void 0;
const supabase_js_1 = require("@supabase/supabase-js");
let supabaseClient = null;
let isInitializing = false;
function createAnonClient(supabaseUrl, supabaseAnonKey) {
    return (0, supabase_js_1.createClient)(supabaseUrl, supabaseAnonKey, {
        auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
        global: { headers: { Accept: "application/json", Prefer: "return=representation" } },
    });
}
function getSupabaseClient(supabaseUrl, supabaseAnonKey) {
    const url = supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = supabaseAnonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
        console.warn("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
        return null;
    }
    if (isInitializing) return supabaseClient;
    if (!supabaseClient) {
        try {
            isInitializing = true;
            supabaseClient = createAnonClient(url, key);
        }
        catch (_a) {
            console.error("Failed to create Supabase anon client");
            return null;
        }
        finally {
            isInitializing = false;
        }
    }
    return supabaseClient;
}
exports.getSupabaseClient = getSupabaseClient;
function __resetSupabaseClientForTests() {
    supabaseClient = null;
    isInitializing = false;
}
exports.__resetSupabaseClientForTests = __resetSupabaseClientForTests;
function handleSupabaseError(error) {
    if (error && typeof error === "object") {
        const record = error;
        if (record.message) return record.message;
        if (record.error_description) return record.error_description;
    }
    return "An unexpected error occurred";
}
exports.handleSupabaseError = handleSupabaseError;
function createApiResponse(data, error = null) {
    return { data, error, success: !error };
}
exports.createApiResponse = createApiResponse;
`;

const serverJs = `"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSupabaseServiceRoleClient = void 0;
require("server-only");
const supabase_js_1 = require("@supabase/supabase-js");
let serviceClient = null;
function getSupabaseServiceRoleClient() {
    if (typeof window !== "undefined") {
        throw new Error("getSupabaseServiceRoleClient must not be called in the browser");
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
        throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    }
    if (!serviceClient) {
        serviceClient = (0, supabase_js_1.createClient)(url, serviceKey, {
            auth: { autoRefreshToken: false, persistSession: false },
            global: { headers: { Accept: "application/json", Prefer: "return=representation" } },
        });
    }
    return serviceClient;
}
exports.getSupabaseServiceRoleClient = getSupabaseServiceRoleClient;
`;

fs.writeFileSync(path.join(distDir, 'client.js'), clientJs);
fs.writeFileSync(path.join(distDir, 'server-client.js'), serverJs);

// Scrub any remaining JWT literals under packages/api/dist
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full);
    else if (/\.(js|d\.ts|map)$/.test(ent.name)) {
      let s = fs.readFileSync(full, 'utf8');
      const next = s.replace(/(['"`])eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\1/g, '""');
      if (next !== s) {
        fs.writeFileSync(full, next);
        console.log('scrubbed', path.relative(distDir, full));
      }
    }
  }
}
walk(distDir);
console.log('dist client/server written and scrubbed');
