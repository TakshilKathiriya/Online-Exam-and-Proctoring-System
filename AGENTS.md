# Project Rules & Style Guidelines

## Strict No-Emoji Policy
- **Never use emojis anywhere in this project from today onwards.**
- This applies universally to:
  - UI text, headings, buttons, alerts, toasts, badges, and modal copy
  - HTML, JSX, CSS (content pseudo-elements), and templates
  - Code comments, docstrings, and documentation (markdown files)
  - Console logs, console errors, debug messages, and server logs
  - Commit messages, automated tests, and assistant chat responses
- Instead of emojis, use clean text labels, standard typography, or vector SVG icons when visual indicators are needed.

## Mandatory Pre-Action Understanding & Plan Confirmation
- **Before taking any modifying actions or implementing code changes, agents must always state:**
  1. **What is understood:** A clear explanation of what the agent understands from the user request and existing codebase state.
  2. **Options and suggestions:** Provide concrete design options or improvement suggestions before implementing.
  3. **Plan of action:** The specific proposed plan of action, files to modify or create, and rationale.
  4. **Interactive confirmation:** Use the interactive question modal (`ask_question` tool) with selectable options (e.g., "(Recommended) Yes, proceed with this plan", "No, adjust approach") and the built-in textbox for user improvement feedback, rather than asking the user to manually type "yes" or "no" in chat.
- Do not execute modifying actions, write code, or run state-altering commands without first confirming understanding and obtaining approval through this interactive modal.


## Core Development & Engineering Best Practices
- **Verification Before Completion:**
  Always compile and verify changes (e.g. running `npm run build` in the `client` folder or verifying backend routes) before declaring any task complete. Never report a task as finished without testing compilation.
- **Minimal & Surgical Scope:**
  Only edit files and components directly relevant to the user request. Do not rewrite, reformat, or alter unrelated working features.
- **Contract & Interface Preservation:**
  Keep existing API route endpoints, socket events, database schemas, and function parameters backward-compatible to avoid breaking other parts of the system.
- **Documentation & Comment Integrity:**
  Never delete existing architectural comments, configuration notes, or docstrings unless the underlying code itself is intentionally deprecated.
- **Zero Magic Strings:**
  Use shared constants for roles, exam statuses, question states, and violation types rather than raw strings scattered across files.
- **Guaranteed Hardware & Resource Cleanup:**
  Any component that opens a camera stream (`navigator.mediaDevices.getUserMedia`) must stop every track in its cleanup callback to release the user's hardware immediately upon unmount.
