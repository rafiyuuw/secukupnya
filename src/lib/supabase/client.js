// src/lib/supabase/client.js
// Minimal Supabase JavaScript client for Next.js project
// Language: JavaScript (not TypeScript)
// Purpose: Provide reusable Supabase client instance with proper error handling

const { createClient } = require('@supabase/supabase-js');

// Read environment variables - NOT exposed to client-side
// These are intended for server-side/route-handler use only

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

/**
 * Validate that required environment variables exist.
 * Throws error if critical variables are missing.
 *
 * @param {boolean} requireServiceKey - Whether to require the service role key
 * @returns {object} Supabase client instance
 * @throws {Error} If required environment variables are missing
 */
function validateEnvironment(requireServiceKey = false) {
  const missing = [];

  if (!supabaseUrl) {
    missing.push('NEXT_PUBLIC_SUPABASE_URL');
  }

  if (!supabaseAnonKey) {
    missing.push('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)');
  }

  if (requireServiceKey && !supabaseServiceKey) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY');
  }

  if (missing.length > 0) {
    const errorMsg = `Missing required environment variables: ${missing.join(', ')}. ` +
                     `Please check your .env.local file and ensure all variables are set. ` +
                     `NEXT_PUBLIC_ prefix variables are safe to expose to browser; ` +
                     `variables without prefix are server-side only.`;
    throw new Error(errorMsg);
  }

  return true;
}

/**
 * Create and configure Supabase client.
 * Server-side only - use with Next.js route handlers or API routes.
 *
 * @param {object} options - Configuration options
 * @param {boolean} options.requireAuth - Whether to require authenticated client
 * @returns {object} Supabase client instance
 */
function createSupabaseClient(options = {}) {
  try {
    validateEnvironment(options.requireServiceKey || false);

    let client;

    if (options.requireServiceKey && supabaseServiceKey) {
      // Server-side client with service role key - has full DB access
      client = createClient(supabaseUrl, supabaseServiceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      });
    } else if (supabaseUrl && supabaseAnonKey) {
      // Default client - suitable for server-side use with RLS
      // NOT for direct browser exposure without NEXT_PUBLIC_ prefix
      client = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true
        }
      });
    } else {
      throw new Error('Failed to create Supabase client: missing URL or anon key');
    }

    return client;

  } catch (error) {
    // Re-throw with context
    throw new Error(`Supabase client creation failed: ${error.message}`);
  }
}

/**
 * Get Supabase client instance suitable for server-side use.
 * Requires SUPABASE_SERVICE_ROLE_KEY in environment.
 *
 * @returns {object} Supabase client with service role key
 * @throws {Error} If SUPABASE_SERVICE_ROLE_KEY is not set
 */
function getServerClient() {
  validateEnvironment(true);
  return createSupabaseClient({ requireServiceKey: true });
}

/**
 * Get Supabase client instance suitable for server-side API routes.
 * Uses anon key but runs on server, so RLS policies apply.
 *
 * @returns {object} Supabase client instance
 * @throws {Error} If environment variables are missing
 */
function getApiClient() {
  return createSupabaseClient({ requireServiceKey: false });
}

module.exports = {
  createSupabaseClient,
  getServerClient,
  getApiClient,
  validateEnvironment
};
