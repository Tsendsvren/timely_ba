import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { ITEM, auth } from './helpers.js';

describe('L4-SHOP-LIST — GET /api/shop/items', () => {
  it('requires a bearer token', async () => {
    const response = await request(app).get('/api/shop/items');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: 'Нэвтрээгүй байна' });
  });

  it('returns active items with ownership scoped to the user', async () => {
    const memberResponse = await request(app)
      .get('/api/shop/items')
      .set(auth('U01'));
    const otherResponse = await request(app)
      .get('/api/shop/items')
      .set(auth('U02'));

    expect(memberResponse.status).toBe(200);
    expect(memberResponse.body.items).toHaveLength(8);
    expect(memberResponse.body.items.find((item) => item.id === ITEM.S01).owned).toBe(true);
    expect(otherResponse.body.items.find((item) => item.id === ITEM.S01).owned).toBe(false);
  });

  it('filters by item type and rejects an unknown type', async () => {
    const filtered = await request(app)
      .get('/api/shop/items?type=color')
      .set(auth('U01'));
    expect(filtered.status).toBe(200);
    expect(filtered.body.items).toHaveLength(3);
    expect(filtered.body.items.every((item) => item.type === 'color')).toBe(true);

    const invalid = await request(app)
      .get('/api/shop/items?type=food')
      .set(auth('U01'));
    expect(invalid.status).toBe(422);
    expect(invalid.body.field).toBe('type');
  });
});
