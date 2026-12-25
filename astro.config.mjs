import { existsSync } from 'node:fs';
import { defineConfig } from 'astro/config';

// Works out the web address from the repository name, so nothing here needs editing.
// With a custom domain (a public/CNAME file) or a <name>.github.io repository, the site sits at the root.
const [owner = 'local', repo = ''] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
const atRoot = !repo || repo.endsWith('.github.io') || existsSync('./public/CNAME');

export default defineConfig({
  site: `https://${owner.toLowerCase()}.github.io`,
  base: atRoot ? '/' : `/${repo}/`,
  trailingSlash: 'always',
});
