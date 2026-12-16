import type { Api } from './api';
import { httpApi } from './http';
import { LocalApi } from './local/LocalApi';

/**
 * VITE_API_MODE=local runs the whole store in the browser (demo / design
 * review). Anything else talks to the Express API.
 */
export const isDemo = import.meta.env.VITE_API_MODE === 'local';
export const api: Api = isDemo ? new LocalApi() : httpApi;
export { ApiError } from './api';
export type { Api } from './api';
