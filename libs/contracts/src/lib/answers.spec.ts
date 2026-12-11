import { isAcceptedAnswer, normalizeAnswer } from './answers';

describe('answers', () => {
  it('ignores capitalization, spacing, and punctuation', () => {
    expect(isAcceptedAnswer('  middle AGED!! ', ['Middle-aged'])).toBe(true);
    expect(isAcceptedAnswer('Tea bag', ['Teabag'])).toBe(true);
    expect(normalizeAnswer("Forget it.")).toBe('forgetit');
  });

  it('accepts alternatives but not typos or empty input', () => {
    expect(isAcceptedAnswer('3-D film', ['3D movie', '3D film'])).toBe(true);
    expect(isAcceptedAnswer('Tuna fsh', ['Tuna fish'])).toBe(false);
    expect(isAcceptedAnswer(' !! ', ['!!'])).toBe(false);
  });
});
