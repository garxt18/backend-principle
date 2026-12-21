import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileArchive, UploadCloud } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { plural } from '../../lib/format';
import { keys } from '../../lib/queries';
import { useToast } from '../../lib/toast';
import type { LabProject } from '../../lib/types';
import { ui } from '../../lib/ui';
import { Button, Chips, Field } from '../ui';
import { Window } from './Window';

type Imported = { project: LabProject; skipped: string[] };

/** GitHub link first: nothing to zip and nothing to upload. The zip stays for private or local projects. */
export default function ImportWindow({ file, url }: { file?: File; url?: string }) {
  const [from, setFrom] = useState<'github' | 'zip'>(file ? 'zip' : 'github');
  return (
    <Window title="Import a project" onClose={ui.closeImport}>
      <div className="stack-lg">
        <Chips label="Where is the project?" value={from} onChange={setFrom} options={[{ value: 'github', label: 'GitHub link' }, { value: 'zip', label: 'Zip file' }]} />
        {from === 'github' ? <GitHubForm pasted={url} /> : <ZipForm dropped={file} />}
      </div>
    </Window>
  );
}

/** After an import: go to the project, or first say what was left out. */
function useImported() {
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const [imported, setImported] = useState<Imported | null>(null);
  const open = (id: string) => {
    ui.closeImport();
    navigate(`/playground/p/${id}?tab=map`);
  };
  return {
    imported, setImported, open,
    onSuccess: (res: Imported) => {
      qc.invalidateQueries({ queryKey: keys.labProjects });
      toast(`Imported ${plural(res.project.fileCount, 'file')}`);
      if (res.skipped.length) setImported(res);
      else open(res.project.id);
    },
    onError: (e: Error) => toast(e.message, 'error'),
  };
}

function Skipped({ imported, open }: { imported: Imported; open: (id: string) => void }) {
  return (
    <div className="alert alert-info small stack" role="status">
      <strong>"{imported.project.name}" is ready. Some things were changed or left out:</strong>
      <ul className="import-notes">{imported.skipped.map((note) => <li key={note}>{note}</li>)}</ul>
      <div><Button variant="primary" onClick={() => open(imported.project.id)}>Open the project</Button></div>
    </div>
  );
}

/** With a link that was pasted on the home page the import starts by itself. */
function GitHubForm({ pasted }: { pasted?: string }) {
  const [url, setUrl] = useState(pasted ?? '');
  const started = useRef(false);
  const { imported, setImported, open, onSuccess, onError } = useImported();
  const load = useMutation({ mutationFn: () => api<Imported>('/api/lab/projects/github', { method: 'POST', body: { url } }), onSuccess, onError });
  useEffect(() => {
    if (!pasted || started.current) return;
    started.current = true;
    load.mutate();
  }, [pasted, load]);
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); setImported(null); load.mutate(); }}>
      <Field label="Link to a public repository" hint="A link to a branch works too. Only source code is kept: no images, node_modules or build folders.">
        <input className="input" required autoFocus maxLength={500} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/owner/project" inputMode="url" autoCapitalize="off" spellCheck={false} />
      </Field>
      {imported ? <Skipped imported={imported} open={open} /> : <Button type="submit" variant="primary" size="lg" loading={load.isPending}>{load.isPending ? 'Fetching and reading…' : 'Import'}</Button>}
    </form>
  );
}

const megabytes = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const isZip = (f: File) => f.name.toLowerCase().endsWith('.zip');

function ZipForm({ dropped }: { dropped?: File }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const first = dropped && isZip(dropped) ? dropped : null;
  const [file, setFile] = useState<File | null>(first);
  const [name, setName] = useState(first?.name.replace(/\.zip$/i, '') ?? '');
  const [drag, setDrag] = useState(false);
  const { imported, setImported, open, onSuccess, onError } = useImported();
  const limit = useQuery({ queryKey: ['lab', 'limits'], queryFn: () => api<{ maxUploadBytes: number }>('/api/lab/limits'), staleTime: Infinity }).data?.maxUploadBytes ?? 0;
  const tooLarge = !!file && limit > 0 && file.size > limit;

  const upload = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append('file', file!);
      form.append('name', name);
      return api<Imported>('/api/lab/projects', { method: 'POST', form });
    },
    onSuccess,
    onError,
  });

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!isZip(f)) {
      toast('Please choose a .zip file', 'error');
      return;
    }
    setFile(f);
    setImported(null);
    setName(f.name.replace(/\.zip$/i, ''));
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDrag(false);
    pick(e.dataTransfer.files[0]);
  };

  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); if (file && !tooLarge) upload.mutate(); }}>
      <button type="button" className={`dropzone ${drag ? 'drag' : ''}`} onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}>
        {file ? <FileArchive size={28} /> : <UploadCloud size={28} />}
        <span className="dropzone-name">{file ? file.name : 'Drop your project .zip here'}</span>
        <span className="small">{file ? `${megabytes(file.size)} · click to change` : `or click to browse${limit > 0 ? ` · up to ${megabytes(limit)}` : ''}`}</span>
      </button>
      <input ref={input} type="file" accept=".zip,application/zip" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {tooLarge && <div className="alert alert-danger" role="alert">This zip is larger than {megabytes(limit)}. Leave out node_modules, target and .git, or paste the GitHub link instead.</div>}
      <Field label="Project name"><input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} required placeholder="e.g. My E-Commerce API" /></Field>
      {imported ? <Skipped imported={imported} open={open} /> : <Button type="submit" variant="primary" size="lg" disabled={!file || tooLarge} loading={upload.isPending}>{upload.isPending ? 'Uploading and reading…' : 'Import'}</Button>}
    </form>
  );
}
