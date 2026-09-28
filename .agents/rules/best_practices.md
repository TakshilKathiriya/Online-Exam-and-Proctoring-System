---
trigger: always_on
---

# Rule: Engineering & Development Best Practices

## Directives for All Agents

### 1. Tests
Before declaring a task done, verify compilation using test cases. Do not leave broken workflow. 

### 2. Surgical Edits
Keep modifications targeted. Do not refactor files that are unrelated to the current task.

### 3. Preserving Contracts and Comments
Do not change existing API endpoints, socket payloads, or schema keys in ways that break dependent consumers. Preserve all code comments and documentation.

### 4. Zero Emojis
Strictly follow the No-Emoji policy across all files, code, tests, and chat interactions.

### 5. Resource Cleanups
Ensure event listeners, intervals, timeouts, and webcam streams are stopped/cleaned up in React `useEffect` return functions.

### 6. Interactive Plan Confirmation & Improvement Options
Before taking modifying actions or executing code changes:
- Provide clear options or suggestions for the proposed implementation.
- Use the interactive question tool (`ask_question`) to present options (such as proceeding or revising) with the built-in write-in textbox for user suggestions and improvements, instead of asking for manual "yes" or "no" text prompts in chat.

