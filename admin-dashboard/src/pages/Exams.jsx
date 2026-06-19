import { useEffect, useState, useCallback } from 'react';
import {
  BookOpenCheck,
  Plus,
  Trash2,
  Pencil,
  UserPlus,
  X,
  Clock,
  Users,
  Save,
} from 'lucide-react';
import { PageHeader, Card, EmptyState, Spinner } from '../components/ui/Misc.jsx';
import { StatusBadge } from '../components/ui/Badge.jsx';
import { useRealtime } from '../context/RealtimeContext.jsx';
import { dataApi } from '../services/api.js';
import { fmtDateTime } from '../lib/format.js';

const EMPTY = { examName: '', courseName: '', durationMinutes: 60, startTime: '', endTime: '', description: '' };

export default function Exams() {
  const { students } = useRealtime();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null | EMPTY | exam (edit)
  const [selected, setSelected] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [assignStudentId, setAssignStudentId] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setExams(await dataApi.exams());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openExam = async (exam) => {
    setSelected(exam);
    setForm(null);
    const detail = await dataApi.exam(exam._id);
    setAssignments(detail.assignments || []);
  };

  async function saveExam(e) {
    e.preventDefault();
    setError('');
    try {
      if (form._id) {
        await dataApi.updateExam(form._id, form);
      } else {
        await dataApi.createExam(form);
      }
      setForm(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save exam');
    }
  }

  async function removeExam(exam) {
    await dataApi.deleteExam(exam._id);
    if (selected?._id === exam._id) setSelected(null);
    await load();
  }

  async function assign() {
    if (!assignStudentId || !selected) return;
    setError('');
    try {
      await dataApi.assign(selected._id, assignStudentId);
      const detail = await dataApi.exam(selected._id);
      setAssignments(detail.assignments || []);
      setAssignStudentId('');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to assign student');
    }
  }

  async function unassign(id) {
    await dataApi.unassign(id);
    const detail = await dataApi.exam(selected._id);
    setAssignments(detail.assignments || []);
    await load();
  }

  return (
    <div>
      <PageHeader
        title="Exam Management"
        subtitle="Create exams and assign students"
        icon={BookOpenCheck}
        actions={
          <button onClick={() => { setForm({ ...EMPTY }); setSelected(null); }} className="btn-primary px-3 py-2 text-sm">
            <Plus size={16} /> New Exam
          </button>
        }
      />

      {error && (
        <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <Card className="p-0">
            {loading ? (
              <Spinner label="Loading exams…" />
            ) : exams.length === 0 ? (
              <EmptyState title="No exams yet" subtitle="Create your first exam." icon={BookOpenCheck} />
            ) : (
              <ul className="divide-y divide-white/5">
                {exams.map((ex) => (
                  <li key={ex._id}>
                    <button
                      onClick={() => openExam(ex)}
                      className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-white/5 ${
                        selected?._id === ex._id ? 'bg-brand-600/15' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-white">{ex.examName}</p>
                        <p className="truncate text-xs text-slate-400">{ex.courseName || 'No course'}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="badge bg-white/5 text-slate-300 border border-white/10">
                          <Users size={11} /> {ex.assignedCount}
                        </span>
                        <StatusBadge status={ex.status} />
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="lg:col-span-2">
          {form ? (
            <Card>
              <h3 className="mb-4 font-semibold text-white">{form._id ? 'Edit Exam' : 'Create Exam'}</h3>
              <form onSubmit={saveExam} className="space-y-3">
                <Field label="Exam Name" required>
                  <input value={form.examName} onChange={(e) => setForm({ ...form, examName: e.target.value })} className="input" required />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Course Name">
                    <input value={form.courseName} onChange={(e) => setForm({ ...form, courseName: e.target.value })} className="input" />
                  </Field>
                  <Field label="Duration (minutes)">
                    <input type="number" min="1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="input" />
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Start Time">
                    <input type="datetime-local" value={toLocal(form.startTime)} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="input" />
                  </Field>
                  <Field label="End Time">
                    <input type="datetime-local" value={toLocal(form.endTime)} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="input" />
                  </Field>
                </div>
                {form._id && (
                  <Field label="Status">
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input">
                      {['scheduled', 'active', 'completed', 'archived'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label="Description">
                  <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input min-h-[70px]" />
                </Field>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary"><Save size={16} /> {form._id ? 'Save Changes' : 'Create Exam'}</button>
                  <button type="button" onClick={() => setForm(null)} className="btn-ghost">Cancel</button>
                </div>
              </form>
            </Card>
          ) : selected ? (
            <div className="space-y-5">
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white">{selected.examName}</h3>
                    <p className="text-sm text-slate-400">{selected.courseName || 'No course'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setForm({ ...EMPTY, ...selected, startTime: selected.startTime || '', endTime: selected.endTime || '' })} className="btn-ghost px-3 py-2 text-sm">
                      <Pencil size={14} /> Edit
                    </button>
                    <button onClick={() => removeExam(selected)} className="btn-danger px-3 py-2 text-sm">
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Info label="Status" value={selected.status} />
                  <Info label="Duration" value={`${selected.durationMinutes} min`} />
                  <Info label="Start" value={selected.startTime ? fmtDateTime(selected.startTime) : '—'} />
                  <Info label="End" value={selected.endTime ? fmtDateTime(selected.endTime) : '—'} />
                </div>
              </Card>

              <Card>
                <h4 className="mb-3 flex items-center gap-2 font-semibold text-white">
                  <UserPlus size={16} /> Assign Students ({assignments.length})
                </h4>
                <div className="mb-4 flex gap-2">
                  <select value={assignStudentId} onChange={(e) => setAssignStudentId(e.target.value)} className="input flex-1">
                    <option value="">Select a student…</option>
                    {students.map((s) => (
                      <option key={s._id} value={s.studentId}>{s.name} ({s.studentId})</option>
                    ))}
                  </select>
                  <button onClick={assign} disabled={!assignStudentId} className="btn-primary">Assign</button>
                </div>
                {assignments.length === 0 ? (
                  <p className="text-sm text-slate-500">No students assigned yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {assignments.map((a) => (
                      <li key={a._id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                        <span className="text-slate-200">
                          {a.studentName} <span className="font-mono text-xs text-slate-400">({a.studentId})</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={a.status} />
                          <button onClick={() => unassign(a._id)} className="text-slate-500 hover:text-rose-300">
                            <X size={15} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          ) : (
            <Card>
              <EmptyState
                title="Select or create an exam"
                subtitle="Choose an exam to manage assignments, or create a new one."
                icon={Clock}
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, required, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-slate-300">
        {label} {required && <span className="text-rose-400">*</span>}
      </span>
      {children}
    </label>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 truncate text-sm capitalize text-slate-200">{value}</p>
    </div>
  );
}

function toLocal(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}
