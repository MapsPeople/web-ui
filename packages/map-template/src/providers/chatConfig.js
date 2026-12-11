import { resolveChatApiUrl } from './resolveChatApiUrl';

export const API_BASE_URL = resolveChatApiUrl(import.meta.env.VITE_CHAT_API_URL);
export const DEBUG = import.meta.env.VITE_GEMINI_DEBUG === 'true';
