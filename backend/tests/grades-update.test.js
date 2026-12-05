// TML-GRADES, TML-GPA (M05)
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { auth } from './helpers.js';

const as = (method, url, user = 'U01') => request(app)[method](url).set(auth(user));
const make = async () => (await as('post', '/api/grades').send({ courseName: 'ӨС', credits: 3, gradeBreakdown: { attendance: 10, lab: 27, quiz: 25 } })).body.grade;

describe('TML-GRADES — PATCH/DELETE/what-if', () => {
  it('хэсэгчлэн засна; 70-аас хэтэрвэл 422', async () => {
    const g = await make();
    const res = await as('patch', `/api/grades/${g.id}`).send({ gradeBreakdown: { lab: 28 } });
    expect(res.body.grade.gradeBreakdown).toMatchObject({ attendance: 10, lab: 28, quiz: 25 });
    expect((await as('patch', `/api/grades/${g.id}`).send({ gradeBreakdown: { quiz: 40 } })).status).toBe(422);
  });

  it('what-if хадгалахгүй; exam=31 422; бусдынх 403; устгах 204', async () => {
    const g = await make();
    const res = await as('post', `/api/grades/${g.id}/what-if`).send({ exam: 24 });
    expect(res.body).toMatchObject({ total: 86, letter: 'B' });
    expect((await as('get', `/api/grades/${g.id}`)).body.grade.total).toBe(62);
    expect((await as('post', `/api/grades/${g.id}/what-if`).send({ exam: 31 })).status).toBe(422);
    expect((await as('delete', `/api/grades/${g.id}`, 'U02')).status).toBe(403);
    await as('delete', `/api/grades/${g.id}`).expect(204);
  });
});

describe('TML-GPA', () => {
  it('улирал оруулах, зорилт тооцох, semester=9 422', async () => {
    const put = await as('put', '/api/semesters/1').send({ gpa: 3.2, credits: 15 });
    expect(put.status).toBe(200);
    expect(put.body.currentGPA).toBe(3.2);
    const goal = await as('get', '/api/gpa-goal?target=3.6');
    expect(goal.body).toMatchObject({ currentGPA: 3.2, remainingSemesters: 7, feasible: true });
    expect((await as('get', '/api/gpa-goal?target=5')).status).toBe(422);
    expect((await as('put', '/api/semesters/9').send({ gpa: 3, credits: 15 })).status).toBe(422);
  });
});
