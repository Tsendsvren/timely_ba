import { registerStore } from './registry.js';

let grades = [];
let seq = 0;

registerStore(() => {
  grades = [];
  seq = 0;
});

export const listGradesForUser = (userId) =>
  grades.filter((grade) => grade.userId === userId);

export const findGradeById = (id) =>
  grades.find((grade) => grade.id === id) || null;

export const hasCourseForUser = (userId, courseName) =>
  grades.some(
    (grade) =>
      grade.userId === userId
      && grade.courseName.toLocaleLowerCase() === courseName.toLocaleLowerCase()
  );

export function insertGrade({ userId, courseName, credits, gradeBreakdown, targetGPA }) {
  const grade = {
    id: `G${String(++seq).padStart(3, '0')}`,
    userId,
    courseName,
    credits,
    gradeBreakdown,
    ...(targetGPA === undefined ? {} : { targetGPA }),
  };
  grades.push(grade);
  return grade;
}
