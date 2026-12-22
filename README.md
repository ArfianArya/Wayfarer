# Wayfarer — thewayfarerpath.com

Static site hosted on Cloudflare. Pushing to `main` deploys it (see `wrangler.jsonc`,
which copies the site into `dist/`). `.assetsignore` lists files that are not published.

| Page | File |
|---|---|
| Homepage | index.html |
| Profile | about.html |
| Projects | projects.html (`projects.html#behance` opens the Behance tab) |
| iuGO case study | rsg.html |
| VetIT case study | vetit.html |
| Gamuda Land case study | gamuda.html |
| MediaMICE case study | mediamice.html |

`wf-runtime.js` renders the page templates (the `{{ }}` placeholders, show/hide
and repeat blocks, clicks). `case.css` styles the case-study pages. `case-toc.js` turns their side table of content
into a bottom bar at 1100px and narrower. Images are in
`assets/`.
Behance covers are in `assets/behance/`, named by Behance project ID.
