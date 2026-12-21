import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { ContactMessage, LabProject } from './types';

export const keys = {
  labProjects: ['lab', 'projects'] as const,
  labProject: (id: string) => ['lab', 'project', id] as const,
  labFile: (id: string) => ['lab', 'file', id] as const,
  labInsights: (id: string) => ['lab', 'insights', id] as const,
  labSymbols: (id: string) => ['lab', 'symbols', id] as const,
  labAi: ['lab', 'ai'] as const,
  todos: ['todos'] as const,
  leetcode: ['leetcode'] as const,
  contact: ['contact'] as const,
  messages: ['admin', 'messages'] as const,
};

/** Your projects, then the ones shared with you, then the examples. */
export const useProjects = (enabled = true) =>
  useQuery({
    queryKey: keys.labProjects,
    queryFn: () => api<LabProject[]>('/api/lab/projects'),
    enabled,
    select: (list) => [...list].sort((a, b) => Number(a.template) - Number(b.template) || Number(!!a.sharedBy) - Number(!!b.sharedBy)),
  });

/** What visitors wrote through the contact form. Admin only. */
export const useMessages = () => useQuery({ queryKey: keys.messages, queryFn: () => api<ContactMessage[]>('/api/admin/messages') });
