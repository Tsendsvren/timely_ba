import { describe, it, expect } from 'vitest';
import { calculateGrade } from '../src/services/gradeCalc.js';

describe('CourseGrade calculation', () => {
  it('calculates 86 as B with 3.0 grade points', () => {
    expect(
      calculateGrade({
        attendance: 10,
        lab: 27,
        quiz: 25,
        exam: 24,
      })
    ).toEqual({ total: 86, letter: 'B', gradePoint: 3.0 });
  });

  it('treats a missing exam score as zero until entered', () => {
    expect(
      calculateGrade({
        attendance: 10,
        lab: 27,
        quiz: 25,
        exam: null,
      })
    ).toEqual({ total: 62, letter: 'D', gradePoint: 1.0 });
  });
});
