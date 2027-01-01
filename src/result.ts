import type { TFile } from "obsidian";
import type { Match } from "./match-marker";

/** Something that can be previewed or opened. */
export interface Result {
  /** Identical for two results only if they are the same row. */
  id: unknown;
  file: TFile;
  /** The matched text, unless this stands for the file as a whole. */
  match?: Match;
  /** Where in the file the preview goes; the top if missing. */
  previewAt?: Record<string, unknown>;
  /** Where in the file opening it goes. */
  openAt: Record<string, unknown>;
}
