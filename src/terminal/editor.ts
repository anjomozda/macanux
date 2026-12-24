import { createStore, type Store } from '../core/store.ts';
import { applyCandidate, sharedPrefix, type Candidate, type Completion } from './complete.ts';
import type { History } from './history.ts';

export interface EditorState {
  text: string;
  cursor: number;
  /** What Tab found when it could not decide. Gone with the next key. */
  completion: Completion | undefined;
  /** Set while Ctrl+R is searching. Then `text` is what is searched for. */
  search: { match: string | undefined; index: number } | undefined;
}

export type Motion = 'left' | 'right' | 'word-left' | 'word-right' | 'start' | 'end';
export type Deletion = 'word' | 'to-start' | 'to-end';

const EMPTY: EditorState = { text: '', cursor: 0, completion: undefined, search: undefined };

export interface EditorOptions {
  history: History;
  complete: (text: string, cursor: number) => Completion;
  suggestions: () => boolean;
}

/** The line that is being typed. Knows the keys of readline, but nothing about the browser. */
export class LineEditor {
  readonly state: Store<EditorState> = createStore(EMPTY);
  readonly #options: EditorOptions;
  /** Position in the history, counted from the end. 0 is the line being typed. */
  #back = 0;
  #draft = '';
  #killed = '';

  constructor(options: EditorOptions) {
    this.#options = options;
  }

  get text(): string {
    return this.state.get().text;
  }

  /** The grey text behind the cursor. */
  get suggestion(): string {
    const { text, cursor, search } = this.state.get();
    if (search || cursor !== text.length || !this.#options.suggestions()) return '';
    return this.#options.history.suggest(text)?.slice(text.length) ?? '';
  }

  /** The field on the page has changed. */
  input(text: string, cursor: number): void {
    const { search } = this.state.get();
    if (search) this.#find(text, 0);
    else this.#set(text, cursor);
  }

  insert(text: string): void {
    const { text: line, cursor } = this.state.get();
    this.input(line.slice(0, cursor) + text + line.slice(cursor), cursor + text.length);
  }

  /** Replaces the line, for a click on a command. */
  fill(text: string): void {
    this.#set(text, text.length);
  }

  /** The cursor was moved with a finger or the mouse. */
  place(cursor: number): void {
    this.state.set((state) => ({ ...state, cursor, completion: undefined }));
  }

  move(motion: Motion): void {
    const { text, cursor } = this.state.get();
    const targets: Record<Motion, () => number> = {
      left: () => Math.max(0, cursor - 1),
      right: () => Math.min(text.length, cursor + 1),
      'word-left': () => text.slice(0, cursor).search(/\S+\s*$/),
      'word-right': () => cursor + (/^\s*\S+/.exec(text.slice(cursor))?.[0].length ?? 0),
      start: () => 0,
      end: () => text.length,
    };
    const next = Math.max(0, targets[motion]());
    if ((motion === 'right' || motion === 'end') && cursor === text.length && this.suggestion) {
      this.fill(text + this.suggestion);
      return;
    }
    this.state.set((state) => ({ ...state, cursor: next, completion: undefined }));
  }

  erase(what: Deletion): void {
    const { text, cursor } = this.state.get();
    const from = what === 'word' ? Math.max(0, text.slice(0, cursor).search(/\S+\s*$/)) : 0;
    const [start, end] = what === 'to-end' ? [cursor, text.length] : [from, cursor];
    if (start === end) return;
    this.#killed = text.slice(start, end);
    this.#set(text.slice(0, start) + text.slice(end), start);
  }

  /** Brings back what was erased last. */
  yank(): void {
    this.insert(this.#killed);
  }

  history(direction: 'older' | 'newer'): void {
    const { lines } = this.#options.history;
    const next = this.#back + (direction === 'older' ? 1 : -1);
    if (next < 0 || next > lines.length) return;
    if (this.#back === 0) this.#draft = this.text;
    this.#back = next;
    const text = next === 0 ? this.#draft : lines.at(-next)!;
    this.state.set({ ...EMPTY, text, cursor: text.length });
  }

  tab(): void {
    const { text, cursor, search } = this.state.get();
    if (search) {
      this.accept();
      return;
    }
    const completion = this.#options.complete(text, cursor);
    const { candidates, start, end } = completion;
    if (candidates.length === 0) return;
    if (candidates.length === 1) {
      this.choose(candidates[0]!, completion);
      return;
    }
    const shared = sharedPrefix(candidates);
    const typed = text.slice(start, end);
    if (shared.length > typed.length && shared.toLowerCase().startsWith(typed.toLowerCase())) {
      const line = text.slice(0, start) + shared + text.slice(end);
      this.state.set({
        ...EMPTY,
        text: line,
        cursor: start + shared.length,
        completion: { ...completion, end: start + shared.length },
      });
      return;
    }
    this.state.set((state) => ({ ...state, completion }));
  }

  choose(candidate: Candidate, completion = this.state.get().completion): void {
    if (!completion) return;
    const { text, cursor } = applyCandidate(this.text, completion, candidate);
    this.#set(text, cursor);
  }

  /** Starts a search, or goes on to the next older match. */
  search(): void {
    const { text, search } = this.state.get();
    if (search) this.#find(text, search.index + 1);
    else this.#find('', 0);
  }

  /** Takes the result of the search into the line. */
  accept(): void {
    const { search } = this.state.get();
    if (search) this.fill(search.match ?? '');
  }

  /** Closes the search or the list of candidates. False when there was nothing to close. */
  dismiss(): boolean {
    const { search, completion } = this.state.get();
    if (search) this.fill('');
    else if (completion) this.state.set((state) => ({ ...state, completion: undefined }));
    else return false;
    return true;
  }

  /** Returns the line and starts a new one. */
  take(): string {
    this.accept();
    const { text } = this;
    this.#set('', 0);
    return text;
  }

  #find(query: string, index: number): void {
    const matches = query === '' ? [] : this.#options.history.search(query);
    // The oldest match stays when there is nothing older.
    const at = Math.min(index, Math.max(0, matches.length - 1));
    this.state.set({
      ...EMPTY,
      text: query,
      cursor: query.length,
      search: { match: matches[at], index: at },
    });
  }

  #set(text: string, cursor: number): void {
    this.#back = 0;
    this.state.set({ ...EMPTY, text, cursor: Math.min(cursor, text.length) });
  }
}
