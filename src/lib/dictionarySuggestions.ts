/** Cleans a word the way the Dictionary stores it. */
export const normalizeCustomWord = (word: string) =>
  word
    .replace(/[<>"']/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The longest word or phrase the Dictionary accepts. */
export const MAX_CUSTOM_WORD_LENGTH = 50;

// A suggestion longer than this is a rewrite, not a misheard term.
const MAX_SUGGESTION_WORDS = 3;
const MAX_SUGGESTIONS = 5;

const EDGE_PUNCTUATION = /^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu;

const stripEdges = (token: string) => token.replace(EDGE_PUNCTUATION, "");

const endsSentence = (token: string | undefined) =>
  token === undefined || /[.!?…]["')\]]*$/.test(token);

interface Hunk {
  removed: string[];
  added: string[];
  /** Whether the added words start a sentence. */
  atSentenceStart: boolean;
}

/** The runs of words that differ between `before` and `after`, by LCS. */
const diffWords = (before: string[], after: string[]): Hunk[] => {
  const a = before.map(stripEdges);
  const b = after.map(stripEdges);
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] =
        a[i] === b[j]
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const hunks: Hunk[] = [];
  let current: Hunk | null = null;
  const flush = () => {
    if (current) hunks.push(current);
    current = null;
  };
  const open = (j: number): Hunk =>
    (current ??= {
      removed: [],
      added: [],
      atSentenceStart: endsSentence(after[j - 1]),
    });

  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      flush();
      i++;
      j++;
    } else if (
      j < b.length &&
      (i >= a.length || lcs[i][j + 1] >= lcs[i + 1][j])
    ) {
      open(j).added.push(after[j]);
      j++;
    } else {
      open(j).removed.push(before[i]);
      i++;
    }
  }
  flush();
  return hunks;
};

const words = (text: string) => text.split(/\s+/).filter(Boolean);

/**
 * Words and short phrases the user wrote in place of what Handy heard, worth
 * offering for the Dictionary: replacements of at most three words (and at
 * most one more than they replace) that aren't already in it. Added words
 * with nothing replaced, and capitalizing the first word of a sentence, are
 * left out.
 */
export const suggestDictionaryWords = (
  original: string,
  edited: string,
  customWords: readonly string[],
): string[] => {
  const known = new Set(customWords.map((word) => word.toLowerCase()));
  const suggestions: string[] = [];

  for (const hunk of diffWords(words(original), words(edited))) {
    if (hunk.removed.length === 0 || hunk.added.length === 0) continue;
    if (hunk.added.length > MAX_SUGGESTION_WORDS) continue;
    // A misheard term is about as long as what replaced it; more is a rewrite.
    if (hunk.added.length > hunk.removed.length + 1) continue;

    const phrase = normalizeCustomWord(stripEdges(hunk.added.join(" ")));
    if (!phrase || phrase.length > MAX_CUSTOM_WORD_LENGTH) continue;
    if (!/\p{L}|\p{N}/u.test(phrase)) continue;

    const removed = stripEdges(hunk.removed.join(" "));
    const caseOnly = removed.toLowerCase() === phrase.toLowerCase();
    if (caseOnly && hunk.atSentenceStart) continue;

    const key = phrase.toLowerCase();
    if (known.has(key)) continue;
    known.add(key);
    suggestions.push(phrase);
    if (suggestions.length === MAX_SUGGESTIONS) break;
  }

  return suggestions;
};
