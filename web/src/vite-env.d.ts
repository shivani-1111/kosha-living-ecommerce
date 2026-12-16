/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "local" runs the store in the browser on seed data; anything else uses the API. */
  readonly VITE_API_MODE?: 'local' | 'http';
  /** API base URL. Defaults to /api (proxied to the server in development). */
  readonly VITE_API_URL?: string;
  /** "hash" for hosts that cannot rewrite paths to index.html. */
  readonly VITE_ROUTER?: 'history' | 'hash';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
