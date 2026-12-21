import { useMutation } from '@tanstack/react-query';
import { Dices, ImageUp, Trash2 } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import type { User } from '../../lib/types';
import { Button } from '../ui';
import { hash } from './dither';
import { Window } from './Window';

const INK = '#111';

const HAIR: ReactNode[] = [
  <path d="M27 46c-3-22 10-32 24-32 15 0 27 10 23 32-3-10-8-14-13-17-9 5-25 5-34 17z" />, // side parting
  <path d="M25 44c-6-8 0-14 2-15-2-8 6-11 9-10 1-7 11-8 14-4 5-6 14-3 14 3 7-1 11 5 9 11 5 3 5 10 1 15-3-8-7-12-11-13-10 4-26 4-38 13z" />, // curls
  <path d="M28 42c0-19 10-26 22-26s22 7 22 26c-4-7-6-10-9-11H37c-3 1-6 4-9 11z" />, // short
  <path d="M26 74c-7-24-5-59 24-59s31 35 24 59h-8c4-16 3-31-3-40-10 5-19 5-26 0-6 9-7 24-3 40z" />, // long
  <><circle cx="50" cy="12" r="8" /><path d="M28 42c0-19 10-25 22-25s22 6 22 25c-7-11-14-14-22-14s-15 3-22 14z" /></>, // bun
  <path d="M25 42 30 22l8 4 3-12 9 9 9-10 3 13 9-3 4 19c-5-7-8-9-11-10H36c-4 1-7 4-11 10z" />, // spikes
];
const EYES: ReactNode[] = [
  <><circle cx="41" cy="47" r="2.4" /><circle cx="59" cy="47" r="2.4" /></>,
  <path d="M37 48q4-4 8 0M55 48q4-4 8 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />,
  <><path d="M46 47q4-3 8 0" fill="none" stroke={INK} strokeWidth="2.2" /><circle cx="39" cy="47" r="7.5" fill="#fff" fillOpacity=".7" stroke={INK} strokeWidth="2.2" /><circle cx="61" cy="47" r="7.5" fill="#fff" fillOpacity=".7" stroke={INK} strokeWidth="2.2" /><circle cx="40" cy="47" r="2" /><circle cx="60" cy="47" r="2" /></>,
  <path d="M30 42h18v6a6 6 0 0 1-6 6h-5a7 7 0 0 1-7-7zM52 42h18v5a7 7 0 0 1-7 7h-5a6 6 0 0 1-6-6zM46 43h8v3h-8z" />,
];
const MOUTH: ReactNode[] = [
  <path d="M43 60q7 7 14 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />,
  <path d="M42 59h16c0 11-16 11-16 0z" />,
  <path d="M45 62h10" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />,
  <path d="M30 52c0 24 40 24 40 0-1 5-6 5-9 4-4-3-18-3-22 0-3 1-8 1-9-4zm14 8q6 4 12 0-6 7-12 0z" fillRule="evenodd" />,
];
const EXTRA: ReactNode[] = [
  null, null,
  <path d="M25 46C24 10 76 10 75 46" fill="none" stroke={INK} strokeWidth="4" />,
];

/** A face made from a number: always the same one for the same number. */
function Face({ seed }: { seed: number }) {
  const pick = <T,>(list: T[], n: number) => list[Math.floor(hash(seed, n) * list.length)]!;
  const headphones = pick(EXTRA, 4);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill={['#e4e4e4', '#d6d6d6', '#cacaca'][Math.floor(hash(seed, 5) * 3)]} />
      <path d="M12 104c0-22 16-30 38-30s38 8 38 30z" fill={hash(seed, 6) > 0.5 ? INK : '#fff'} stroke={INK} strokeWidth="2.4" />
      <path d="M43 64h14v13q-7 6-14 0z" fill="#fff" stroke={INK} strokeWidth="2.4" />
      <ellipse cx="50" cy="46" rx="21" ry="24" fill="#fff" stroke={INK} strokeWidth="2.4" />
      <g fill={INK}>{pick(EYES, 2)}{pick(MOUTH, 3)}{pick(HAIR, 1)}</g>
      {headphones && <>{headphones}<rect x="21" y="41" width="9" height="16" rx="4" fill={INK} /><rect x="70" y="41" width="9" height="16" rx="4" fill={INK} /></>}
    </svg>
  );
}

const fromText = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999_999_937, 7);

export function Avatar({ user, className }: { user: Pick<User, 'id' | 'avatar'> | null; className?: string }) {
  const own = user?.avatar;
  return (
    <span className={`face ${className ?? ''}`}>
      {own?.startsWith('data:') ? <img src={own} alt="" /> : <Face seed={own ? Number(own.slice(5)) : fromText(user?.id ?? 'visitor')} />}
    </span>
  );
}

// ------------------------------------------------------------------------------------ changing it

/** Cuts the middle square out of a picture and makes it small, so a photo from a phone becomes about 20 KB. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 288;
  canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 288, 288);
  bitmap.close();
  for (const quality of [0.86, 0.7, 0.5]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length < 95_000) return url;
  }
  throw new Error('This picture could not be made small enough.');
}

export function useSaveAvatar() {
  const { setUser } = useAuth();
  const toast = useToast();
  return useMutation({
    mutationFn: (avatar: string | null) => api<User>('/api/me/avatar', { method: 'PUT', body: { avatar } }),
    onSuccess: setUser,
    onError: (e) => toast(e.message, 'error'),
  });
}

export const randomFace = () => `face:${Math.floor(Math.random() * 999_999_999)}`;

export function AvatarWindow({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const save = useSaveAvatar();
  const input = useRef<HTMLInputElement>(null);
  const [faces] = useState(() => Array.from({ length: 11 }, randomFace));
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      save.mutate(await shrink(file));
    } catch {
      toast('This file is not a picture the browser can read. Try a JPG or PNG.', 'error');
    }
  };
  return (
    <Window title="Profile picture" onClose={onClose}>
      <div className="avatar-now"><Avatar user={user} /></div>
      <div className="avatar-faces">
        {faces.map((face) => (
          <button key={face} type="button" aria-label="Use this face" aria-pressed={user?.avatar === face} onClick={() => save.mutate(face)}><Avatar user={{ id: face, avatar: face }} /></button>
        ))}
        <button type="button" className="avatar-dice" aria-label="Surprise me with a new face" title="Surprise me" onClick={() => save.mutate(randomFace())}><Dices size={20} /></button>
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Button variant="primary" loading={save.isPending} onClick={() => input.current?.click()}><ImageUp size={15} /> Upload a picture</Button>
        {user?.avatar && <Button variant="glossy" onClick={() => save.mutate(null)}><Trash2 size={15} /> Remove</Button>}
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={upload} />
      </div>
    </Window>
  );
}
