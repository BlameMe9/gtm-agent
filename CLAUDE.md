# Marketing Agent

An AI-powered marketing agent that manages and executes marketing tasks across multiple projects. It handles content creation, campaign management, social media, analytics, and other marketing operations for the user's portfolio of projects.

## Quick Facts

- **Stack**: Next.js (App Router), TypeScript (^5.0.0), Tailwind CSS
- **Test Command**: `npm test`
- **Lint Command**: `npm run lint`
- **Build Command**: `npm run build`
- **Dev Command**: `npm run dev`

## Project Purpose

This agent serves as a centralized marketing hub that:
- Manages marketing across several of the user's projects simultaneously
- Generates and schedules marketing content (social posts, newsletters, copy)
- Tracks campaign performance and provides actionable insights
- Automates repetitive marketing workflows

## Key Directories

- `app/` - Next.js App Router pages, layouts, and route handlers
- `app/api/` - API route handlers for agent actions and integrations
- `lib/` - Utility functions, helpers, shared logic
- `lib/agents/` - Marketing agent logic and orchestration
- `lib/integrations/` - Third-party platform integrations (social media, email, analytics)
- `lib/templates/` - Content templates and prompt templates
- `public/` - Static assets

## Code Style

- TypeScript strict mode enabled
- Prefer `interface` over `type` (except unions/intersections)
- No `any` - use `unknown` instead
- Use early returns, avoid nested conditionals

## Git Conventions

- **Branch naming**: `{initials}/{description}` (e.g., `sd/add-twitter-integration`)
- **Commit format**: Conventional Commits (`feat:`, `fix:`, `docs:`, etc.)
- **PR titles**: Same as commit format

## Critical Rules

### Error Handling
- NEVER swallow errors silently
- Always surface clear feedback when an agent action fails
- Log errors with enough context to debug integration issues

### API & Integration Safety
- Never hard-code API keys or secrets — use environment variables
- Rate-limit outbound API calls to respect platform limits
- Validate all external API responses before processing
- Handle auth token expiry and refresh gracefully

## Workflow Orchestration

### 1. Plan Mode Default
- Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions)
- If something goes sideways, STOP and re-plan immediately
- Write detailed specs upfront to reduce ambiguity

### 2. Subagent Strategy
- Use subagents to keep main context window clean
- Offload research, exploration, and parallel analysis to subagents
- One task per subagent for focused execution

### 3. Self-Improvement Loop
- After ANY correction from the user: update `tasks/lessons.md` with the pattern
- Write rules for yourself that prevent the same mistake
- Review lessons at session start

### 4. Verification Before Done
- Never mark a task complete without proving it works
- Run tests, check logs, demonstrate correctness

### 5. Autonomous Bug Fixing
- When given a bug report: just fix it
- Point at logs, errors, failing tests — then resolve them
- Zero context switching required from the user

## Task Management

1. **Plan First**: Write plan to `tasks/todo.md` with checkable items
2. **Verify Plan**: Check in before starting implementation
3. **Track Progress**: Mark items complete as you go
4. **Document Results**: Add review section to `tasks/todo.md`
5. **Capture Lessons**: Update `tasks/lessons.md` after corrections

## Core Principles

- **Simplicity First**: Make every change as simple as possible. Impact minimal code.
- **No Laziness**: Find root causes. No temporary fixes. Senior developer standards.
- **Minimal Impact**: Changes should only touch what's necessary. Avoid introducing bugs.
