import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { Progress } from '../components/ui.jsx';
import { spentMinutes } from '../lib/progress.js';

export default function TaskEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, mine, actions } = useApp();

  const task = mine.tasks.find((t) => t.id === id);
  const existsForOther = data.tasks.some((t) => t.id === id);

  if (!task) {
    return (
      <section className="page" data-testid="page-task-edit">
        <div className="card warn">
          <h1>{existsForOther ? 'Энэ даалгаварт хандах эрхгүй (403)' : 'Даалгавар олдсонгүй (404)'}</h1>
          <div className="actions">
            <Link to="/planner" className="btn ghost">Planner руу буцах</Link>
          </div>
        </div>
      </section>
    );
  }

  const onSubmit = (v) => {
    const res = actions.updateTask(id, v);
    if (res.ok) navigate('/planner');
    return res;
  };

  const onDelete = () => {
    const res = actions.deleteTask(id);
    if (res.ok) navigate('/planner');
  };

  const onComplete = () => {
    const res = actions.completeTask(id);
    if (res.ok) {
      const extra = res.cancelledBlocks ? ` · ${res.cancelledBlocks} товлогдсон Study block цуцлагдлаа` : '';
      navigate('/planner', { state: { msg: `Даалгавар дууссан · +${res.pointsEarned} оноо${extra}` } });
    }
  };

  const spent = spentMinutes(task, mine.blocks);
  const taskBlocks = mine.blocks.filter((b) => b.taskId === id);
  const upcoming = taskBlocks.filter((b) => b.status === 'scheduled').length;
  const doneCount = taskBlocks.filter((b) => b.status === 'done').length;

  return (
    <section className="page" data-testid="page-task-edit">
      <div className="page-header">
        <div>
          <h1>Даалгавар засах</h1>
          <p className="muted">{task.course || 'Хичээлгүй'}</p>
        </div>
      </div>
      <TaskForm
        initial={task}
        allowPast
        submitLabel="Хадгалах"
        onSubmit={onSubmit}
        onDelete={onDelete}
        onCancel={() => navigate('/planner')}
      />
      <div className="card" data-testid="task-progress">
        <div className="between">
          <strong>Явц</strong>
          <span className="muted sm">{spent}/{task.estimatedMinutes} мин</span>
        </div>
        <Progress value={Math.min(spent, task.estimatedMinutes)} max={task.estimatedMinutes} tone={spent >= task.estimatedMinutes ? 'grn' : 'pri'} />
        <p className="muted sm">Study block: {doneCount} дууссан · {upcoming} товлогдсон</p>
      </div>
      {task.status === 'completed' ? (
        <p className="notice">Даалгавар дууссан</p>
      ) : (
        <div className="card">
          {spent >= task.estimatedMinutes && (
            <p className="notice" data-testid="task-time-done">Тооцоолсон хугацаа бүрэн хийгдсэн байна — даалгавраа дуусгах уу?</p>
          )}
          <p className="muted sm">
            Дуусгасан гэж тэмдэглэхэд ач холбогдол болон deadline-аас хамаарсан оноо авна.
            {upcoming > 0 && ` Товлогдсон ${upcoming} Study block календараас хасагдана.`}
          </p>
          <button type="button" className="btn pri" onClick={onComplete} data-testid="complete-task">Даалгавар дуусгах</button>
        </div>
      )}
      {/* M04: <MissedBlocksPanel taskId={id} /> энд орно */}
    </section>
  );
}