# Data Plan

No external data sources: the artifact is populated by user input and its own actions. If that changes, finalize the plan again with a `data_plan` object carrying the `markdown` body.

## Mascot images (build-time assets)

- `client/src/assets/totomaru-normal.webp` — user-supplied image (`~/workspace/user/files/1797270475573_0_ymbh.png`, chosen by the user on 2026-12-14), resized to 640×640 WebP.
- `client/src/assets/totomaru-happy.webp`, `totomaru-sleepy.webp`, `totomaru-shy.webp` — expression variants generated from that character (source files in `~/workspace/totonoiri/candidates/`), resized to 640×640 WebP.
- `icon.png` — space icon, copied byte-for-byte from `~/workspace/totonoiri/candidates/totomaru-icon.png` (512×512 square crop of Totomaru's face from the user-supplied mascot image), at the user's request on 2026-12-15.
