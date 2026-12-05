import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import { TODAY } from '../lib/dates.js';
import TaskForm from '../components/TaskForm.jsx';
import { settle } from '../lib/settle.js';

export default function TaskNew() {
  const { actions } = useApp();
  const navigate = useNavigate();

  const onSubmit = (v) => {
    // Шинэ даалгаврыг planner-т дамжуулж, өөрөө байрлуулах формд урьдчилан сонгоно
    return settle(actions.addTask(v), (res) => {
      if (res.ok) navigate('/planner', { state: { newTaskId: res.task.id } });
      return res;
    });
  };

  return (
    <section className="page" data-testid="page-task-new">
      <div className="page-header">
        <div>
          <h1>Шинэ даалгавар</h1>
          <p className="muted">Deadline, хугацаагаа оруулбал planner study block санал болгоно. Мөн 7 хоногийн аль ч өдөрт өөрөө байрлуулж болно.</p>
        </div>
      </div>
      <TaskForm today={TODAY} submitLabel="Нэмэх" onSubmit={onSubmit} onCancel={() => navigate('/planner')} />
    </section>
  );
}