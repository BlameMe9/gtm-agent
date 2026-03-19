# GetUp Autonomous Video Agent

An AI-powered autonomous marketing system for GetUp, the app that locks your phone until you walk. The project's job is to automatically create, edit, publish, analyze, and improve short-form video content that drives installs.

## Quick Facts

- **Stack**: Next.js (App Router), TypeScript (^5.0.0), Tailwind CSS
- **Test Command**: `npm test`
- **Lint Command**: `npm run lint`
- **Build Command**: `npm run build`
- **Dev Command**: `npm run dev`
- **Primary Platform**: TikTok
- **Initial Scope**: Prove 1 account before scaling
- **Core Challenge**: Automated video creation and editing

## Project Purpose

This is not a generic marketing hub. It is a focused autonomous growth engine for GetUp.

The first account should:
- Scrape popular hype and brainrot videos
- Extract high-retention opening clips
- Cut into a GetUp CTA about doomscrolling too much
- Publish and measure performance
- Learn from what works and automatically improve the next batch

The second account should:
- Scrape reaction-style videos
- Replace the on-screen person with AI
- Rewrite text and captions into GetUp CTAs
- Run the same self-improving loop

## Key Directories

- `app/` - Next.js App Router pages, layouts, and route handlers
- `app/api/` - API route handlers for agent actions and integrations
- `lib/` - Utility functions, helpers, shared logic
- `lib/agents/` - Agent logic and orchestration
- `lib/integrations/` - Third-party platform integrations and adapters
- `lib/templates/` - Content templates, prompt templates, and render templates
- `research/` - Source research, strategy notes, and saved plans
- `public/` - Static assets

## Code Style

- TypeScript strict mode enabled
- Prefer `interface` over `type` except for unions and intersections
- No `any` - use `unknown` instead
- Use early returns and avoid nested conditionals
- Keep automation logic explicit over clever

## Critical Rules

### System Goal
- The target is end-to-end automation
- The system must continuously improve using performance data
- Optimize for hook hold rate first, then CTA clicks and install intent
- Treat every post as an experiment with stored lineage and results

### Video Pipeline
- Center the architecture around solving automated video creation and editing
- Prefer deterministic, code-driven editing and rendering
- Track all render inputs and outputs
- Avoid near-duplicate reposts
- Score renders before publish
- Do not build a low-cost fallback creative mode

### Content Strategy
- Account 1 is `brainrot_to_cta`
- Account 2 is `reaction_swap_to_cta`
- Winning patterns must directly feed the next batch
- Losing patterns should be reduced or retired automatically

### Error Handling
- Never swallow errors silently
- Always surface clear feedback when an agent action fails
- Log errors with enough context to debug integration and automation issues

### API And Integration Safety
- Never hard-code API keys or secrets - use environment variables
- Rate-limit outbound API calls to respect platform limits
- Validate all external API responses before processing
- Handle auth token expiry and refresh gracefully

### Verification Before Done
- Never mark a task complete without proving it works
- Dry-run the full loop: scrape -> brief -> render -> publish -> analytics -> learn
- Mock external providers where practical

## Core Subsystems

- `Source Scraper` - Collects viral source videos, captions, overlays, and account context
- `Hook Extractor` - Finds the most effective opening segments to reuse
- `Creative Strategy Engine` - Decides what hooks, edits, and CTA variants to test next
- `Custom Video Engine` - Builds final short-form videos from scraped clips, app demos, subtitles, overlays, and AI-transformed footage
- `Publisher` - Handles TikTok publishing workflow
- `Analytics Learner` - Reads performance and updates future creative strategy automatically

## Memory Files To Maintain

- `product.md` - GetUp facts, positioning, and proof points
- `voice.md` - Brand tone and writing rules
- `content-rules.md` - Content constraints and banned claims
- `brainrot-account.md` - Rules and winning patterns for account 1
- `reaction-account.md` - Rules and winning patterns for account 2
- `cta-library.md` - CTA variants
- `hook-library.md` - Hook patterns and learned winners

## Git Conventions

- **Branch naming**: `{initials}/{description}` (for example `sd/add-publisher-adapter`)
- **Commit format**: Conventional Commits (`feat:`, `fix:`, `docs:`, etc.)
- **PR titles**: Same as commit format

## Core Principles

- Simplicity first
- Explicit over clever
- Track outcomes, not just outputs
- Build the feedback loop into the system from the start
- The hardest and most important problem is video generation and editing quality
