import { User } from '../models/User.js';

/** Оноо нэг л удаа олгоно (key давхардахгүй), атом шинэчлэлт. Олгосон оноог буцаана. */
export async function awardPoints(userId, entry) {
  if (!(entry.amount > 0)) return 0;
  const res = await User.updateOne(
    { _id: userId, 'pointsLog.key': { $ne: entry.key } },
    { $inc: { points: entry.amount }, $push: { pointsLog: entry } },
  );
  return res.modifiedCount ? entry.amount : 0;
}
