// One work's page: text is edited in place, photos and links are added, moved and removed where they appear.
import { dates } from '../lib/dates';
import { Entry } from './entry';
import type { Change, GitHub } from './github';
import { photoFile } from './photo';
import { address, richText } from './text';
import { button, changed, editable, publisher, saved, say, settings, tools } from './ui';

const WORKS = 'src/content/works/', UPLOADS = 'src/uploads/';
type Item = Record<string, any>;
interface Photo { item: Item; src: string; file?: Blob }

const slug = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'work';
const $ = <T extends HTMLElement>(q: string, from: ParentNode = document) => from.querySelector<T>(q)!;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...inside: (Node | string)[]) => {
  const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el;
};
const field = (label: string, input: HTMLElement) => make('label', {}, `${label} `, input);

export async function work(hub: GitHub) {
  const { files } = await hub.files();
  let id = new URL(location.href).searchParams.get('id');
  let version = id ? files.get(`${WORKS}${id}.md`) : undefined;
  if (id && !version) throw new Error("This work isn't on the site. It may have been deleted or renamed.");
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const entry = new Entry(version ? await hub.read(version) : `---\ntitle: ""\nkind: installation\nhidden: false\nstart: ${today}\n---\n`);
  const data = entry.data;
  const page = $('[data-work]');

  // Single lines of text.
  const now: Item = { ...data, start: String(data.start ?? today).slice(0, 10), end: data.end ? String(data.end).slice(0, 10) : '' };
  now.artists = (data.artists ?? []).join(', ');
  for (const el of page.querySelectorAll<HTMLElement>('[data-edit]')) {
    const name = el.dataset.edit!;
    editable(el, String(now[name] ?? ''), el.dataset.hint!, (v) => { now[name] = v; changed(); });
  }

  // Dates: the finished wording, with the two date boxes under it.
  const wording = make('span');
  const day = (name: 'start' | 'end') => {
    const box = make('input', { type: 'date', value: now[name], required: name === 'start' });
    box.addEventListener('input', () => { now[name] = box.value; showDates(); changed(); });
    return box;
  };
  const showDates = () => {
    const start = new Date(now.start), end = now.end ? new Date(now.end) : undefined;
    wording.textContent = isNaN(+start) ? 'Choose the first day' : dates({ start, end });
    $('[data-year]').textContent = isNaN(+start) ? '' : String(start.getUTCFullYear());
  };
  $('[data-dates]').append(wording, make('div', { className: 'fields' }, field('First day', day('start')), field('Last day, if different', day('end'))));
  showDates();

  // Kind, visibility and delete.
  const kind = make('select', {}, ...[['installation', 'Installation'], ['performance', 'Live set'], ['exhibition-design', 'Exhibition design (a line under About)']]
    .map(([value, label]) => make('option', { value, textContent: label })));
  kind.value = now.kind;
  const showKind = () => {
    page.className = now.kind;
    $('.kind').textContent = kind.selectedOptions[0].textContent!.replace(/ \(.*/, '');
    page.querySelectorAll<HTMLElement>('[data-role]').forEach((e) => { e.hidden = now.kind !== 'exhibition-design'; });
  };
  kind.addEventListener('input', () => { now.kind = kind.value; showKind(); changed(); });
  showKind();
  const tick = (name: 'hidden' | 'front', label: string) => {
    const box = make('input', { type: 'checkbox', checked: !!now[name] });
    box.addEventListener('input', () => { now[name] = box.checked; changed(); });
    return make('label', { className: 'check' }, box, ` ${label}`);
  };
  // The large picture is always an installation's.
  const large = tick('front', 'Use as the large picture on the front page');
  const showLarge = () => { large.hidden = now.kind !== 'installation'; };
  kind.addEventListener('input', showLarge); showLarge();
  const options = make('div', { className: 'options', hidden: true }, field('Kind', kind), tick('hidden', 'Hide from the site'), large);

  // The main text.
  const body = richText($('[data-body]'), entry.body, changed);

  // Photos. The first is the large one at the top of the page.
  const uploadName = (image: string) => image.replace(/^.*uploads\//, '').replace(/^\/+/, '');
  const picture = (image: string) => settings.pictures[`/${UPLOADS}${uploadName(image)}`]
    ?? `https://raw.githubusercontent.com/${settings.repo}/main/${UPLOADS}${uploadName(image).split('/').map(encodeURIComponent).join('/')}`;
  let photos: Photo[] = (data.photos ?? []).map((item: Item) => ({ item, src: item.image ? picture(item.image) : '' }));
  const hero = $('.hero[data-photo]'), stills = $('.stills'), figure = $('.stills figure');
  const controls = (list: unknown[], i: number, redraw: () => void, names: [string, string]) => {
    const move = (to: number) => () => { list.splice(to, 0, ...list.splice(i, 1)); redraw(); changed(); };
    const before = button(names[0], move(i - 1)), after = button(names[1], move(i + 1));
    before.disabled = i === 0; after.disabled = i === list.length - 1;
    return make('div', { className: 'controls' }, before, after, button('Remove', () => { list.splice(i, 1); redraw(); changed(); }));
  };
  const dress = (box: HTMLElement, i: number) => {
    const p = photos[i], img = $<HTMLImageElement>('img', box);
    img.src = p.src; img.alt = p.item.alt ?? '';
    editable($('.credit, figcaption', box), p.item.credit ?? '', 'Credit, such as Photo: Name', (v) => { p.item = { ...p.item, credit: v }; changed(); });
    const alt = make('input', { value: p.item.alt ?? '', placeholder: "What the photo shows, for people who can't see it" });
    alt.setAttribute('aria-label', 'What the photo shows');
    alt.addEventListener('input', () => { p.item = { ...p.item, alt: alt.value }; changed(); });
    box.querySelector('.phototools')?.remove();
    img.after(make('div', { className: 'phototools' }, controls(photos, i, drawPhotos, ['Earlier', 'Later']), alt));
  };
  const drawPhotos = () => {
    hero.hidden = !photos.length;
    if (photos.length) {
      // A fresh copy, so the previous photo's listeners don't stay behind.
      const caption = $('.credit', hero); caption.replaceWith(caption.cloneNode());
      dress(hero, 0);
    }
    stills.replaceChildren(...photos.slice(1).map((_, i) => { const f = figure.cloneNode(true) as HTMLElement; dress(f, i + 1); return f; }));
  };
  const add = async (list: Iterable<File>) => {
    for (const file of list) {
      say(`Preparing ${file.name}…`);
      try {
        const small = await photoFile(file);
        photos.push({ item: { image: slug(file.name.replace(/\.\w+$/, '')) }, src: URL.createObjectURL(small), file: small });
        drawPhotos(); changed();
      } catch (e) { say((e as Error).message); return; }
    }
  };
  const chooser = make('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  chooser.addEventListener('change', () => { void add([...chooser.files!]); chooser.value = ''; });
  stills.after(make('p', { className: 'add' }, button('Add photos', () => chooser.click()), ' or drop them anywhere on the page', chooser));
  addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  addEventListener('drop', (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); void add([...e.dataTransfer.files]); } });
  drawPhotos();

  // Rows that repeat: steps, videos and links. Each keeps the look of the page, with its boxes underneath.
  const rows = (list: Item[], box: HTMLElement, sample: HTMLElement, addLabel: string, dressRow: (row: HTMLElement, item: Item) => void, names: [string, string]) => {
    const draw = () => box.replaceChildren(...list.map((item, i) => {
      const row = sample.cloneNode(true) as HTMLElement;
      dressRow(row, item);
      row.append(controls(list, i, draw, names));
      return row;
    }));
    draw();
    box.after(make('p', { className: 'add' }, button(addLabel, () => { list.push({}); draw(); changed(); $('[contenteditable]', box.lastElementChild!)?.focus(); })));
    return list;
  };
  const words = (el: HTMLElement, item: Item, name: string, hint: string) => editable(el, item[name] ?? '', hint, (v) => { item[name] = v; changed(); });
  const url = (row: HTMLElement, item: Item, hint: string) => {
    const box = make('input', { value: item.url ?? '', placeholder: hint, inputMode: 'url' });
    box.addEventListener('input', () => { item.url = box.value; changed(); });
    row.append(make('div', { className: 'fields' }, field('Address', box)));
    $('a', row).removeAttribute('href');
  };
  const copy = (key: string): Item[] => (data[key] ?? []).map((i: Item) => ({ ...i }));

  const stepBox = $('.path ol');
  const process = rows(copy('process'), stepBox, $('li', stepBox), 'Add a step', (row, item) => {
    words($('b', row), item, 'name', 'Step'); words($('span', row), item, 'text', 'Explanation');
  }, ['Earlier', 'Later']);
  const videoBox = $('[data-list=videos] ul');
  const videos = rows(copy('videos'), videoBox, $('li', videoBox), 'Add a video', (row, item) => {
    words($('b', row), item, 'label', 'Name of the video'); url(row, item, 'YouTube or Flickr link');
    const word = $('a > span', row);
    const out = make('input', { type: 'checkbox', checked: !!item.link_only });
    const show = () => { word.textContent = out.checked ? 'Open' : 'Play'; };
    out.addEventListener('input', () => { item.link_only = out.checked; show(); changed(); });
    show();
    $('.fields', row).append(make('label', { className: 'check' }, out, ' Open on YouTube instead of playing here'));
  }, ['Up', 'Down']);
  const linkBox = $('[data-list=links] ul');
  const links = rows(copy('links'), linkBox, $('li', linkBox), 'Add a link', (row, item) => {
    words($('b', row), item, 'label', 'Name of the link'); url(row, item, 'https://');
  }, ['Up', 'Down']);

  // Leaves out settings that are blank or off, and rows with nothing in them.
  const tidy = (list: Item[], needs: string[]) => list
    .map((item) => Object.fromEntries(Object.entries(item).filter(([, v]) => v !== '' && v !== false && v != null)))
    .filter((item) => needs.some((n) => item[n]));

  // Deleting asks for a second press. The file stays in the site's history.
  const remove = button('Delete this work', async () => {
    if (remove.textContent !== 'Press again to delete') { remove.textContent = 'Press again to delete'; setTimeout(() => { remove.textContent = 'Delete this work'; }, 5000); return; }
    remove.disabled = true;
    try {
      await hub.save([{ path: `${WORKS}${id}.md`, content: null, was: version }], `Delete "${data.title}" (page editor)`);
      options.hidden = true;
      page.replaceChildren(make('p', { className: 'in' }, 'This work is deleted. It leaves the site in a minute or two. ', make('a', { href: `${settings.base}edit/`, textContent: 'Back to all works' })));
      tools.replaceChildren();
      saved();
      say('Deleted.');
    } catch (e) { say((e as Error).message); remove.disabled = false; }
  });
  if (version) options.append(remove);
  const toggle = button('Options', () => { options.hidden = !options.hidden; toggle.setAttribute('aria-expanded', String(!options.hidden)); });
  toggle.setAttribute('aria-expanded', 'false');
  tools.append(options, button('All works', () => { location.href = `${settings.base}edit/`; }, 'quiet'), toggle);

  publisher(async () => {
    if (!now.title) throw new Error('Give the work a title before publishing.');
    if (!now.start) throw new Error('Choose the first day before publishing.');
    if (now.end && now.end < now.start) throw new Error('The last day is before the first day.');
    for (const key of ['title', 'kind', 'event', 'start', 'end', 'venue', 'city', 'medium', 'role']) if ((data[key] ?? '') !== now[key] && !(data[key] == null && !now[key])) entry.set(key, now[key]);
    for (const key of ['hidden', 'front']) if (!!data[key] !== !!now[key]) entry.set(key, !!now[key]);
    if (now.artists !== (data.artists ?? []).join(', ')) entry.set('artists', now.artists.split(',').map((s: string) => s.trim()).filter(Boolean));

    let to = id;
    const current = (await hub.files()).files;
    const taken = new Set(current.keys());
    if (!to) {
      const base = `${now.start.slice(0, 7)}-${slug(now.title)}`;
      to = base;
      for (let n = 2; taken.has(`${WORKS}${to}.md`); n++) to = `${base}-${n}`;
    }
    // Uploaded photos get a free file name, and count as saved only once the save has worked.
    const uploads: { photo: Photo; path: string }[] = [];
    const names = photos.map((photo) => {
      if (!photo.file) return photo.item;
      const base = `${UPLOADS}${to}-${slug(photo.item.image)}`;
      let path = `${base}.jpg`;
      for (let n = 2; taken.has(path); n++) path = `${base}-${n}.jpg`;
      taken.add(path);
      uploads.push({ photo, path });
      return { ...photo.item, image: `/${path}` };
    });
    for (const u of videos) if (u.url) u.url = address(u.url);
    for (const l of links) if (l.url) l.url = address(l.url);
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    for (const [key, list, needs] of [['photos', names, ['image']], ['videos', videos, ['url']], ['process', process, ['name', 'text']], ['links', links, ['url']]] as [string, Item[], string[]][]) {
      const next = tidy(list, needs);
      if (!same(next, tidy(data[key] ?? [], needs))) entry.set(key, next);
    }
    entry.body = body.value() ?? entry.body;

    const path = `${WORKS}${to}.md`;
    const changes: Change[] = [{ path, content: entry.toString(), was: version }, ...uploads.map((u) => ({ path: u.path, content: u.photo.file! }))];
    // Only one work can be the large picture, so choosing this one lets go of the others.
    if (now.kind === 'installation' && now.front && !data.front) await Promise.all([...current].map(async ([p, was]) => {
      if (p === path || !p.startsWith(WORKS) || !p.endsWith('.md')) return;
      const other = new Entry(await hub.read(was));
      if (other.data.front) { other.set('front', false); changes.push({ path: p, content: other.toString(), was }); }
    }));
    const done = await hub.save(changes, `${id ? 'Edit' : 'Add'} "${now.title}" (page editor)`);
    version = done.versions.get(path);
    for (const u of uploads) { u.photo.item = { ...u.photo.item, image: `/${u.path}` }; u.photo.file = undefined; }
    Object.assign(data, entry.data);
    for (const key of Object.keys(data)) if (!(key in entry.data)) delete data[key];
    if (!id) { id = to; history.replaceState(null, '', `?id=${encodeURIComponent(id)}`); options.append(remove); }
    return { commit: done.commit, view: now.hidden || now.kind === 'exhibition-design' ? settings.base : `${settings.base}works/${id}/` };
  });
  say(version ? 'Click any outlined text to change it.' : 'A new work. Fill in what you know, then publish.');
}
