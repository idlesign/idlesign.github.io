# Maintaining idle projects

## Local preview

Use Python 3.12+, GitHub CLI and a modern browser. Sign in with `gh auth login` if needed.
From the repository root, run:

```bash
python3 -m scripts.build
```

Open `index.html` in a browser. The generated `catalog.js` and `releases.json` are ignored by Git.
The site uses local fonts and illustrations. Only opening a project with a PyPI link requests
monthly downloads from Shields.io. The badge shows a rounded count and links to the package on
PyPI Stats. It stays hidden if the request fails or the response contains no monthly count.

To run the offline tests with pytest installed, use `python3 -m pytest -q`.

## Editing projects

Copy `projects/deneg.toml` to a new filename. The filename stem is the project ID used in
`#project=deneg`, the release feed and the curated selections. Choose a stable ID.

- Put the main GitHub repository first in `repositories`. For a bundle, list each component once.
- Pick one or more categories and types from `scripts/catalog.py`.
- Choose an existing icon from the `i-*` symbols in `index.html`, omitting the prefix.
  For custom artwork add a matching `art-<project ID>` symbol to `index.html` with a
  `0 0 400 166` viewBox. Cards without artwork use their icon on the default background.
- Use HTTPS links. Only add a PyPI link after checking that the package belongs to the project.
- Write a summary for the card and a description for the dialog in `en`, `ru`, `es` and `zh-Hans`.
  Omit specific version numbers from both texts. The release feed shows versions separately.
- List the homepage picks under `all` in `catalog.toml`. For each category, list three picks or all its projects if there are fewer than three.

Curated order shows the selected projects first, then other projects by descending publication time,
then projects without releases by name. Filters narrow this order without replacing the selection.
A bundle sums the stars of its listed repositories and shows the most recently published of their
latest stable GitHub Releases. The dialog identifies which component was released.
Tags and package versions alone never create release entries.

## GitHub Pages

In Settings → Pages → Build and deployment, select **GitHub Actions** instead of deployment from
the master branch. Publish the workflow and sources on `master`. The workflow runs on pushes,
manually and at 00:17, 06:17, 12:17 and 18:17 UTC. It reads public repository data through the
temporary GitHub token. A failed build never replaces the live site.

Only the entry point, assets, generated data and the existing `lbc/` page are deployed.
Slides remain at <https://idlesign.github.io/idletalks/>. Once the feed is available at
<https://idlesign.github.io/releases.json>, the separate profile repository can use it.

GitHub may disable scheduled workflows after 60 days without repository activity.
Re-enable the workflow in Actions and run it manually if necessary.
