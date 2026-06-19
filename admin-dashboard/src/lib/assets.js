const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5055';

/**
 * Resolve an uploads path (e.g. "/uploads/screenshots/..") returned by the
 * API into an absolute URL the browser can load. Pass-through for data URLs
 * and absolute http(s) URLs.
 */
export function assetUrl(pathOrUrl) {
  if (!pathOrUrl) return '';
  if (/^(data:|https?:)/.test(pathOrUrl)) return pathOrUrl;
  return `${SOCKET_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export default assetUrl;
