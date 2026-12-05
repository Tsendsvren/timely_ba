import { describe, it, expect } from 'vitest';
import { requireDate, requireNumber, requireOneOf, requireString } from '../src/lib/validate.js';
import { ApiError } from '../src/lib/errors.js';

const fails = (fn, field) => {
  try { fn(); } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(422);
    expect(e.field).toBe(field);
    return;
  }
  throw new Error('validationError шидэх ёстой байсан');
};

describe('lib/validate — нийтлэг дүрмүүд (бусад гишүүд ашиглана)', () => {
  it('requireString: trim хийж буцаана, хоосонд 422', () => {
    expect(requireString({ title: '  Тэрэлж ' }, 'title')).toBe('Тэрэлж');
    fails(() => requireString({ title: '   ' }, 'title'), 'title');
    fails(() => requireString({}, 'title'), 'title');
  });

  it('requireNumber: хүрээ, бүхэл тоо, тоон string', () => {
    expect(requireNumber({ lat: '47.9' }, 'lat', { min: -90, max: 90 })).toBe(47.9);
    expect(requireNumber({ lat: 90 }, 'lat', { min: -90, max: 90 })).toBe(90);
    fails(() => requireNumber({ lat: 200 }, 'lat', { min: -90, max: 90 }), 'lat');
    fails(() => requireNumber({ n: 1.5 }, 'n', { integer: true }), 'n');
    fails(() => requireNumber({ n: 'abc' }, 'n'), 'n');
    fails(() => requireNumber({ n: '' }, 'n'), 'n');
  });

  it('requireDate: бодит огноо л хүлээн авна', () => {
    expect(requireDate({ d: '2026-12-31' }, 'd')).toBe('2026-12-31');
    fails(() => requireDate({ d: '2026-02-31' }, 'd'), 'd');
    fails(() => requireDate({ d: '31/12/2026' }, 'd'), 'd');
  });

  it('requireOneOf', () => {
    expect(requireOneOf({ p: 'high' }, 'p', ['high', 'med', 'low'])).toBe('high');
    fails(() => requireOneOf({ p: 'x' }, 'p', ['high', 'med', 'low']), 'p');
  });
});
