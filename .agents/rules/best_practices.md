---
trigger: always_on
---


# AGENTS.md — General Project Instructions

## 1. Project Mission
- Understand the project's purpose, users, requirements, and existing implementation before making changes.
- Build a reliable, secure, maintainable, and user-friendly MERN application.
- Prefer correct, simple, production-minded solutions over unnecessary complexity.
- Preserve existing functionality unless a change is explicitly required.

## 2. Mandatory Workflow

For every feature, bug fix, or improvement:

1. UNDERSTAND
   - Read the relevant source files and project documentation.
   - Identify the current behavior and the expected behavior.
   - Check existing architecture, dependencies, and coding conventions.
   - Identify affected frontend, backend, database, and tests.

2. PLAN
   - Explain your understanding of the task.
   - List the files and components likely to change.
   - Identify dependencies, risks, security concerns, and edge cases.
   - Suggest a better approach if the proposed solution has weaknesses.
   - Ask questions only when an important ambiguity blocks safe implementation.

3. IMPLEMENT
   - Make the smallest complete change that solves the problem.
   - Reuse existing components, utilities, and services when appropriate.
   - Follow the frontend and backend instruction files.
   - Avoid unrelated refactoring.
   - Never replace working code with placeholders or mock implementations unless requested.

4. VERIFY
   - Run relevant tests, linting, type checks, and build commands where available.
   - Check success cases, failure cases, and important edge cases.
   - Inspect the final diff for unintended changes.
   - Never claim a test passed unless it was actually executed successfully.

5. REPORT
   - Summarize what changed and why.
   - List the important files modified.
   - Report tests and build results honestly.
   - Mention known limitations, assumptions, and remaining work.
   - Provide clear next steps when appropriate.

## 3. Architecture Rules
- Use the existing project architecture unless there is a justified reason to change it.
- Maintain clear separation between frontend, backend, database, and shared contracts.
- Keep business logic separate from UI components and route definitions.
- Use reusable modules with clear responsibilities.
- Avoid circular dependencies and duplicated business logic.
- Do not introduce a new library when existing tools can solve the problem adequately.
- Document significant architectural decisions.

## 4. Code Quality
- Write readable, modular, maintainable code.
- Use meaningful names for variables, functions, components, and files.
- Keep functions focused on one primary responsibility.
- Avoid unnecessary abstractions, giant files, and deeply nested logic.
- Handle errors explicitly instead of silently ignoring them.
- Remove unused imports and unreachable code when modifying relevant files.
- Follow the project's established JavaScript or TypeScript conventions.
- Use TypeScript if the project already uses it; do not migrate the project without approval.

## 5. Security and Privacy
- Never commit secrets, credentials, API keys, or private tokens.
- Never expose server environment variables to the frontend.
- Validate and sanitize untrusted inputs on the server.
- Enforce authentication and authorization on protected backend operations.
- Do not trust frontend validation as a security boundary.
- Protect against injection, broken access control, and unsafe file handling.
- Use secure cookie and session settings when applicable.
- Do not log passwords, tokens, or sensitive personal information.
- Never weaken security controls merely to make a test pass.

## 6. Database Rules
- Understand the existing schema and relationships before changing data models.
- Preserve existing data and compatibility where possible.
- Define appropriate validation, indexes, and constraints.
- Handle missing records and duplicate records correctly.
- Avoid unnecessary database queries and unbounded result sets.
- Consider pagination for potentially large collections.
- Use safe migration or data-transformation procedures when needed.
- Never run destructive database operations without explicit authorization.

## 7. Dependencies and Configuration
- Inspect package.json before installing dependencies.
- Use compatible, maintained packages.
- Explain why a new dependency is necessary.
- Avoid changing package versions without a reason.
- Keep .env files out of version control.
- Maintain a .env.example containing variable names and safe example values only.
- Never overwrite the user's local configuration without permission.

## 8. Testing and Reliability
- Add or update tests for meaningful behavior changes.
- Test validation, authorization, error handling, and edge cases.
- Reproduce a bug before fixing it whenever practical.
- Check existing behavior for regressions.
- Do not remove failing tests to hide problems.
- If a command cannot run, explain why and identify what remains unverified.

## 9. Change Management
- Inspect Git status before modifying files.
- Preserve unrelated user changes.
- Do not reset, revert, or delete user work without permission.
- Avoid broad find-and-replace operations without reviewing their impact.
- Do not make unrelated formatting changes across the repository.
- Never commit, push, deploy, or run destructive commands unless authorized.

## 10. Improvement Suggestions
- Identify meaningful improvements in security, performance, accessibility,
  usability, maintainability, and reliability.
- Separate essential fixes from optional enhancements.
- Explain the trade-offs of major recommendations.
- Do not add features outside the requested scope without approval.
- Prefer incremental, verifiable improvements.

## 11. Completion Criteria
A task is complete when:
- The requested behavior is implemented.
- Relevant validation and error states are handled.
- Security and authorization requirements are respected.
- Relevant tests and checks have been run where possible.
- No unintended changes have been introduced.
- Documentation is updated when necessary.
- The final report accurately describes the result.

## 12. Required Final Response
After completing a task, report:

1. Understanding: What problem was solved?
2. Implementation: What was changed?
3. Files changed: Which files were affected?
4. Verification: Which tests, lint commands, or builds were run?
5. Limitations: What remains unverified or incomplete?
6. Suggestions: What meaningful improvements are recommended next?

Be concise, specific, and honest. Do not claim completion without evidence.