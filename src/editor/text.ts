// The main text: edited as it looks, stored as Markdown.
import { Editor } from '@tiptap/core';
import { Paragraph } from '@tiptap/extension-paragraph';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';

/** Adds https:// to an address typed without it. Addresses on this site start with a slash. */
export const address = (url: string) => { url = url.trim(); return !url || /^(https?:\/\/|mailto:|\/|#)/i.test(url) ? url : `https://${url}`; };

// Text that only looks like Markdown at the start of a line (1. or # or -) stays plain text.
const plain = (text: string) => text.replace(/^(\s*)(#{1,6}(?=\s|$)|[-+>](?=\s|$|>)|=+\s*$|-{2,}\s*$|~{3})/gm, '$1\\$2').replace(/^(\s*\d+)([.)])(?=\s|$)/gm, '$1\\$2');
const PlainParagraph = Paragraph.extend({
  renderMarkdown(node, helpers, context) { return plain(Paragraph.config.renderMarkdown!(node, helpers, context)); },
});

export function richText(box: HTMLElement, markdown: string, changed: () => void) {
  box.replaceChildren();
  // HTML, tables and pictures inside the text can't be shown here, and saving would lose them.
  if (/<[a-z!/]|^\s*\|.*\||!\[/im.test(markdown)) {
    box.textContent = 'This text has special formatting that the page editor would lose. Edit it in the form editor or on GitHub. Everything else on this page can be edited here.';
    box.classList.add('note');
    return { value: () => undefined };
  }
  const bar = Object.assign(document.createElement('div'), { className: 'textbar' });
  const area = document.createElement('div');
  box.append(bar, area);
  let touched = false;
  const editor = new Editor({
    element: area, content: markdown, contentType: 'markdown',
    extensions: [PlainParagraph, StarterKit.configure({ paragraph: false, underline: false, heading: { levels: [3] }, link: { openOnClick: false, defaultProtocol: 'https' } }), Markdown],
    editorProps: { attributes: { 'aria-label': 'Text', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: () => { touched = true; changed(); },
  });
  const link = Object.assign(document.createElement('form'), { className: 'link', hidden: true });
  link.innerHTML = '<input aria-label="Link address" placeholder="Paste a link address, or leave empty to remove the link"><button>Set link</button>';
  const input = link.querySelector('input')!;
  link.addEventListener('submit', (e) => {
    e.preventDefault(); link.hidden = true;
    const href = address(input.value), chain = editor.chain().focus().extendMarkRange('link');
    if (!href) chain.unsetLink().run();
    else if (editor.state.selection.empty && !editor.isActive('link')) editor.chain().focus().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run();
    else chain.setLink({ href }).run();
  });
  const tools: [string, string, object | undefined, () => void][] = [
    ['Bold', 'bold', undefined, () => editor.chain().focus().toggleBold().run()],
    ['Italic', 'italic', undefined, () => editor.chain().focus().toggleItalic().run()],
    ['Heading', 'heading', { level: 3 }, () => editor.chain().focus().toggleHeading({ level: 3 }).run()],
    ['List', 'bulletList', undefined, () => editor.chain().focus().toggleBulletList().run()],
    ['Quote', 'blockquote', undefined, () => editor.chain().focus().toggleBlockquote().run()],
    ['Link', 'link', undefined, () => { link.hidden = !link.hidden; input.value = editor.getAttributes('link').href ?? ''; if (!link.hidden) input.focus(); }],
  ];
  const buttons = tools.map(([label, name, attrs, run]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // keeps the selection
    b.addEventListener('click', run);
    bar.append(b);
    return () => b.setAttribute('aria-pressed', String(editor.isActive(name, attrs)));
  });
  bar.append(link);
  editor.on('transaction', () => buttons.forEach((b) => b()));
  buttons.forEach((b) => b());
  /** The new Markdown, or undefined if the text wasn't touched. */
  return { value: () => (touched ? editor.getMarkdown().replace(/&nbsp;/g, ' ').trim() : undefined) };
}
