# Companion characters

One folder per character:

| File | What it holds |
| --- | --- |
| `character.ts` | Name, title, colour, panel text, countdown lines and the AI instruction. Plain TypeScript: the server loads it too. |
| `Art.tsx` | The drawing, as SVG groups inside the shared 220x180 frame. |
| `motion.css` | Rules and animations only this character uses. |

Shared by all: `index.ts` (the list, and which theme shows whom), `palette.ts` (common drawing colours), `../CompanionArt.tsx` (frame, bag, cheer marks) and `../companion.css` (layout, blink, breathing, countdown poses).

## Swap a character

1. Copy a folder, rename it, and edit the three files. Scope CSS rules to `.companion-<id>` and keep keyframe names unique.
2. Keep the class names you want shared behaviour from: `companion-body`, `-head`, `-eyes`, `-open-eye`, `-wink`, `-left-arm`, `-right-arm`, `-prop` (hidden when 5 minutes remain).
3. Replace the old entry in `index.ts` (`characters` and `themeCharacters`) and in the art map in `../CompanionArt.tsx`.
4. Update anything that names the old character (the main README and the companion tests), then run `npm test`, `npm run lint` and `npm run build`.
