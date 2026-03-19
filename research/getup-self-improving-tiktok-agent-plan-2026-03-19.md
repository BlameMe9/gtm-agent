# GetUp Self-Improving TikTok Agent Plan

## Summary

Build an autonomous marketing system for GetUp that starts with one TikTok account using a brainrot and hype clip to GetUp CTA format. The system should scrape high-performing videos, extract short hook segments, cut into a GetUp anti-doomscroll CTA, publish, read performance, and continuously improve future creatives from what works.

The system should be designed from the start as a self-improving closed loop. It must learn from retention, clicks, and downstream outcomes, then mutate hooks, edits, CTAs, and source patterns automatically. After the first account works, expand to the second account archetype: reaction remixes, where scraped reaction videos are transformed by swapping the person with AI and replacing the text and CTA with GetUp messaging.

## Core Account Strategy

### Account 1: Brainrot To CTA

- Scrape popular TikTok-style hype and brainrot videos
- Extract high-retention opening clips
- Hard cut into GetUp CTA messaging about doomscrolling too much
- Publish, measure, and improve automatically

### Account 2: Reaction Swap To CTA

- Scrape reaction-style source videos
- Replace the on-screen person with AI-generated or AI-swapped talent
- Rewrite the on-screen text and captions into GetUp CTA variants
- Reuse the same self-improving loop from account 1

## System Requirements

- Platform priority is TikTok first
- First implementation proves one account before scaling
- The target is end-to-end automation
- Optimize for hook hold rate first, then CTA clicks and install intent
- Do not build a low-cost fallback creative mode
- Center the architecture around solving automated video creation and editing
- Use a custom compositing and editing pipeline instead of depending entirely on a single SaaS video generator

## Core Architecture

- `Source Scraper`
  - Collect viral source videos, captions, overlays, account context, and performance proxies
- `Hook Extractor`
  - Find the highest-stop-power opening segments
- `Creative Strategy Engine`
  - Decide which hooks, edits, pacing, CTAs, and overlays to test next
- `Custom Video Engine`
  - Build final short-form videos from scraped clips, app demos, subtitles, overlays, music, transitions, and AI-transformed footage
- `Publisher`
  - Handle TikTok publishing flow, starting with a safer path and moving toward fully automated publishing
- `Analytics Learner`
  - Read performance and turn winners into the next batch automatically

## Video Engine Direction

Treat video generation as a layered system, not a single prompt-to-video call.

Required capabilities:
- Source clip ingestion and clipping
- Hook window extraction
- GetUp app footage insertion
- Subtitle and text overlay rendering
- Transition and beat timing control
- Aspect ratio normalization for 9:16 output
- Reaction-person replacement for account 2
- End card and CTA overlay rendering
- Render scoring before publish
- Asset fingerprinting to avoid near-duplicate reposts

Preferred implementation style:
- Deterministic, code-driven rendering
- `ffmpeg` or equivalent for assembly
- Reusable render templates
- Stored metadata for every source and every output

## Self-Improving Loop

Every post should be stored as an experiment with:
- source-video lineage
- source segment choice
- hook type
- CTA variant
- overlay style
- edit pattern
- posting time
- performance results

The learner should update:
- which source-account styles create the best opening hold
- which clip lengths work best
- which transitions preserve retention
- which CTA patterns drive clicks and profile visits
- which combinations should be repeated, varied, or retired

Loop cadence:
- Daily: rank yesterday's creatives and queue variants
- Weekly: refresh source pools, retire stale angles, and promote winners into reusable templates

## Data Objects And Jobs

Core objects:
- `SourceVideo`
- `SourceSegment`
- `HookPattern`
- `CreativeBrief`
- `ContentBrick`
- `RenderTemplate`
- `AccountStrategy`
- `RenderJob`
- `PublishJob`
- `PerformanceSnapshot`
- `LearningUpdate`

Core jobs:
- `discover-sources`
- `extract-hooks`
- `generate-briefs`
- `render-batch`
- `score-renders`
- `publish-posts`
- `sync-performance`
- `learn-and-mutate`

## Research Inputs Used

This plan is based primarily on:
- [calendar-links-2026-03-09.md](C:/Users/Sebas/OneDrive/1_Projects/Claude%20code/Template/claude-code-showcase/research/calendar-links-2026-03-09.md)

Most relevant inspirations captured there:
- Mau Baron hook-plus-CTA clipping model
- Ernesto Lopez self-improving content loop
- Alex Nguyen OpenClaw plus Postiz orchestration pattern
- MrTok scene-library and training-data approach

## Acceptance Criteria

- Generate a week of posts for the first TikTok account
- Store full source lineage and experiment metadata for each post
- Automatically change the next batch based on prior performance
- Keep the architecture ready for the second reaction account without redesign
- Validate the full loop from scrape to learn with dry runs before considering it production-ready
