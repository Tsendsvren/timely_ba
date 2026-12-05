import { Commitment, serializeCommitment } from '../models/Commitment.js';
import { Lesson, expandLesson } from '../models/Lesson.js';
import { StudyBlock, slotOf } from '../models/StudyBlock.js';

/** Хэрэглэгчийн эзэлсэн цагууд: { lessons, commitments, blocks } (scheduler-ийн context). */
export async function scheduleContext(userId) {
  const [lessons, commitments, blocks] = await Promise.all([
    Lesson.find({ user: userId }),
    Commitment.find({ user: userId }),
    StudyBlock.find({ user: userId }),
  ]);
  return {
    lessons: lessons.flatMap(expandLesson),
    commitments: commitments.map(serializeCommitment),
    blocks: blocks.map(slotOf),
  };
}
