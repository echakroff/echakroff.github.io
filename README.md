# Evan Chakroff portfolio

Every work is one file in `src/content/works`. The overview, the timeline and each work's page are built from those files.
Saving a change to the `main` branch publishes the site automatically, usually within a few minutes.

## Set up once

1. On GitHub, open **Settings > Pages** and set **Source** to **GitHub Actions**. (On GitHub's free plan the repository must be public.)
2. Open the **Actions** tab, choose **Publish site** and press **Run workflow**.
3. Go to https://app.pagescms.org, sign in with GitHub, and install its GitHub App on this repository only. The free plan covers everything here.

## Edit with forms (easiest)

At https://app.pagescms.org, open this repository.

- **Add a work:** Works > add an entry. Only the title, kind and first day are required. Save.
- **Change a work:** open it, edit, save.
- **Add photos:** in a work, add an item under Photos and upload. The first photo is the main one.
  Use JPG, PNG or WebP. iPhone HEIC photos need exporting as JPG first. Large photos are resized for the web automatically, but keep each under 25 MB.
- **Add a video:** paste its YouTube or Flickr link. To start partway through, add `&t=` and the number of seconds, such as `&t=90`. If YouTube says the video can't play on other sites, turn on "Open on YouTube".
- **Take a work off the site without deleting it:** turn on "Hide from the site". The file is still visible in the public repository.
- **Change the front page line or biography:** About.

## Edit without Pages CMS

The same files can be edited on github.com: open a file in `src/content/works`, press the pencil, change it, and commit. Upload photos to `src/uploads`. To add a work, copy an existing file's contents into a new `.md` file.

## If a change doesn't appear

Look at the **Actions** tab. A red mark means that change couldn't be built, and the previous version of the site stays online. Open it to see which file is the problem, then fix that file or undo the change from its **History**.

## Your own domain

Add a file `public/CNAME` holding only the domain, such as `example.com`, and set the same domain in **Settings > Pages**.

## Run it on your computer (optional)

With Node.js 22.12 or later: `npm install`, then `npm run dev`.
