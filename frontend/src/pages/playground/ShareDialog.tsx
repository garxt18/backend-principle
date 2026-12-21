import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { Window } from '../../components/site/Window';
import { Button, ErrorState, Skeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import type { ShareState } from '../../lib/types';

/** Creates a read-only link for friends, shows who opened it, and can switch it off for everybody. */
export function ShareDialog({ projectId, name, onClose }: { projectId: string; name: string; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const key = ['lab', 'share', projectId];
  const url = `/api/lab/projects/${projectId}/share`;
  const state = useQuery({ queryKey: key, queryFn: () => api<ShareState>(url), staleTime: 0 });
  const failed = (e: Error) => toast(e.message, 'error');
  const start = useMutation({ mutationFn: () => api<ShareState>(url, { method: 'POST' }), onSuccess: (s) => qc.setQueryData(key, s), onError: failed });
  const stop = useMutation({ mutationFn: () => api<void>(url, { method: 'DELETE' }), onSuccess: () => { qc.setQueryData<ShareState>(key, { token: null, readers: [] }); toast('Sharing is off. The old link no longer works.'); }, onError: failed });
  const link = state.data?.token ? `${window.location.origin}/playground/shared/${state.data.token}` : null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link!);
      toast('Link copied');
    } catch {
      toast('Your browser did not allow copying. Select the link and copy it yourself.', 'error');
    }
  };
  return (
    <Window title={`Share “${name}”`} onClose={onClose} wide>
      <div className="stack">
        <p className="muted">Friends can read everything: the code, the architecture, the search. They cannot change or delete the project, and they do not see your notes or progress.</p>
        {state.error ? <ErrorState error={state.error} /> : state.isPending ? <Skeleton height={42} /> : link ? (
          <>
            <div className="share-link"><input className="input mono" readOnly value={link} aria-label="Share link" onFocus={(e) => e.target.select()} /><Button variant="primary" onClick={copy}><Copy size={15} /> Copy</Button></div>
            <p className="small muted">Anybody with an account who has this link can read the project, so check that it holds no passwords or keys. {state.data.readers.length ? `Opened by: ${state.data.readers.join(', ')}.` : 'Nobody has opened it yet.'}</p>
            <div><Button variant="danger" loading={stop.isPending} onClick={() => stop.mutate()}>Stop sharing</Button></div>
          </>
        ) : <div><Button variant="primary" loading={start.isPending} onClick={() => start.mutate()}>Create a link</Button></div>}
      </div>
    </Window>
  );
}
