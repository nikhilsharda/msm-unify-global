# MSM Unify global homepage

The global brand homepage for MSM Unify, with a page for each nation.
Preview: https://msm-unify-global.vercel.app (set to noindex, not yet cleared for launch).

Plain HTML, CSS and JavaScript. There is no build step apart from the nation pages.

## Files

| File | What it does |
|---|---|
| `index.html` | The homepage, and the source of the shared header and footer |
| `styles.css` | All styles |
| `nav.js` | Mega menus, phone menu, and the tagline flying into the menu |
| `app.js` | Scroll sections, the audience motion scroll, the color change |
| `build3d.js`, `world.js` | The 3D hero (three.js) and its buildings |
| `build.js` | The 2D version of the hero, used when 3D is not available |
| `nations.py` | Country and institution lists. Builds the Nations menu and `nations/*.html` |

## Making changes

1. Edit the files. Do not edit `nations/*.html` by hand, they are generated.
2. Raise the `?v=` number in `index.html` so browsers load the new files.
3. Run `python3 nations.py` after any change to `index.html` or the country lists.

To preview, serve this folder from its root, for example `npx serve .`

three.js, smooth scroll, icons, flags and fonts load from public CDNs, so the page needs an internet connection.

## Deploying

Pushing here does not update the site. Files are copied to a separate folder linked to Vercel and deployed from there.
