import css from './editor.css?inline';
import { say, settings, signIn } from './ui';
import { front } from './front';
import { work } from './work';

// Added here, not imported as a stylesheet, so visitors' pages don't carry it.
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));

try {
  const hub = await signIn();
  say('Loading…');
  await (settings.page === 'work' ? work : front)(hub);
  document.body.classList.add('editing');
} catch (e) {
  console.error(e);
  say((e as Error).message);
}
