export function safeReturnTo() {
  const raw = new URLSearchParams(window.location.search).get('returnTo');
  if (!raw) return '/';

  try {
    const url = new URL(raw, window.location.origin);
    const path = url.pathname + url.search;
    if (url.origin === window.location.origin && path.startsWith('/') &&
        !path.startsWith('//') && !path.includes('\\')) {
      return path;
    }
  } catch {
    return '/';
  }
  return '/';
}
