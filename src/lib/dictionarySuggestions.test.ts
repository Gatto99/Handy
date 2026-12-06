import assert from "node:assert/strict";
import { suggestDictionaryWords } from "./dictionarySuggestions";

const suggest = (original: string, edited: string, known: string[] = []) =>
  suggestDictionaryWords(original, edited, known);

// A misheard name becomes a suggestion.
assert.deepEqual(
  suggest("I use cloud code daily.", "I use Claude Code daily."),
  ["Claude Code"],
);

// Punctuation around the replacement is not part of it.
assert.deepEqual(
  suggest("Deploy it to cuber nettis.", "Deploy it to Kubernetes."),
  ["Kubernetes"],
);

// Words already in the Dictionary aren't suggested again, whatever the case.
assert.deepEqual(suggest("ask jean", "ask Jeanne", ["jeanne"]), []);

// Unchanged text, punctuation-only edits and added words suggest nothing.
assert.deepEqual(suggest("hello world", "hello world"), []);
assert.deepEqual(suggest("hello world", "Hello, world!"), []);
assert.deepEqual(suggest("see you", "see you tomorrow"), []);

// Capitalizing a sentence's first word is not a term, but a name mid-sentence is.
assert.deepEqual(suggest("ok. then we go", "ok. Then we go"), []);
assert.deepEqual(suggest("we met anna", "we met Anna"), ["Anna"]);

// Long rewrites are not dictionary terms.
assert.deepEqual(
  suggest("this is wrong", "this sentence is completely different now"),
  [],
);

// Several fixes in one edit, each once.
assert.deepEqual(
  suggest(
    "tell jon about the jira ticket and jon again",
    "tell John about the Jira ticket and John again",
  ),
  ["John", "Jira"],
);

console.log("dictionarySuggestions: all assertions passed");
