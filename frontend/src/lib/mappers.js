// API-ийн хариуг хуудсуудын ашигладаг хэлбэрт хөрвүүлнэ.
export const toTask = (t) => ({ ...t, deadline: t.deadline.slice(0, 10) });

export const toBlock = (b) => ({
  id: b.id, userId: b.userId, taskId: b.taskId, status: b.status,
  date: b.start.slice(0, 10), start: b.start.slice(11, 16), end: b.end.slice(11, 16),
});

export const toGrade = (userId) => (g) => ({
  id: g.id, userId, courseName: g.courseName, credits: g.credits,
  ...g.gradeBreakdown, examEnteredAt: g.examEnteredAt,
});

export const toSession = (s) => ({
  ...s, startedAt: Date.parse(s.startedAt), endedAt: s.endedAt ? Date.parse(s.endedAt) : undefined,
});

export const toSemesters = (list) => {
  const slots = Array(8).fill(null);
  for (const s of list) slots[s.semester - 1] = s;
  return slots;
};

export const taskBody = (v) => ({
  title: v.title, course: v.course || '', kind: v.kind, deadline: v.deadline,
  priority: v.priority, estimatedMinutes: Number(v.estimatedMinutes), notes: v.notes || '',
});
