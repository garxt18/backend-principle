import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorState, PageSkeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { keys } from '../../lib/queries';

/** Where a share link leads: adds the project to your list (read-only) and opens it. */
export default function SharedProject() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const asked = useRef(false);
  const join = useMutation({
    mutationFn: () => api<{ projectId: string }>('/api/lab/shared', { method: 'POST', body: { token } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: keys.labProjects });
      navigate(`/playground/p/${r.projectId}`, { replace: true });
    },
  });
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    join.mutate();
  }, [join]);
  if (join.error) return <div className="container page stack"><ErrorState error={join.error} /><div><Link className="btn" to="/#projects">To my projects</Link></div></div>;
  return <div className="container"><PageSkeleton /></div>;
}
