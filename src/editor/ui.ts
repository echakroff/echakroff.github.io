// What both editors share: signing in, the bottom bar, and plain text edited in place.
import { GitHub, Problem } from './github';

export const settings = JSON.parse(document.getElementById('editor-settings')!.textContent!) as
  { page: 'front' | 'work'; base: string; repo: string; pictures: Record<string, string> };
const KEY = 'site-editor-key';
const bar = document.getElementById('editbar')!;
const line = bar.querySelector('p')!;
export const tools = bar.querySelector<HTMLElement>('.tools')!;

export function say(text: string, link?: { href: string; label: string }) {
  line.textContent = text;
  if (link) line.append(' ', Object.assign(document.createElement('a'), { href: link.href, textContent: link.label }));
}

export function button(label: string, run: () => void, className = '') {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, className });
  b.addEventListener('click', run);
  return b;
}

export const signOut = () => { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); };

/** Uses the stored key, or asks for one. Resolves once GitHub accepts it. */
export async function signIn(message = ''): Promise<GitHub> {
  const stored = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
  if (stored) {
    const hub = new GitHub(stored, settings.repo);
    try { await hub.check(); return hub; } catch (e) {
      if (!(e instanceof Problem && e.signedOut)) throw e;
      signOut(); message = e.message;
    }
  }
  const box = document.getElementById('signin') as HTMLDialogElement;
  const form = box.querySelector('form')!;
  const problem = box.querySelector('.problem')!;
  problem.textContent = message;
  say('Not connected.');
  box.addEventListener('cancel', (e) => e.preventDefault());
  box.showModal();
  return new Promise((done) => form.addEventListener('submit', async function submit(e) {
    e.preventDefault();
    const go = form.querySelector('button')!;
    const key = (form.elements.namedItem('key') as HTMLInputElement).value.trim();
    const keep = (form.elements.namedItem('keep') as HTMLInputElement).checked;
    const hub = new GitHub(key, settings.repo);
    go.disabled = true; problem.textContent = '';
    try {
      await hub.check();
      (keep ? localStorage : sessionStorage).setItem(KEY, key);
      form.removeEventListener('submit', submit);
      form.reset(); box.close(); done(hub);
    } catch (err) { problem.textContent = (err as Error).message; } finally { go.disabled = false; }
  }));
}

/** Makes an element's text editable where it stands. Pasted formatting is dropped and Enter finishes. */
export function editable(el: HTMLElement, text: string, hint: string, input: (text: string) => void) {
  el.textContent = text;
  el.dataset.hint = hint;
  try { el.contentEditable = 'plaintext-only'; } catch { el.contentEditable = 'true'; }
  el.setAttribute('role', 'textbox'); el.setAttribute('aria-label', hint); el.spellcheck = true;
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
  el.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData?.getData('text/plain') ?? '').replace(/\s+/g, ' ')); });
  el.addEventListener('input', () => {
    const value = el.textContent!.replace(/\s+/g, ' ').trim();
    if (!value) el.replaceChildren(); // so the hint shows again
    input(value);
  });
}

let dirty = false;
let publish: HTMLButtonElement;
export const changed = () => { dirty = true; publish.disabled = false; say('Changes not published yet.'); };
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
export const saved = () => { dirty = false; };

/** Adds the Publish button. `save` commits the changes and says which page to open once they are live. */
export function publisher(save: () => Promise<{ commit: string; view: string }>) {
  publish = button('Publish', async () => {
    publish.disabled = true;
    say('Saving…');
    dirty = false; // anything typed from here on counts as a new change
    try {
      const { commit, view } = await save();
      if (!dirty) { say('Saved. The site is updating, which usually takes a minute or two.'); void watch(commit, view); }
      else changed();
    } catch (e) {
      changed();
      say((e as Error).message);
    }
  }, 'main');
  publish.disabled = true;
  tools.append(publish);
}

let watching = '';
export async function watch(commit: string, view: string) {
  watching = commit;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 10_000));
    if (watching !== commit || dirty) return;
    const live = await fetch(`${settings.base}edit/version.txt?${Date.now()}`, { cache: 'no-store' }).then((r) => r.text(), () => '');
    if (live.trim() === commit && !dirty) return say('Your changes are live.', { href: view, label: 'See the page' });
  }
  if (watching === commit && !dirty) say('Saved, but the site is taking longer than usual to update.', { href: `https://github.com/${settings.repo}/actions`, label: 'See what is happening' });
}
