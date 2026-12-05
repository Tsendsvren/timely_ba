import { isValidObjectId } from 'mongoose';
import { forbidden, notFound } from './errors.js';

export const isId = (id) => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id) && isValidObjectId(id);

/** id-аар record олно: байхгүй бол 404, бусдынх бол 403. */
export async function findOwned(Model, id, userId) {
  const doc = isId(id) ? await Model.findById(id) : null;
  if (!doc) throw notFound();
  if (String(doc.user) !== userId) throw forbidden('Бусдын мэдээлэлд хандах эрхгүй');
  return doc;
}
