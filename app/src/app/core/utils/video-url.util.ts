export interface VideoLink { url: string; provider: string | null; embedUrl: string | null }

// Never use an arbitrary URL as an iframe source. IDs are restricted before constructing one.
export function parseVideoUrl(value: string | null | undefined): VideoLink | null {
  const input = value?.trim();
  if (!input || input.length > 2048 || !/^https:\/\//i.test(input) || /[\s<>\\\u0000-\u001f\u007f]/.test(input)) return null;
  if (input.slice(8).split(/[/?#]/, 1)[0].includes('@')) return null;
  let url: URL;
  try { url = new URL(input); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || /\.(localhost|local|internal)$/.test(host)) return null;
  if (host.startsWith('[')) {
    const address = host.slice(1, -1);
    if (address.startsWith('::') || /^f[cd]/.test(address) || /^fe[89a-f]/.test(address) || /^ff/.test(address)) return null;
    return { url: url.href, provider: null, embedUrl: null };
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const [a, b] = host.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return null;
  } else if (!host.includes('.')) return null;

  const parts = url.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(host)) {
    id = host === 'youtu.be' ? parts[0] : parts[0] === 'watch' ? url.searchParams.get('v') :
      ['shorts', 'live', 'embed'].includes(parts[0]) ? parts[1] : null;
    if (id && /^[\w-]{11}$/.test(id)) return { url: url.href, provider: 'YouTube', embedUrl: `https://www.youtube-nocookie.com/embed/${id}` };
  } else if (['dailymotion.com', 'www.dailymotion.com', 'm.dailymotion.com', 'dai.ly'].includes(host)) {
    id = host === 'dai.ly' ? parts[0] : parts[0] === 'video' ? parts[1] : null;
    if (id && /^[a-zA-Z0-9]+$/.test(id)) return { url: url.href, provider: 'Dailymotion', embedUrl: `https://www.dailymotion.com/embed/video/${id}` };
  } else if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
    id = host === 'player.vimeo.com' && parts[0] === 'video' ? parts[1] : parts[0];
    if (id && /^\d+$/.test(id)) {
      // Vimeo unlisted links carry a privacy hash, which is required by the player.
      const hash = url.searchParams.get('h') || (parts.length === 2 && host !== 'player.vimeo.com' ? parts[1] : null);
      if (hash && !/^[a-zA-Z0-9]+$/.test(hash)) return { url: url.href, provider: null, embedUrl: null };
      return { url: url.href, provider: 'Vimeo', embedUrl: `https://player.vimeo.com/video/${id}${hash ? `?h=${hash}` : ''}` };
    }
  }
  return { url: url.href, provider: null, embedUrl: null };
}
