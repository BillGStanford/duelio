import { describe, expect, it } from 'vitest';
import { approval, levelFor } from '../src/lib/levels';
import { safeNext } from '../src/lib/client';

describe('levels', () => {
  it('moves up at each threshold', () => {
    expect(levelFor(0).name).toBe('Newcomer');
    expect(levelFor(10).name).toBe('Voter');
    expect(levelFor(5000)).toMatchObject({ name: 'Oracle', progress: 1 });
  });
  it('has no approval without ratings', () => {
    expect(approval(0, 0)).toBeNull();
    expect(approval(3, 1)).toBe(75);
  });
});
describe('safeNext', () => {
  it('only allows paths on this site', () => {
    expect(safeNext('/t/pizza')).toBe('/t/pizza');
    for (const bad of [null, 'https://x.com', '//x.com', '/\\x.com']) expect(safeNext(bad)).toBe('/');
  });
});
