# Upstream pin and sanitization record

This folder is a **sanitized, text-only local derivative** of the Taste Skill frontend skill.

## Reviewed upstream

- Repository: `Leonxlnx/taste-skill`
- Reviewed commit: `033b4aa63209158a6a8dd90c8a20bc2e782efbca`
- Upstream skill directory: `skills/taste-skill`
- Upstream supporting skill: `skills/taste-copywriting`
- Reviewed on: 2026-12-31

Reviewed upstream file hashes (SHA-256):

- `skills/taste-skill/SKILL.md`: `d54ddbcd901b95015b03b161333e20f7bece25dd77cf720cd7e4984aebdbadb5`
- `skills/taste-copywriting/SKILL.md`: `b4b9f43112bb45db83a72d6a82be14d1114088b21a1759fc451ba078d05293b3`
- `SECURITY.md`: `0adb32794a9ba0295dfdb3999a01e6b66c1c51360a2bdbdcd618943b33182211`

The installed copy matched the reviewed upstream directories byte for byte at audit time (3,531 files, zero differences).

## What was removed

- The `Stop` hook and every hook command declared in the upstream `SKILL.md` frontmatter.
- All executable scripts and browser automation under `scripts/`, `tools/`, `assets/`, and `subskills/`.
- All HTML, JavaScript, CSS, fonts, images, and demo pages.
- All remote asset references, CDN loads, download instructions, and local server instructions.
- All references to upstream tooling, gate checks, generated kits, and project state files.
- The separate upstream `taste-copywriting` skill; its principles are folded into `references/copywriting.md`.

## What was retained

Only static design guidance, rewritten or copied and sanitized:

- `SKILL.md`
- `references/design-principles.md`
- `references/craft.md`
- `references/mockups.md`
- `references/copywriting.md`
- `references/craft-checklist.json`

No script, hook, network call, remote URL, or executable asset is shipped in this folder.

## Audit findings that did not justify keeping upstream code

- `library/sites.json` is 312 design-analysis entries with no addresses, URLs, hidden text, or instruction-like content. The scanner's "malicious file" claim did not reproduce.
- `thedeepend.space` and `extension.textmode.art` were absent from both the installed skill and the reviewed upstream checkout.
- The upstream Stop hook was real, but it was a local automation path, not remote code execution. It was still removed because this hardened skill must have no automatic execution path.
- Upstream scripts had strong local controls (pipe-based CDP, allowlisted HTTPS hosts, symlink-safe writes, bounded requests), but they still launched browsers and fetched remote content on explicit commands. None of those paths are needed for the design principles, so they were removed rather than patched.
