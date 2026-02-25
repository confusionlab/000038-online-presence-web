# AGENTS.md

## Styling
- Use Tailwind CSS utility classes for new UI styling and layout work.
- Prefer editing existing Tailwind class lists over introducing new CSS modules.
- Add custom CSS only when Tailwind utilities cannot reasonably express the requirement.

## Basic Workflow
- Use `pnpm` for workspace scripts and dependency management.
- Prefer existing scripts from root `package.json` and app-level `package.json` files.
- Never run `pnpm dev`; assume development servers are already running unless the user explicitly asks otherwise.
- For local search, prefer `rg` / `rg --files`.

## Skills
A skill is a set of local instructions to follow that is stored in a `SKILL.md` file.

### Available skills
- sanity-content-edit: Safe local JSON pull/edit/push workflow for Sanity project/experiment content where Sanity remains source of truth. Use when an AI agent should edit wording in exported JSON and push back with revision-safe patches. (file: /Users/kihaahn/.codex/skills/sanity-content-edit/SKILL.md)

### How to use skills
- Trigger if the user explicitly references `sanity-content-edit` or asks for AI editing of Sanity JSON via the local pull/edit/push workflow.
- Read `/Users/kihaahn/.codex/skills/sanity-content-edit/SKILL.md` and follow its guardrails exactly.
