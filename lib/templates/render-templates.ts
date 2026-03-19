import type { RenderTemplate } from "@/lib/types";

export const BRAINROT_TO_CTA_TEMPLATE: RenderTemplate = {
  id: "tmpl-brainrot-standard",
  name: "Standard Brainrot to CTA",
  accountType: "brainrot_to_cta",
  layers: [
    {
      brickType: "clip",
      zIndex: 0,
      startSeconds: 0,
      endSeconds: null, // Dynamic based on source clip
      position: { x: 0, y: 0 },
      size: "fill",
      transition: null,
    },
    {
      brickType: "end_card",
      zIndex: 0,
      startSeconds: -3, // Negative = relative to end
      endSeconds: null,
      position: { x: 0, y: 0 },
      size: "fill",
      transition: "cut",
    },
    {
      brickType: "subtitle",
      zIndex: 1,
      startSeconds: 0,
      endSeconds: null,
      position: { x: 0, y: 1600 },
      size: { width: 1080, height: 200 },
      transition: null,
    },
  ],
  outputWidth: 1080,
  outputHeight: 1920,
  outputFps: 30,
};

export const REACTION_SWAP_TEMPLATE: RenderTemplate = {
  id: "tmpl-reaction-standard",
  name: "Standard Reaction Swap to CTA",
  accountType: "reaction_swap_to_cta",
  layers: [
    {
      brickType: "clip",
      zIndex: 0,
      startSeconds: 0,
      endSeconds: null,
      position: { x: 0, y: 0 },
      size: "fill",
      transition: null,
    },
    {
      brickType: "overlay",
      zIndex: 1,
      startSeconds: 0,
      endSeconds: null,
      position: { x: 0, y: 0 },
      size: "fill",
      transition: "fade",
    },
    {
      brickType: "end_card",
      zIndex: 0,
      startSeconds: -4,
      endSeconds: null,
      position: { x: 0, y: 0 },
      size: "fill",
      transition: "slide_up",
    },
    {
      brickType: "subtitle",
      zIndex: 2,
      startSeconds: 0,
      endSeconds: null,
      position: { x: 0, y: 1600 },
      size: { width: 1080, height: 200 },
      transition: null,
    },
  ],
  outputWidth: 1080,
  outputHeight: 1920,
  outputFps: 30,
};

export const ALL_TEMPLATES: RenderTemplate[] = [
  BRAINROT_TO_CTA_TEMPLATE,
  REACTION_SWAP_TEMPLATE,
];
