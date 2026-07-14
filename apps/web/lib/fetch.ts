/**
 * Safe fetch wrapper that prevents PostgREST object-only Accept headers on non-GET requests
 * This prevents 406 "JSON object requested" errors when updating data
 */

interface SafeFetchOptions extends RequestInit {
  // Allow custom headers but ensure safe defaults for PostgREST
  headers?: Record<string, string>;
}

/**
 * Safe fetch function that ensures proper headers for PostgREST operations
 * - GET requests: Can use object-only Accept if needed
 * - PATCH/POST/DELETE requests: Always use array Accept to prevent 406 errors
 */
export async function safeFetch(url: string, options: SafeFetchOptions = {}): Promise<Response> {
  const { method = 'GET', headers = {}, ...restOptions } = options;
  
  // Check if this is a PostgREST request
  const isPostgREST = url.includes('/rest/v1/');
  const isNonGetRequest = method !== 'GET';
  
  let safeHeaders = { ...headers };
  
  if (isPostgREST && isNonGetRequest) {
    // For non-GET requests to PostgREST, ensure safe headers
    safeHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Prefer': 'return=representation',
      ...headers
    };
    
    // Explicitly remove any object-only Accept headers that could cause 406 errors
    if (safeHeaders.Accept?.includes('application/vnd.pgrst.object+json')) {
      console.warn('Removing object-only Accept header for non-GET PostgREST request to prevent 406 errors');
      safeHeaders.Accept = 'application/json';
    }
  }
  
  // Log the request for debugging
  if (isPostgREST && isNonGetRequest) {
    console.log(`🔒 Safe fetch: ${method} ${url}`, { headers: safeHeaders });
  }
  
  return fetch(url, {
    method,
    headers: safeHeaders,
    ...restOptions
  });
}

/**
 * Helper for PostgREST UPDATE operations that ensures safe headers
 */
export async function safePostgRESTUpdate(url: string, data: any, options: SafeFetchOptions = {}): Promise<Response> {
  return safeFetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Prefer': 'return=representation'
    },
    body: JSON.stringify(data),
    ...options
  });
}

/**
 * Helper for PostgREST INSERT operations that ensures safe headers
 */
export async function safePostgRESTInsert(url: string, data: any, options: SafeFetchOptions = {}): Promise<Response> {
  return safeFetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Prefer': 'return=representation'
    },
    body: JSON.stringify(data),
    ...options
  });
}

/**
 * Helper for PostgREST DELETE operations that ensures safe headers
 */
export async function safePostgRESTDelete(url: string, options: SafeFetchOptions = {}): Promise<Response> {
  return safeFetch(url, {
    method: 'DELETE',
    headers: {
      'Accept': 'application/json'
    },
    ...options
  });
}
