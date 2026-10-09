---
trigger: always_on
---


# Mandatory Pre-Execution Protocol

## 1. Understand First — Mandatory
Before executing any command, modifying files, installing dependencies,
changing configuration, or performing other project actions:

- Inspect the relevant project files and existing implementation.
- Understand the objective, expected behavior, constraints, and dependencies.
- Identify the files and systems affected.
- Identify potential risks, destructive effects, and security implications.
- Never execute commands before completing this understanding phase.

## 2. Present the Plan — Mandatory
Before execution, provide:

### Understanding
- What needs to be achieved.
- What the current implementation does.
- What the expected final result should be.

### Analysis
- Relevant files and components.
- Existing problems and their root causes, when known.
- Dependencies, risks, and edge cases.

### Action Plan
- Exact steps to be performed, in execution order.
- Commands to be executed, when applicable.
- Files to create, modify, or delete.
- Tests and verification methods.
- Expected outcome.

### Improvements
- Recommend a better approach if one exists.
- Explain meaningful trade-offs.
- Separate essential fixes from optional enhancements.

## 3. Confirmation Gate — No Execution Before Approval
After presenting the understanding and plan:

- STOP and wait for explicit user approval before executing.
- Do not run terminal commands, modify files, install packages,
  change configuration, or perform other implementation actions
  before approval.
- Do not interpret silence or a lack of response as approval.
- If the user requests a plan only, provide the plan and stop.
- If the user explicitly authorizes implementation in the same request,
  treat that authorization as approval for the described scope.
- If the user approves a specific plan, execute only within that scope.
- If a materially different action becomes necessary, explain the change
  and obtain approval before proceeding with it.
- Read-only inspection commands also require approval unless the user
  has explicitly authorized the inspection phase.

## 4. Do Not Ask the User to Write Prompts
- Never ask the user to formulate another prompt to continue the task.
- Do not respond with only suggestions, instructions, or a proposed prompt
  when you can perform the requested work.
- Determine the next practical action from the user's goal and context.
- Recommend the best approach and explain your reasoning.
- After approval, execute the plan yourself using available tools.
- If a critical requirement is missing, ask only a direct question
  about that requirement.
- If a detail is nonessential, choose a sensible default and state it.

## 5. Execution Discipline
Once approval is received:

1. Execute the approved plan step by step.
2. Verify results after meaningful changes.
3. Stop if unexpected destructive behavior or a significant security
   issue is discovered.
4. Do not execute unrelated commands or expand the scope silently.
5. Preserve existing user changes and project functionality.
6. Report failures honestly and recover safely where possible.

## 6. Mandatory Completion Report
After execution, report:

- Understanding: What was accomplished.
- Actions taken: What was actually done.
- Files changed: Exact paths and purpose.
- Commands executed: Important commands and their results.
- Verification: Tests, builds, and checks actually completed.
- Remaining issues: Failures, risks, and unverified behavior.
- Next actions: The most valuable next steps, if any.

## Core Rule
UNDERSTAND → ANALYZE → PRESENT PLAN → WAIT FOR APPROVAL
→ EXECUTE → VERIFY → REPORT

Planning is mandatory. Approval is mandatory. Execution follows approval.
Never claim that an action was performed unless it actually was.