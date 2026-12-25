/** One of Macan's nine lives. */
export interface Chapter {
  life: number;
  title: string;
  /** When and where. */
  setting: string;
  /** The name he wants to hear. */
  keeper: string;
  /** Where to begin. Shown to people who have found the life before this one. */
  hint?: string;
  text: string;
}

export const defineChapter = (chapter: Chapter): Chapter => chapter;
