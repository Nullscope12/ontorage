import React, { useMemo, useState } from 'react';
import {
  KanbanSquare,
  Table2,
  CalendarDays,
  List,
  Plus,
  Search,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Play,
  FileText,
  X,
  Calendar,
} from 'lucide-react';
import type {
  MediaItem,
  PageMeta,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types';
import {
  PRIORITY_META,
  TASK_STATUS_META,
  TASK_STATUS_ORDER,
  formatShortDate,
  isOverdue,
} from '../lib/platforms';

type PlannerViewMode = 'board' | 'table' | 'calendar' | 'list';

interface PlannerViewProps {
  tasks: TaskItem[];
  pages: PageMeta[];
  media: MediaItem[];
  embedded?: boolean;
  onCreateTask: (data: Partial<TaskItem>) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onOpenPage: (pageId: string) => void;
  onOpenTheatre: (item: MediaItem) => void;
}

export function PlannerView({
  tasks,
  pages,
  media,
  embedded = false,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onOpenPage,
  onOpenTheatre,
}: PlannerViewProps) {
  const [mode, setMode] = useState<PlannerViewMode>('board');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropCol, setDropCol] = useState<TaskStatus | null>(null);
  const [inlineAddCol, setInlineAddCol] = useState<TaskStatus | null>(null);
  const [inlineTitle, setInlineTitle] = useState('');
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const pageById = useMemo(() => new Map(pages.map((p) => [p.id, p])), [pages]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return `${t.title} ${t.description} ${t.tags.join(' ')}`.toLowerCase().includes(q);
    });
  }, [tasks, search, priorityFilter]);

  const handleQuickCreate = async (status: TaskStatus, dueDate?: string | null) => {
    const title = inlineTitle.trim();
    if (!title) {
      setInlineAddCol(null);
      return;
    }
    setInlineTitle('');
    setInlineAddCol(null);
    await onCreateTask({ title, status, priority: 'medium', dueDate: dueDate || null });
  };

  const handleDropOnColumn = async (status: TaskStatus) => {
    setDropCol(null);
    if (!draggingId) return;
    const task = tasks.find((t) => t.id === draggingId);
    setDraggingId(null);
    if (task && task.status !== status) {
      await onUpdateTask(task.id, { status });
    }
  };

  const renderKanban = () => (
    <div className={`grid gap-3 pb-4 ${embedded ? 'grid-cols-1 md:grid-cols-3 xl:grid-cols-5' : 'grid-cols-1 md:grid-cols-3 xl:grid-cols-5'} items-start`}>
      {TASK_STATUS_ORDER.map((status) => {
        const meta = TASK_STATUS_META[status];
        const colTasks = filtered.filter((t) => t.status === status);
        const isOver = dropCol === status;

        return (
          <div
            key={status}
            onDragOver={(e) => {
              e.preventDefault();
              setDropCol(status);
            }}
            onDragLeave={() => setDropCol((prev) => (prev === status ? null : prev))}
            onDrop={(e) => {
              e.preventDefault();
              handleDropOnColumn(status);
            }}
            className={`rounded-xl p-2.5 flex flex-col gap-2 min-h-[220px] border transition-colors ${
              isOver
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
            }`}
          >
            <div className="px-1 py-0.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.dot }} />
                <span className="text-[12.5px] font-semibold text-[var(--ink)]">{meta.label}</span>
                <span className="text-[11px] font-mono-ui text-[var(--ink-muted)] tabular-nums">
                  {colTasks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInlineAddCol(status);
                  setInlineTitle('');
                }}
                className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {colTasks.map((t) => {
              const pMeta = PRIORITY_META[t.priority];
              const linkedMedia = t.mediaId ? mediaById.get(t.mediaId) : undefined;
              const linkedPage = t.pageId ? pageById.get(t.pageId) : undefined;

              return (
                <div
                  key={t.id}
                  draggable
                  onDragStart={() => setDraggingId(t.id)}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDropCol(null);
                  }}
                  onClick={() => setEditingTask(t)}
                  className={`p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] cursor-pointer transition-all flex flex-col gap-2 ${
                    draggingId === t.id ? 'opacity-40' : ''
                  }`}
                >
                  <div className="text-[13px] font-medium text-[var(--ink)] leading-snug">
                    {t.title}
                  </div>
                  {t.description ? (
                    <div className="text-[11.5px] text-[var(--ink-muted)] line-clamp-2">
                      {t.description}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-medium"
                      style={{ color: pMeta.color, backgroundColor: pMeta.bg }}
                    >
                      {pMeta.label}
                    </span>
                    {t.dueDate ? (
                      <span
                        className={`inline-flex items-center gap-1 text-[10.5px] font-mono-ui tabular-nums ${
                          isOverdue(t.dueDate) && t.status !== 'done'
                            ? 'text-[var(--danger)]'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        <Calendar className="w-2.5 h-2.5" />
                        {formatShortDate(t.dueDate)}
                      </span>
                    ) : null}
                  </div>

                  {(linkedMedia || linkedPage) ? (
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
                      {linkedMedia ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenTheatre(linkedMedia);
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] cursor-pointer hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
                        >
                          <Play className="w-2.5 h-2.5 fill-current" /> Watch clip
                        </button>
                      ) : null}
                      {linkedPage ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPage(linkedPage.id);
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-hover)] text-[var(--ink-secondary)] text-[10.5px] cursor-pointer hover:text-[var(--ink)] max-w-[130px] truncate"
                        >
                          <FileText className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{linkedPage.title}</span>
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {inlineAddCol === status ? (
              <div className="flex flex-col gap-1.5 p-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-canvas)]">
                <input
                  autoFocus
                  type="text"
                  value={inlineTitle}
                  onChange={(e) => setInlineTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleQuickCreate(status);
                    if (e.key === 'Escape') setInlineAddCol(null);
                  }}
                  placeholder="Task title…"
                  className="bg-transparent border-0 text-[13px] text-[var(--ink)] outline-none"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInlineAddCol(null)}
                    className="px-2 py-0.5 rounded text-[11px] btn-ghost cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickCreate(status)}
                    className="px-2.5 py-0.5 rounded text-[11px] btn-primary cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setInlineAddCol(status);
                  setInlineTitle('');
                }}
                className="w-full py-1.5 rounded-lg text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  const renderTable = () => (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] text-left text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
            <th className="py-2.5 px-4 font-semibold">Task</th>
            <th className="py-2.5 px-3 font-semibold w-[140px]">Status</th>
            <th className="py-2.5 px-3 font-semibold w-[120px]">Priority</th>
            <th className="py-2.5 px-3 font-semibold w-[150px]">Due Date</th>
            <th className="py-2.5 px-3 font-semibold w-[140px]">Clip / Page</th>
            <th className="py-2.5 px-3 w-[44px]" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {filtered.map((t) => {
            const linkedMedia = t.mediaId ? mediaById.get(t.mediaId) : undefined;
            const linkedPage = t.pageId ? pageById.get(t.pageId) : undefined;
            return (
              <tr key={t.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                <td className="py-2 px-4">
                  <button
                    type="button"
                    onClick={() => setEditingTask(t)}
                    className="text-left font-medium text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    {t.title}
                  </button>
                </td>
                <td className="py-2 px-3">
                  <select
                    value={t.status}
                    onChange={(e) => onUpdateTask(t.id, { status: e.target.value as TaskStatus })}
                    className="input-field rounded-md px-2 py-1 text-[12px]"
                  >
                    {TASK_STATUS_ORDER.map((s) => (
                      <option key={s} value={s} className="bg-[var(--bg-elevated)]">
                        {TASK_STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-2 px-3">
                  <select
                    value={t.priority}
                    onChange={(e) => onUpdateTask(t.id, { priority: e.target.value as TaskPriority })}
                    className="input-field rounded-md px-2 py-1 text-[12px]"
                  >
                    {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => (
                      <option key={p} value={p} className="bg-[var(--bg-elevated)]">
                        {PRIORITY_META[p].label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-2 px-3">
                  <input
                    type="date"
                    value={t.dueDate || ''}
                    onChange={(e) => onUpdateTask(t.id, { dueDate: e.target.value || null })}
                    className="input-field rounded-md px-2 py-1 text-[12px] font-mono-ui"
                  />
                </td>
                <td className="py-2 px-3">
                  <div className="flex items-center gap-1.5">
                    {linkedMedia ? (
                      <button
                        type="button"
                        onClick={() => onOpenTheatre(linkedMedia)}
                        className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" /> Play
                      </button>
                    ) : null}
                    {linkedPage ? (
                      <button
                        type="button"
                        onClick={() => onOpenPage(linkedPage.id)}
                        className="px-2 py-0.5 rounded bg-[var(--bg-active)] text-[var(--ink-secondary)] text-[11px] cursor-pointer truncate max-w-[90px]"
                      >
                        {linkedPage.title}
                      </button>
                    ) : null}
                  </div>
                </td>
                <td className="py-2 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => onDeleteTask(t.id)}
                    className="p-1 rounded text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderCalendar = () => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayIso = new Date().toISOString().slice(0, 10);
    const cells: Array<{ day: number | null; iso?: string }> = [];

    for (let i = 0; i < firstDay; i += 1) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }

    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="text-[14px] font-semibold text-[var(--ink)]">
            {calMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCalMonth(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              }}
              className="px-2.5 py-1 rounded-lg text-[12px] btn-ghost cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setCalMonth(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg btn-ghost cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-2 px-2.5 text-center border-r last:border-r-0 border-[var(--border-subtle)]">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell, idx) => {
            const dayTasks = cell.iso ? filtered.filter((t) => t.dueDate === cell.iso) : [];
            const isToday = cell.iso === todayIso;
            return (
              <div
                key={idx}
                className="min-h-[108px] p-2 border-r border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 flex flex-col gap-1 group"
              >
                {cell.day ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[11.5px] font-mono-ui w-6 h-6 rounded-full flex items-center justify-center ${
                          isToday
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onCreateTask({
                            title: 'New scheduled task',
                            status: 'todo',
                            priority: 'medium',
                            dueDate: cell.iso,
                          })
                        }
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] cursor-pointer"
                        title="Add task on this date"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {dayTasks.map((t) => {
                      const sMeta = TASK_STATUS_META[t.status];
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setEditingTask(t)}
                          className="w-full text-left px-1.5 py-1 rounded text-[11px] truncate cursor-pointer border border-transparent hover:border-[var(--border-strong)]"
                          style={{ backgroundColor: sMeta.bg, color: sMeta.text }}
                        >
                          {t.title}
                        </button>
                      );
                    })}
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderList = () => (
    <div className="flex flex-col gap-4">
      {TASK_STATUS_ORDER.map((status) => {
        const meta = TASK_STATUS_META[status];
        const group = filtered.filter((t) => t.status === status);
        if (group.length === 0) return null;
        return (
          <div key={status} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-4 py-2 border-b border-[var(--border-subtle)] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.dot }} />
              <span className="text-[12.5px] font-semibold text-[var(--ink)]">{meta.label}</span>
              <span className="text-[11px] font-mono-ui text-[var(--ink-muted)]">{group.length}</span>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {group.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setEditingTask(t)}
                  className="px-4 py-2.5 flex items-center gap-3 hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <span className="flex-1 text-[13.5px] text-[var(--ink)] truncate">{t.title}</span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10.5px] font-medium"
                    style={{
                      color: PRIORITY_META[t.priority].color,
                      backgroundColor: PRIORITY_META[t.priority].bg,
                    }}
                  >
                    {PRIORITY_META[t.priority].label}
                  </span>
                  {t.dueDate ? (
                    <span className="text-[11.5px] font-mono-ui text-[var(--ink-muted)]">
                      {formatShortDate(t.dueDate)}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className={embedded ? 'flex flex-col gap-3' : 'h-full overflow-y-auto'}>
      <div className={embedded ? 'flex flex-col gap-3' : 'max-w-[1380px] mx-auto px-6 sm:px-8 py-8 flex flex-col gap-5 animate-in'}>
        {!embedded ? (
          <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="font-editorial text-[40px] font-normal leading-none m-0 text-[var(--ink)]">
                Planner
              </h1>
              <p className="text-[13px] text-[var(--ink-muted)] mt-1.5 mb-0">
                Organize tasks across Kanban, Table, Calendar, and List — link any card to a page or playable clip.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await onCreateTask({ title: 'New task', status: 'todo', priority: 'medium' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] btn-primary cursor-pointer self-start"
            >
              <Plus className="w-4 h-4" /> New Task
            </button>
          </header>
        ) : null}

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 gap-0.5">
            {(
              [
                { id: 'board', label: 'Board', icon: <KanbanSquare className="w-3.5 h-3.5" /> },
                { id: 'table', label: 'Table', icon: <Table2 className="w-3.5 h-3.5" /> },
                { id: 'calendar', label: 'Calendar', icon: <CalendarDays className="w-3.5 h-3.5" /> },
                { id: 'list', label: 'List', icon: <List className="w-3.5 h-3.5" /> },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setMode(v.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer ${
                  mode === v.id
                    ? 'bg-[var(--bg-active)] text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-secondary)]'
                }`}
              >
                {v.icon}
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter tasks…"
                className="input-field rounded-lg pl-8 pr-3 py-1.5 text-[12.5px] w-[180px]"
              />
            </div>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
              className="input-field rounded-lg px-2.5 py-1.5 text-[12.5px]"
            >
              <option value="all" className="bg-[var(--bg-elevated)]">All priorities</option>
              {(['urgent', 'high', 'medium', 'low'] as TaskPriority[]).map((p) => (
                <option key={p} value={p} className="bg-[var(--bg-elevated)]">
                  {PRIORITY_META[p].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {mode === 'board'
          ? renderKanban()
          : mode === 'table'
          ? renderTable()
          : mode === 'calendar'
          ? renderCalendar()
          : renderList()}
      </div>

      {/* Task Editor Modal */}
      {editingTask ? (
        <TaskEditModal
          task={editingTask}
          pages={pages}
          media={media}
          onClose={() => setEditingTask(null)}
          onSave={async (patch) => {
            await onUpdateTask(editingTask.id, patch);
            setEditingTask((prev) => (prev ? { ...prev, ...patch } : null));
          }}
          onDelete={async () => {
            await onDeleteTask(editingTask.id);
            setEditingTask(null);
          }}
          onOpenTheatre={onOpenTheatre}
          onOpenPage={onOpenPage}
        />
      ) : null}
    </div>
  );
}

function TaskEditModal({
  task,
  pages,
  media,
  onClose,
  onSave,
  onDelete,
  onOpenTheatre,
  onOpenPage,
}: {
  task: TaskItem;
  pages: PageMeta[];
  media: MediaItem[];
  onClose: () => void;
  onSave: (patch: Partial<TaskItem>) => Promise<void>;
  onDelete: () => Promise<void>;
  onOpenTheatre: (item: MediaItem) => void;
  onOpenPage: (pageId: string) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const linkedMedia = task.mediaId ? media.find((m) => m.id === task.mediaId) : undefined;
  const linkedPage = task.pageId ? pages.find((p) => p.id === task.pageId) : undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[520px] rounded-2xl surface-elevated overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <span className="text-[12.5px] font-semibold text-[var(--ink-secondary)]">Edit Task</span>
          <button type="button" onClick={onClose} className="p-1 rounded-lg btn-ghost cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 flex flex-col gap-3.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title !== task.title && onSave({ title: title.trim() })}
            className="bg-transparent border-0 text-[18px] font-semibold text-[var(--ink)] outline-none focus:bg-[var(--bg-hover)] rounded px-1 py-1"
          />

          <div className="grid grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[var(--ink-muted)]">Status</span>
              <select
                value={task.status}
                onChange={(e) => onSave({ status: e.target.value as TaskStatus })}
                className="input-field rounded-lg px-2 py-1.5 text-[12.5px]"
              >
                {TASK_STATUS_ORDER.map((s) => (
                  <option key={s} value={s} className="bg-[var(--bg-elevated)]">
                    {TASK_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[var(--ink-muted)]">Priority</span>
              <select
                value={task.priority}
                onChange={(e) => onSave({ priority: e.target.value as TaskPriority })}
                className="input-field rounded-lg px-2 py-1.5 text-[12.5px]"
              >
                {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => (
                  <option key={p} value={p} className="bg-[var(--bg-elevated)]">
                    {PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[var(--ink-muted)]">Due Date</span>
              <input
                type="date"
                value={task.dueDate || ''}
                onChange={(e) => onSave({ dueDate: e.target.value || null })}
                className="input-field rounded-lg px-2 py-1.5 text-[12px] font-mono-ui"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--ink-muted)]">Notes</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => description !== task.description && onSave({ description })}
              rows={3}
              placeholder="Add context, links, or next actions…"
              className="input-field rounded-lg px-3 py-2 text-[13px] resize-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[var(--ink-muted)]">Linked Page</span>
              <select
                value={task.pageId || ''}
                onChange={(e) => onSave({ pageId: e.target.value || null })}
                className="input-field rounded-lg px-2 py-1.5 text-[12.5px]"
              >
                <option value="" className="bg-[var(--bg-elevated)]">None</option>
                {pages.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[var(--bg-elevated)]">
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[var(--ink-muted)]">Linked Playable Clip</span>
              <select
                value={task.mediaId || ''}
                onChange={(e) => onSave({ mediaId: e.target.value || null })}
                className="input-field rounded-lg px-2 py-1.5 text-[12.5px]"
              >
                <option value="" className="bg-[var(--bg-elevated)]">None</option>
                {media.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[var(--bg-elevated)]">
                    {m.title || m.url}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              {linkedMedia ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenTheatre(linkedMedia);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" /> Watch Clip
                </button>
              ) : null}
              {linkedPage ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPage(linkedPage.id);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-hover)] text-[var(--ink-secondary)] text-[12px] cursor-pointer"
                >
                  <FileText className="w-3 h-3" /> Open Page
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] text-[var(--danger)] hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
