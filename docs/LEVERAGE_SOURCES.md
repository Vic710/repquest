# Leverage permission check

RepQuest looked for a clear public statement that reuse of Leverage content is allowed. No such permission was found, so this project did **not** import Leverage skill lists, grades, guides, 3D models, pose files, or images.

## What was checked

| Source | URL | Finding |
| --- | --- | --- |
| Site footer | https://leverage.fit/ | `© 2026 Leverage. All rights reserved. Founded in Italy.` |
| Terms of Use (updated 29 Dec 2026) | https://leverage.fit/terms/ | Personal, non-commercial reading and link sharing are allowed. Copying or republishing guides, illustrations, videos, or pose files in bulk, or using them commercially, requires written permission. Text, illustrations, videos, pose files, and site design are © Leverage unless stated otherwise. |
| Privacy / About | https://leverage.fit/privacy/ | Credits a third-party Poser model: “Character” by Redfox, CC BY 4.0 (`skfb.ly/6TGIn`). That licence covers Redfox’s model, not Leverage’s guides, grades, or reworked files. |
| License page | https://leverage.fit/license | 404. No site licence granting reuse. |
| robots.txt | https://leverage.fit/robots.txt | Content-Signal `use=reference`. Not a reuse licence. |
| GitHub | search for a leverage.fit repository | No public repo for leverage.fit. Unrelated projects named Leverage (for example `yuric/leverage`, a Mac agent app, and `originator1/Leverage`, a 2021 workout planner) are not this product. |
| Creator statement | public pages and search | No written statement allowing reuse of Leverage content. Contact listed: leishuo@leverage.fit. |

## Path taken

Original-content path:

- Own A–H+ grades and height/weight adjustment
- Own short skill guides
- Own SVG muscle map, plus highlighting on the existing OpenGym3D figures
- Credit in the app About panel and README: Inspired by Leverage (leverage.fit)

## Open assets already used by RepQuest

These are independent of Leverage:

- OpenGym3D rigged GLBs — MIT project + CC0 Mesh2Motion mocap (`public/models/opengym3d/`)
- Muscle map drawings in `src/components/MuscleMap.tsx` — original SVG for this repo

No Leverage source URLs were imported, so there is no per-asset import list.
