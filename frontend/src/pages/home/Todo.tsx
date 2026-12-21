import { CloudRain, CornerDownLeft, ListTodo, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Heading } from '../../components/site/bits';
import { Button, Check, Skeleton } from '../../components/ui';
import { useTodoActions, useTodos } from '../../lib/planner';
import { toggleSound, useSound } from '../../lib/sound';
import { useToast } from '../../lib/toast';

/** One simple list for today. What stays open is still there tomorrow; what is done is gone tomorrow. */
export function Todo() {
  const todos = useTodos();
  const { add, done, remove } = useTodoActions();
  const toast = useToast();
  const rain = useSound();
  const [text, setText] = useState('');
  const onError = (e: Error) => toast(e.message, 'error');
  const list = todos.data ?? [];
  const finished = list.filter((t) => t.doneAt).length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    setText('');
    // If it could not be saved, the words come back.
    add.mutate(title, { onError: (err) => { onError(err); setText((now) => now || title); } });
  };

  return (
    <section id="todo" className="section today reveal">
      <div>
        <Heading icon={<ListTodo size={26} />} title="To do" />
        <p className="muted">{!list.length ? 'One short list for today. What stays open is still here tomorrow.' : finished === list.length ? 'All done for today.' : `${finished} of ${list.length} done today.`}</p>
        <Button variant="glossy" aria-pressed={rain} onClick={toggleSound}><CloudRain size={16} /> {rain ? 'Stop the rain' : 'Play rain to focus'}</Button>
      </div>
      <div className="widget todo">
      {todos.isPending ? <Skeleton height={70} /> : todos.error && !todos.data ? <p className="muted small">{todos.error.message}</p> : (
        <ul>
          {list.map((t) => (
            <li key={t.id} className={t.doneAt ? 'done' : ''}>
              <Check checked={!!t.doneAt} label={t.title} onChange={(v) => done.mutate({ id: t.id, done: v }, { onError })} />
              <span><i>{t.title}</i></span>
              <button type="button" aria-label={`Remove ${t.title}`} onClick={() => remove.mutate(t.id, { onError })}><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit}>
        <input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder={list.length ? 'Add another' : 'What is one thing for today?'} aria-label="New to-do" enterKeyHint="done" />
        {text.trim() && <button type="submit" aria-label="Add"><CornerDownLeft size={15} /></button>}
      </form>
      </div>
    </section>
  );
}
