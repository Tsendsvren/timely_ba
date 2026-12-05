// Жишээ өгөгдөл (демо, integration scenario). Зөвхөн хоосон санд нэмнэ.
import bcrypt from 'bcryptjs';
import { User } from './models/User.js';
import { ShopItem } from './models/ShopItem.js';
import { Task } from './models/Task.js';
import { StudyBlock, blockTimes } from './models/StudyBlock.js';
import { Commitment } from './models/Commitment.js';
import { Lesson } from './models/Lesson.js';
import { CourseGrade } from './models/CourseGrade.js';
import { SemesterResult } from './models/SemesterResult.js';
import { addDays, today } from './services/dates.js';

export const SHOP_ITEMS = [
  ['Улаан малгай', 'clothes', 200, 'hat-red', { hat: '#EF4444' }],
  ['Нил ягаан өнгө', 'color', 150, 'color-purple', { color: '#8B5CF6' }],
  ['Нарны шил', 'accessory', 300, 'glasses', { glasses: true }],
  ['Ягаан өнгө', 'color', 150, 'color-pink', { color: '#EC4899' }],
  ['Оюутны титэм', 'accessory', 1200, 'crown', { crown: true }],
  ['Ногоон өнгө', 'color', 150, 'color-green', { color: '#22C55E' }],
  ['Цэнхэр малгай', 'clothes', 250, 'hat-blue', { hat: '#3B82F6' }],
  ['Алтан малгай', 'clothes', 500, 'hat-gold', { hat: '#F5A524' }],
].map(([name, type, pricePoints, image, look]) => ({ name, type, pricePoints, imageUrl: `/uploads/${image}.png`, look }));

export async function seedDemo() {
  if (await User.exists({})) return false;
  const hash = (password) => bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS) || 10);
  const day = today();
  const items = (await ShopItem.countDocuments()) ? await ShopItem.find() : await ShopItem.create(SHOP_ITEMS);
  await User.create({ name: 'Админ', email: 'admin@must.edu.mn', passwordHash: await hash('Admin1234'), role: 'admin' });
  const user = await User.create({
    name: 'Болормаа Батаа', email: 'bolormaa@must.edu.mn', passwordHash: await hash('Secret123'),
    points: 1250, pointsLog: [{ date: day, amount: 1250, reason: 'Өмнөх онооны үлдэгдэл', key: 'legacy-balance' }],
    ownedItems: [items[0]._id, items[1]._id], equippedItems: [items[0]._id], gpaTarget: 3.6,
  });
  const u = user._id;
  const task = (title, course, kind, offset, priority, estimatedMinutes) => ({
    user: u, title, course, kind, deadline: new Date(`${addDays(day, offset)}T00:00:00Z`), dateOnly: true, priority, estimatedMinutes,
  });
  const tasks = await Task.create([
    task('Өгөгдлийн сангийн лаб 3 — тайлан', 'Өгөгдлийн сан', 'lab', 1, 'high', 90),
    task('Алгоритмын сорилын бэлтгэл', 'Алгоритм', 'quiz', 4, 'med', 60),
    task('Дискрет математикийн бие даалт', 'Дискрет математик', 'assignment', 8, 'low', 120),
  ]);
  const block = (t, offset, start, end, status = 'scheduled') => ({ user: u, task: tasks[t]._id, ...blockTimes(addDays(day, offset), start, end), status });
  await StudyBlock.create([block(0, 0, '11:00', '12:30'), block(1, 0, '19:30', '21:00'), block(0, -1, '14:00', '15:30', 'missed'), block(1, -1, '11:00', '12:00', 'done')]);
  const commitment = (title, type, daysOfWeek, start, end) => ({ user: u, title, type, recurringPattern: { daysOfWeek }, timeSlot: { start, end } });
  await Commitment.create([
    commitment('Part-time ажил — кофе шоп', 'job', [1], '13:00', '17:00'),
    commitment('Робот клубын уулзалт', 'club', [0, 3], '16:00', '18:00'),
    commitment('Өглөөний гүйлт', 'habit', [0, 1, 2, 3, 4, 5, 6], '07:00', '07:30'),
  ]);
  const lesson = (title, days, start, end, room) => ({ user: u, title, kind: 'lecture', room, days, start, end });
  await Lesson.create([
    lesson('Дискрет математик', [0, 2], '09:00', '10:30', 'Б-203'),
    lesson('Өгөгдлийн сан', [0, 2], '14:00', '15:30', 'Б-105'),
    lesson('Алгоритм', [1, 3], '08:30', '10:00', 'А-301'),
  ]);
  const grade = (courseName, credits, attendance, lab, quiz, exam = null) => ({
    user: u, courseName, courseKey: courseName.toLocaleLowerCase(), credits, gradeBreakdown: { attendance, lab, quiz, exam },
  });
  await CourseGrade.create([grade('Өгөгдлийн сан', 3, 10, 27, 25), grade('Алгоритм', 3, 9, 24, 20), grade('Вэб программчлал', 2, 10, 28, 26, 27)]);
  await SemesterResult.create([[1, 3.2, 15], [2, 3.4, 16], [3, 3.5, 16], [4, 3.6, 15]].map(([semester, gpa, credits]) => ({ user: u, semester, gpa, credits })));
  return true;
}
