// A content file: settings between --- lines, then the text. Only settings that really changed are rewritten.
import { parseDocument, isMap } from 'yaml';

export class Entry {
  private doc; private indentSeq: boolean; body: string;
  constructor(source: string) {
    const m = source.match(/^---\r?\n([\s\S]*?)\r?\n?---[ \t]*(?:\r?\n([\s\S]*))?$/);
    if (!m) throw new Error("This file isn't in the expected format.");
    this.doc = parseDocument(m[1] || '{}');
    if (this.doc.errors.length || !isMap(this.doc.contents)) throw new Error("This file's settings couldn't be read.");
    this.doc.contents.flow = false;
    this.indentSeq = !/^- /m.test(m[1]); // keep the file's own list style
    this.body = (m[2] ?? '').trim();
  }
  get data(): Record<string, any> { return this.doc.toJS(); }
  /** An empty value removes the setting. */
  set(key: string, value: unknown) {
    const empty = value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length);
    if (empty) this.doc.delete(key);
    else if (JSON.stringify(this.data[key]) !== JSON.stringify(value)) this.doc.set(key, this.doc.createNode(value));
  }
  toString() { return `---\n${this.doc.toString({ lineWidth: 0, indentSeq: this.indentSeq }).trimEnd()}\n---\n${this.body ? this.body + '\n' : ''}`; }
}
