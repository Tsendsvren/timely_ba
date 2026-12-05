import { durationMin } from './dates.js';

/**
 * Даалгаварт зарцуулсан хугацаа (минут).
 * Focus Timer-ээр бүртгэсэн хугацаа (actualMinutes) ба "дууссан" Study block-уудын нийт
 * хугацааны аль ихийг нь авна: block дотор focus хийсэн бол давхар тоологдохгүй.
 */
export function spentMinutes(task, blocks) {
  const doneMin = blocks
    .filter((b) => b.taskId === task.id && b.status === 'done')
    .reduce((sum, b) => sum + durationMin(b), 0);
  return Math.max(doneMin, task.actualMinutes || 0);
}

/** Тооцоолсон хугацаанаас үлдсэн минут (0-ээс багагүй) */
export const remainingMinutes = (task, blocks) =>
  Math.max(0, Number(task.estimatedMinutes) - spentMinutes(task, blocks));
