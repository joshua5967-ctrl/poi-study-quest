/** Only these data shapes cross the lesson boundary. Validate JSON before mounting.
 * Local code owns SVG/CSS and event handlers. Insert strings as text nodes only.
 */
export type Language = "en" | "ms" | "zh";

export interface FractionBars {
  parts: number; // integer 1..24
  shaded: number; // integer 0..parts
}

export interface BalanceScale {
  left: number; // integer units 0..100
  right: number; // integer units 0..100
}

export interface ScienceProcess {
  steps: readonly string[]; // 2..12, in order
}

export interface SentenceCharacterCard {
  language: Language;
  segments: readonly string[]; // 1..24 authored segments, preserve Unicode
}

export interface WidgetParams {
  "fraction-bars": FractionBars;
  "balance-scale": BalanceScale;
  "science-process": ScienceProcess;
  "sentence-character-card": SentenceCharacterCard;
}

export type WidgetId = keyof WidgetParams;
export type WidgetReference = {
  [K in WidgetId]: { readonly id: K; readonly params: WidgetParams[K] };
}[WidgetId];

export interface LessonUI {
  textSize: "normal" | "large";
  motion: "system" | "reduced";
}

export interface WidgetState {
  readonly stepIndex: number; // zero based
  readonly stepCount: number;
  readonly playing: boolean;
  readonly reducedMotion: boolean;
}

/** Mount paused at step zero. Use labelled native buttons, >=48 CSS px
 * touch targets, visible focus, keyboard activation and no hover dependency.
 * Honour OS or lesson reduction. In reduced mode use instant manual steps.
 */
export interface WidgetController {
  readonly state: WidgetState;
  play(): void; // resume unless reduced or at end
  pause(): void;
  replay(): void; // reset, then play only if motion allowed
  step(direction: -1 | 1): void; // pause and clamp to bounds
  setReducedMotion(enabled: boolean): void; // pause on enable
  destroy(): void; // cancel timers, animations and listeners
}

export type WidgetRegistry = {
  readonly [K in WidgetId]: (
    host: HTMLElement,
    params: Readonly<WidgetParams[K]>,
    ui: Readonly<LessonUI>
  ) => WidgetController;
};
