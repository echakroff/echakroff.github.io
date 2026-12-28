// The front page: site title, front page line and About text are edited in place. Works open in their own editor.
import { Entry } from './entry';
import type { GitHub } from './github';
import { richText } from './text';
import { button, changed, editable, publisher, say, settings, signOut, tools } from './ui';

const ABOUT = 'src/content/about.md';
const WORKS = 'src/content/works/';

export async function front(hub: GitHub) {
  const { files } = await hub.files();
  let version = files.get(ABOUT)!;
  const entry = new Entry(await hub.read(version));
  const now: Record<string, string> = { name: entry.data.name ?? '', intro: entry.data.intro ?? '' };
  for (const el of document.querySelectorAll<HTMLElement>('[data-edit]')) {
    const field = el.dataset.edit!;
    editable(el, now[field], el.dataset.hint!, (v) => { now[field] = v; changed(); });
    el.closest('a')?.removeAttribute('href');
  }
  const body = richText(document.querySelector('[data-body]')!, entry.body, changed);

  // Works saved so recently that this page doesn't list them yet, and works deleted since it was built.
  const listed = new Set([...document.querySelectorAll('a[href*="edit/work/?id="]')].map((a) => new URL((a as HTMLAnchorElement).href).searchParams.get('id')));
  const ids = [...files.keys()].filter((p) => p.startsWith(WORKS) && p.endsWith('.md')).map((p) => p.slice(WORKS.length, -3));
  const recent = ids.filter((id) => !listed.has(id));
  if (recent.length) {
    const p = Object.assign(document.createElement('p'), { className: 'in recent', textContent: 'Saved and on the way to this list: ' });
    recent.forEach((id, i) => p.append(i ? ', ' : '', Object.assign(document.createElement('a'), { href: `${settings.base}edit/work/?id=${encodeURIComponent(id)}`, textContent: id })));
    document.getElementById('works')!.before(p);
  }
  for (const id of listed) if (id && !ids.includes(id)) { document.getElementById(id)?.remove(); }

  tools.append(
    button('Disconnect', () => { signOut(); location.href = settings.base; }, 'quiet'),
    button('Add a work', () => { location.href = `${settings.base}edit/work/`; }),
  );
  publisher(async () => {
    if (!now.name) throw new Error('The site needs a title before it can be saved.');
    entry.set('name', now.name);
    entry.set('intro', now.intro);
    entry.body = body.value() ?? entry.body;
    const done = await hub.save([{ path: ABOUT, content: entry.toString(), was: version }], 'Edit the front page (page editor)');
    version = done.versions.get(ABOUT)!;
    return { commit: done.commit, view: settings.base };
  });
  say('Click any outlined text to change it. Open a work to edit it.');
}
