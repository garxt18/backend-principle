import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import { keys } from './queries';
import type { PlannerTask, PlannerTaskInput } from './types';

/** Local calendar day as yyyy-mm-dd. (toISOString would give the UTC day, which is yesterday in the Indian morning.) */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The to-do list: today's tasks plus everything still open from before, open ones first. */
export function useTodos(enabled = true) {
  const today = dayKey(new Date());
  return useQuery({
    queryKey: [...keys.todos, today],
    queryFn: () => api<PlannerTask[]>(`/api/planner?from=${today}&to=${today}`),
    enabled,
    select: (tasks) => [...tasks].sort((a, b) => Number(!!a.doneAt) - Number(!!b.doneAt) || a.id - b.id),
  });
}

export function useTodoActions() {
  const qc = useQueryClient();
  const onSettled = () => qc.invalidateQueries({ queryKey: keys.todos });
  /** Shows the change at once; the server's answer (or its refusal) settles it. */
  const show = (change: (list: PlannerTask[]) => PlannerTask[]) =>
    qc.setQueriesData<PlannerTask[]>({ queryKey: keys.todos }, (list) => list && change(list));
  const add = useMutation({
    mutationFn: (title: string) => {
      const task: PlannerTaskInput = { title, notes: null, link: null, dueDate: dayKey(new Date()), dueTime: null, subtasks: [] };
      return api<PlannerTask>('/api/planner', { method: 'POST', body: task });
    },
    onSettled,
  });
  const done = useMutation({
    mutationFn: (v: { id: number; done: boolean }) => api<PlannerTask>(`/api/planner/${v.id}/done`, { method: 'PUT', body: { done: v.done } }),
    onMutate: (v) => show((list) => list.map((t) => (t.id === v.id ? { ...t, doneAt: v.done ? new Date().toISOString() : null } : t))),
    onSettled,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api<void>(`/api/planner/${id}`, { method: 'DELETE' }),
    onMutate: (id) => show((list) => list.filter((t) => t.id !== id)),
    onSettled,
  });
  return { add, done, remove };
}
