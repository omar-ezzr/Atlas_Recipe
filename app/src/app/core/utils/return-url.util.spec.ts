import { safeReturnUrl } from './return-url.util';

describe('safeReturnUrl', () => {
  it('preserves internal destinations and rejects external URLs', () => {
    expect(safeReturnUrl('/recipes/123?source=home')).toBe('/recipes/123?source=home');
    expect(safeReturnUrl('//evil.example/path')).toBe('/recipes');
    expect(safeReturnUrl('/\\evil.example')).toBe('/recipes');
    expect(safeReturnUrl('https://evil.example')).toBe('/recipes');
  });
});
