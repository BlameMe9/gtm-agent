import type { AccountStrategy, HookPattern } from "@/lib/types";
import { ALL_TEMPLATES } from "@/lib/templates/render-templates";
import { loadCollection, saveCollection } from "@/lib/store";

export const SEED_HOOK_PATTERNS: HookPattern[] = [
  {
    id: "hook-brainrot-interrupt",
    label: "brainrot_interrupt",
    description: "Start with peak brainrot content, hard cut to CTA",
    exampleSegmentIds: [],
    avgRetentionRate: 0,
    useCount: 0,
    winRate: 0.5,
    status: "active",
  },
  {
    id: "hook-satisfaction-denial",
    label: "satisfaction_denial",
    description: "Oddly satisfying clip that cuts right before payoff, pivot to stop scrolling",
    exampleSegmentIds: [],
    avgRetentionRate: 0,
    useCount: 0,
    winRate: 0.5,
    status: "active",
  },
  {
    id: "hook-scroll-counter",
    label: "scroll_counter",
    description: "Overlay a fake time wasted counter that ticks up during the clip",
    exampleSegmentIds: [],
    avgRetentionRate: 0,
    useCount: 0,
    winRate: 0.5,
    status: "active",
  },
  {
    id: "hook-freeze-frame",
    label: "freeze_frame_callout",
    description: "Freeze the source clip mid-action, text appears calling out the viewer",
    exampleSegmentIds: [],
    avgRetentionRate: 0,
    useCount: 0,
    winRate: 0.5,
    status: "active",
  },
  {
    id: "hook-reaction-surprise",
    label: "reaction_surprise",
    description: "AI-swapped person reacts with exaggerated surprise to a doomscroll stat",
    exampleSegmentIds: [],
    avgRetentionRate: 0,
    useCount: 0,
    winRate: 0.5,
    status: "active",
  },
];

export const SEED_BRAINROT_STRATEGY: AccountStrategy = {
  id: "strat-brainrot",
  accountType: "brainrot_to_cta",
  activeHookPatternIds: [
    "hook-brainrot-interrupt",
    "hook-satisfaction-denial",
    "hook-scroll-counter",
    "hook-freeze-frame",
  ],
  activeCTAVariants: [
    "GetUp locks your phone until you walk.",
    "Stop scrolling. Start walking.",
    "You just watched this for no reason. GetUp would've stopped that.",
    "Be honest — how long have you been scrolling?",
    "What if your phone locked until you walked?",
  ],
  activeOverlayStyles: ["minimal_white", "bold_black", "none"],
  postsPerDay: 3,
  preferredPostTimes: ["09:00", "13:00", "19:00"],
  lastLearningUpdate: null,
  notes: "First account — brainrot hype clips to GetUp CTA",
};

export const SEED_REACTION_STRATEGY: AccountStrategy = {
  id: "strat-reaction",
  accountType: "reaction_swap_to_cta",
  activeHookPatternIds: [
    "hook-reaction-surprise",
    "hook-freeze-frame",
  ],
  activeCTAVariants: [
    "GetUp locks your phone until you walk.",
    "There's an app that literally won't let you scroll.",
    "Imagine not being able to open TikTok until you walk 500 steps.",
    "Your morning routine, but enforced.",
  ],
  activeOverlayStyles: ["minimal_white", "bold_black"],
  postsPerDay: 2,
  preferredPostTimes: ["10:00", "18:00"],
  lastLearningUpdate: null,
  notes: "Second account — reaction swap format, launches after account 1 proves the loop",
};

export async function seedDatabase(): Promise<void> {
  const existingHooks = await loadCollection<HookPattern>("hook_patterns");
  if (existingHooks.length === 0) {
    await saveCollection("hook_patterns", SEED_HOOK_PATTERNS);
  }

  const existingStrategies = await loadCollection<AccountStrategy>("account_strategies");
  if (existingStrategies.length === 0) {
    await saveCollection("account_strategies", [
      SEED_BRAINROT_STRATEGY,
      SEED_REACTION_STRATEGY,
    ]);
  }

  const existingTemplates = await loadCollection("render_templates");
  if (existingTemplates.length === 0) {
    await saveCollection("render_templates", ALL_TEMPLATES);
  }
}
