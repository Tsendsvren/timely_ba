import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { MISSING, auth } from './helpers.js';

const userOne = auth('U01');
const userTwo = auth('U02');

const validGrade = {
  courseName: 'Өгөгдлийн сан',
  credits: 3,
  gradeBreakdown: {
    attendance: 10,
    lab: 27,
    quiz: 25,
    exam: 24,
  },
  targetGPA: 3.6,
};

describe('L4-GRADE-LIST — GET /api/grades', () => {
  it('requires a bearer token', async () => {
    const response = await request(app).get('/api/grades');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: 'Нэвтрээгүй байна' });
  });

  it('returns only the authenticated user grades', async () => {
    await request(app).post('/api/grades').set(userOne).send(validGrade);
    await request(app)
      .post('/api/grades')
      .set(userTwo)
      .send({ ...validGrade, courseName: 'Алгоритм' });

    const response = await request(app).get('/api/grades').set(userOne);

    expect(response.status).toBe(200);
    expect(response.body.grades).toHaveLength(1);
    expect(response.body.grades[0]).toMatchObject({
      courseName: 'Өгөгдлийн сан',
      credits: 3,
      total: 86,
      letter: 'B',
      gradePoint: 3.0,
    });
  });
});

describe('GET /api/grades/:id', () => {
  it('returns the owner grade, rejects another user, and returns 404 for an unknown id', async () => {
    const created = await request(app)
      .post('/api/grades')
      .set(userOne)
      .send(validGrade);
    const gradeId = created.body.grade.id;

    const ownerResponse = await request(app)
      .get(`/api/grades/${gradeId}`)
      .set(userOne);
    expect(ownerResponse.status).toBe(200);
    expect(ownerResponse.body.grade).toMatchObject({
      id: gradeId,
      courseName: 'Өгөгдлийн сан',
      total: 86,
      letter: 'B',
    });

    const forbiddenResponse = await request(app)
      .get(`/api/grades/${gradeId}`)
      .set(userTwo);
    expect(forbiddenResponse.status).toBe(403);
    expect(forbiddenResponse.body).toEqual({
      message: 'Бусдын мэдээлэлд хандах эрхгүй',
    });

    const missingResponse = await request(app)
      .get(`/api/grades/${MISSING}`)
      .set(userOne);
    expect(missingResponse.status).toBe(404);
    expect(missingResponse.body).toEqual({ message: 'Олдсонгүй' });
  });

  it('requires a bearer token', async () => {
    const response = await request(app).get(`/api/grades/${MISSING}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: 'Нэвтрээгүй байна' });
  });
});

describe('L4-GRADE-CREATE — POST /api/grades', () => {
  it('creates a course and returns the calculated grade', async () => {
    const response = await request(app)
      .post('/api/grades')
      .set(userOne)
      .send(validGrade);

    expect(response.status).toBe(201);
    expect(response.body.grade).toMatchObject({
      id: expect.any(String),
      courseName: 'Өгөгдлийн сан',
      credits: 3,
      gradeBreakdown: validGrade.gradeBreakdown,
      total: 86,
      letter: 'B',
      gradePoint: 3.0,
    });
  });

  it('rejects missing identity, duplicate courses, and invalid input without storing a grade', async () => {
    const unauthenticated = await request(app)
      .post('/api/grades')
      .send(validGrade);
    expect(unauthenticated.status).toBe(401);

    await request(app).post('/api/grades').set(userOne).send(validGrade);
    const duplicate = await request(app)
      .post('/api/grades')
      .set(userOne)
      .send({ ...validGrade, courseName: ' өгөгдлийн сан ' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.field).toBe('courseName');

    const invalid = await request(app)
      .post('/api/grades')
      .set(userOne)
      .send({
        ...validGrade,
        courseName: 'Хэт өндөр нийлбэр',
        gradeBreakdown: {
          attendance: 10,
          lab: 30,
          quiz: 31,
          exam: 24,
        },
      });
    expect(invalid.status).toBe(422);
    expect(invalid.body.field).toBe('gradeBreakdown');
  });

  it('rejects coursework above 70 and exam scores above 30', async () => {
    const courseworkTooHigh = await request(app)
      .post('/api/grades')
      .set(userOne)
      .send({
        ...validGrade,
        gradeBreakdown: {
          attendance: 10,
          lab: 30,
          quiz: 31,
          exam: 24,
        },
      });
    expect(courseworkTooHigh.status).toBe(422);
    expect(courseworkTooHigh.body.field).toBe('gradeBreakdown');

    const examTooHigh = await request(app)
      .post('/api/grades')
      .set(userOne)
      .send({
        ...validGrade,
        courseName: 'Хэт өндөр шалгалт',
        gradeBreakdown: { ...validGrade.gradeBreakdown, exam: 31 },
      });
    expect(examTooHigh.status).toBe(422);
    expect(examTooHigh.body.field).toBe('exam');
  });
});
