import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type {
  Level,
  MyLink,
  MyResources,
  ProgressSummary,
  TopicProgress,
  TopicStatus,
} from './types';

export const keys = {
  roadmap: ['roadmap'] as const,
  progress: ['progress'] as const,
  myResources: ['me', 'resources'] as const,
  labProjects: ['lab', 'projects'] as const,
  labProject: (id: string) => ['lab', 'project', id] as const,
  labFile: (id: string) => ['lab', 'file', id] as const,
  labInsights: (id: string) => ['lab', 'insights', id] as const,
  labSymbols: (id: string) => ['lab', 'symbols', id] as const,
  labAi: ['lab', 'ai'] as const,
};

export const useRoadmap = () => useQuery({ queryKey: keys.roadmap, queryFn: () => api<Level[]>('/api/roadmap'), staleTime: 5 * 60_000 });
export const useProgress = () => useQuery({ queryKey: keys.progress, queryFn: () => api<ProgressSummary>('/api/progress') });
export const useMyResources = () => useQuery({ queryKey: keys.myResources, queryFn: () => api<MyResources>('/api/me/resources') });

/** Topic status with an optimistic update: the UI changes instantly and rolls back if the server says no. */
export function useSetTopicStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { topicId: number; status?: TopicStatus; notes?: string; confidence?: number | null }) =>
      api<TopicProgress>(`/api/progress/topics/${v.topicId}`, { method: 'PUT', body: v }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: keys.progress });
      const previous = qc.getQueryData<ProgressSummary>(keys.progress);
      if (previous && v.status) {
        const others = previous.topics.filter((t) => t.topicId !== v.topicId);
        const current = previous.topics.find((t) => t.topicId === v.topicId);
        qc.setQueryData<ProgressSummary>(keys.progress, {
          ...previous,
          topics: [...others, { ...(current ?? emptyProgress(v.topicId)), status: v.status }],
        });
      }
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(keys.progress, ctx.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.progress }),
  });
}

function emptyProgress(topicId: number): TopicProgress {
  return { topicId, status: 'NOT_STARTED', confidence: null, notes: null, startedAt: null, completedAt: null, updatedAt: '' };
}

/** Follow one resource per level ("this is the one I'm going to follow"). null = stop following. */
export function useFollow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { levelId: number; resourceId?: number; userResourceId?: number } | { levelId: number; clear: true }) =>
      'clear' in v
        ? api<void>(`/api/me/resources/follow/${v.levelId}`, { method: 'DELETE' })
        : api(`/api/me/resources/follow/${v.levelId}`, { method: 'PUT', body: { resourceId: v.resourceId ?? null, userResourceId: v.userResourceId ?? null } }),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.myResources }),
  });
}

export function useAddLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { levelId?: number; topicId?: number; title: string; url: string; note?: string }) =>
      api<MyLink>('/api/me/resources/links', { method: 'POST', body: v }),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.myResources }),
  });
}

export function useDeleteLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/api/me/resources/links/${id}`, { method: 'DELETE' }),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.myResources }),
  });
}
