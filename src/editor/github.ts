// Reads and saves the site's files through GitHub's API. Every save is one commit on the main branch, so it can be undone from the history.
const BRANCH = 'main';

export class Problem extends Error { constructor(message: string, public signedOut = false) { super(message); } }

/** content: text, a photo, or null to delete. was: the version that was opened, so a newer one is never overwritten. */
export interface Change { path: string; content: string | Blob | null; was?: string }

const base64 = async (b: Blob) => {
  const url = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  return url.slice(url.indexOf(',') + 1);
};

export class GitHub {
  constructor(private key: string, private repo: string) {}

  private async call(path: string, body?: unknown, method = body ? 'POST' : 'GET') {
    let r: Response;
    try {
      r = await fetch(`https://api.github.com/repos/${this.repo}/git/${path}`, {
        method, cache: 'no-store', body: body ? JSON.stringify(body) : undefined,
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.key}` },
      });
    } catch { throw new Problem("Couldn't reach GitHub. Check your connection and try again."); }
    if (r.ok) return r.json();
    if (r.status === 401) throw new Problem("GitHub doesn't accept this key. It may have expired, so make a new one.", true);
    if ((r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') || r.status === 429) throw new Problem('GitHub is asking to slow down. Wait a few minutes and try again.');
    if (r.status === 403 || r.status === 404) throw new Problem(`This key can't change ${this.repo}. Check that the key includes this repository, with Contents set to "Read and write".`, true);
    throw Object.assign(new Problem(`GitHub couldn't do that (error ${r.status}). Try again in a minute.`), { status: r.status });
  }

  /** Stores a scrap of text that no file uses, which GitHub allows only if the key can really save. */
  check() { return this.call('blobs', { content: 'editor', encoding: 'utf-8' }); }

  /** Every file on the site now: path to version. */
  async files() {
    const commit = (await this.call(`ref/heads/${BRANCH}`)).object.sha as string;
    const tree = (await this.call(`commits/${commit}`)).tree.sha as string;
    const list = (await this.call(`trees/${tree}?recursive=1`)).tree as { path: string; sha: string }[];
    return { commit, tree, files: new Map(list.map((f) => [f.path, f.sha])) };
  }

  async read(version: string) {
    const bytes = Uint8Array.from(atob((await this.call(`blobs/${version}`)).content.replace(/\s/g, '')), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  /** Saves all changes together and returns the commit, with the new version of each file. */
  async save(changes: Change[], message: string) {
    const versions = new Map<string, string>();
    for (const c of changes) if (c.content !== null) {
      const body = typeof c.content === 'string' ? { content: c.content, encoding: 'utf-8' } : { content: await base64(c.content), encoding: 'base64' };
      versions.set(c.path, (await this.call('blobs', body)).sha);
    }
    for (let attempt = 1; ; attempt++) {
      const now = await this.files();
      for (const c of changes) if (now.files.get(c.path) !== c.was) {
        throw new Problem('This page was changed somewhere else after you opened it, so nothing was saved. Copy any text you want to keep, then reload.');
      }
      const tree = await this.call('trees', { base_tree: now.tree, tree: changes.map((c) => ({ path: c.path, mode: '100644', type: 'blob', sha: versions.get(c.path) ?? null })) });
      const commit = await this.call('commits', { message, tree: tree.sha, parents: [now.commit] });
      try {
        await this.call(`refs/heads/${BRANCH}`, { sha: commit.sha, force: false }, 'PATCH');
        return { commit: commit.sha as string, versions };
      } catch (e) {
        // Someone saved another page in the same moment: look again and put this change on top of theirs.
        if ((e as { status?: number }).status !== 422 || attempt === 3) throw e;
      }
    }
  }
}
