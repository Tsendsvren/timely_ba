export const SCALE = [
  { letter: 'A+', min: 95, gradePoint: 4.0 },
  { letter: 'A', min: 90, gradePoint: 3.7 },
  { letter: 'B+', min: 87, gradePoint: 3.3 },
  { letter: 'B', min: 83, gradePoint: 3.0 },
  { letter: 'B', min: 80, gradePoint: 2.7 },
  { letter: 'C+', min: 77, gradePoint: 2.3 },
  { letter: 'C', min: 73, gradePoint: 2.0 },
  { letter: 'C', min: 70, gradePoint: 1.7 },
  { letter: 'D', min: 65, gradePoint: 1.3 },
  { letter: 'D', min: 60, gradePoint: 1.0 },
  { letter: 'F', min: 0, gradePoint: 0 },
];

export function calculateGrade(gradeBreakdown) {
  const base =
    gradeBreakdown.attendance + gradeBreakdown.lab + gradeBreakdown.quiz;
  const exam = gradeBreakdown.exam ?? 0;
  const total = base + exam;
  const grade = SCALE.find((entry) => total >= entry.min);

  return {
    total,
    letter: grade.letter,
    gradePoint: grade.gradePoint,
  };
}

const breakdownOf = ({ gradeBreakdown: b }) => ({
  attendance: b.attendance, lab: b.lab, quiz: b.quiz, exam: b.exam ?? null,
});

/** Үсгэн дүн бүрт шалгалтаас хэдэн оноо хэрэгтэй вэ. */
export function neededExam(gradeBreakdown) {
  const base = gradeBreakdown.attendance + gradeBreakdown.lab + gradeBreakdown.quiz;
  return SCALE.filter((s) => s.letter !== 'F').map((s) => {
    const exam = Math.max(0, s.min - base);
    return { letter: s.letter, gradePoint: s.gradePoint, exam, possible: exam <= 30 };
  });
}

export function serializeGrade(grade) {
  return {
    id: grade.id,
    courseName: grade.courseName,
    credits: grade.credits,
    gradeBreakdown: breakdownOf(grade),
    ...(grade.targetGPA === undefined || grade.targetGPA === null ? {} : { targetGPA: grade.targetGPA }),
    ...(grade.examEnteredAt ? { examEnteredAt: grade.examEnteredAt } : {}),
    ...calculateGrade(breakdownOf(grade)),
  };
}
