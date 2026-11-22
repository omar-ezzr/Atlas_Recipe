import { parseVideoUrl } from './video-url.util';

describe('parseVideoUrl', () => {
  it('constructs fixed provider embeds from common formats', () => {
    const cases: [string, string][] = [
      ['https://www.youtube.com/watch?t=3&v=abcdefghijk', 'https://www.youtube-nocookie.com/embed/abcdefghijk'],
      ['https://youtu.be/abcdefghijk?t=3', 'https://www.youtube-nocookie.com/embed/abcdefghijk'],
      ['https://youtube.com/shorts/abcdefghijk', 'https://www.youtube-nocookie.com/embed/abcdefghijk'],
      ['https://youtube.com/live/abcdefghijk', 'https://www.youtube-nocookie.com/embed/abcdefghijk'],
      ['https://www.dailymotion.com/video/x123abc', 'https://www.dailymotion.com/embed/video/x123abc'],
      ['https://dai.ly/x123abc', 'https://www.dailymotion.com/embed/video/x123abc'],
      ['https://vimeo.com/123456/abcdef', 'https://player.vimeo.com/video/123456?h=abcdef'],
      ['https://player.vimeo.com/video/123456?h=abcdef', 'https://player.vimeo.com/video/123456?h=abcdef']
    ];
    cases.forEach(([url, expected]) => expect(parseVideoUrl(url)?.embedUrl).toBe(expected));
  });

  it('allows safe external links without constructing an iframe', () => {
    expect(parseVideoUrl('https://video.example.org/watch/1')?.embedUrl).toBeNull();
    expect(parseVideoUrl('https://youtube.com.evil.test/watch?v=abcdefghijk')?.embedUrl).toBeNull();
  });

  it('rejects unsafe and local URLs', () => {
    ['http://example.org', 'javascript:alert(1)', 'https://user:pass@example.org', 'https://localhost/video',
      'https://127.0.0.1/video', 'https://10.0.0.1/video', 'https://[::1]/video', '<iframe></iframe>']
      .forEach(url => expect(parseVideoUrl(url)).toBeNull());
  });
});
