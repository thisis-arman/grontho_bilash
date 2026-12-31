// The books a visitor can pick from. catalog.txt holds them as
//   # genre
//   Author | other spellings :: *Title=other spellings; Title; ...
// where * marks the well-known ones, shown first.

export const GENRES = [
  { value: "novel", bn: "উপন্যাস ও গল্প", en: "Novels & stories", deep: "#1f4d45", pale: "#cfe0d8" },
  { value: "crime", bn: "থ্রিলার ও গোয়েন্দা", en: "Thriller & detective", deep: "#44403c", pale: "#d9d5d0" },
  { value: "kid", bn: "কিশোর ও সায়েন্স ফিকশন", en: "Young readers & sci-fi", deep: "#a85d05", pale: "#fde9b8" },
  { value: "poem", bn: "কবিতা ও নাটক", en: "Poetry & plays", deep: "#8c2f39", pale: "#f3d5d3" },
  { value: "war", bn: "মুক্তিযুদ্ধ", en: "Liberation War", deep: "#3f6212", pale: "#dde8c4" },
  { value: "non", bn: "নন-ফিকশন", en: "Non-fiction", deep: "#1e3a5f", pale: "#d3dfec" },
  { value: "self", bn: "আত্মউন্নয়ন ও ক্যারিয়ার", en: "Self-help & career", deep: "#5b2a5e", pale: "#e6d6e8" },
  { value: "faith", bn: "ধর্ম", en: "Religion", deep: "#0f5c6e", pale: "#cfe5ea" },
] as const;
export type Genre = (typeof GENRES)[number]["value"];
export const genreOf = (value: Genre) => GENRES.find((g) => g.value === value)!;

export interface Book {
  title: string;
  author: string;
  genre: Genre;
}
export interface CatalogBook extends Book {
  key: string;
  known: boolean;
  words: Word[]; // of the title, then the author, then other spellings
  titleWords: number;
}

// Letters, vowel signs and digits only. The server uses the same rule.
const flat = (text: string) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
export const keyOf = ({ title, author }: Pick<Book, "title" | "author">) => `${flat(title) || title}|${flat(author) || author}`;

// ── Search ───────────────────────────────────────────────────────────────
// People write Bangla names in English letters, each in their own way: "pother
// panchali", "pather pachali". Both alphabets are cut down to the consonants
// that such spellings agree on, so পথের পাঁচালী and "pother panchali" meet.

const CONSONANTS: Record<string, string> = {
  ক: "k", খ: "k", গ: "g", ঘ: "g", ঙ: "n", চ: "c", ছ: "c", জ: "j", ঝ: "j", ঞ: "n", ট: "t", ঠ: "t", ড: "d", ঢ: "d", ণ: "n",
  ত: "t", থ: "t", দ: "d", ধ: "d", ন: "n", প: "p", ফ: "f", ব: "b", ভ: "b", ম: "m", য: "j", র: "r", ল: "l", শ: "s", ষ: "s",
  স: "s", হ: "h", ৎ: "t", "\u0982": "n",
};
const BANGLA = /[\u0980-\u09ff]/;
const VOWEL = /^[অআইঈউঊঋএঐওঔaeiou]/;

const sound = (word: string) => {
  const start = VOWEL.test(word) ? "a" : "";
  const letters = BANGLA.test(word)
    ? word
        .replace(/[ডঢ]\u09bc/g, "র")
        .replace(/য\u09bc/g, "")
        .replace(/ক্ষ/g, "ক")
        .replace(/জ্ঞ/g, "গ")
        .replace(/(?<!র)\u09cd\u09af/g, "")
        .replace(/([সশদতজন])্ব/g, "$1")
        .replace(/./gu, (c) => CONSONANTS[c] ?? "")
    : word
        .replace(/ksh|kkh|kh|ck|q/g, "k")
        .replace(/chh|ch/g, "ç")
        .replace(/c(?=[eiy])/g, "s")
        .replace(/c/g, "k")
        .replace(/ç/g, "c")
        .replace(/gh/g, "g")
        .replace(/sh/g, "s")
        .replace(/th/g, "t")
        .replace(/dh/g, "d")
        .replace(/ph/g, "f")
        .replace(/bh|v/g, "b")
        .replace(/jh|z/g, "j")
        .replace(/x/g, "ks")
        .replace(/[^bcdfghjklmnprst]/g, "");
  // An h inside a word is often left out ("rahman", "roman"), and so is an n
  // before another consonant (পাঁচালী is "panchali" or "pachali").
  return start + letters.replace(/(?!^)h/g, "").replace(/(.)\1+/g, "$1").replace(/(?!^)n(?=[a-z])/g, "").replace(/(.)\1+/g, "$1");
};

// The first vowel tells হিমু from হুমায়ূন. The one that Bangla leaves unwritten is o or a.
const SIGNS: Record<string, string> = { "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ৃ": "ri", "ে": "e", "ৈ": "o", "ো": "o", "ৌ": "ou" };
const firstVowel = (word: string) => {
  if (!BANGLA.test(word)) return word.match(/[aeiou]/)?.[0] ?? "";
  const sign = word.match(/^[^\u09be-\u09cc]?(?:\u09cd.|\u09bc)*([\u09be-\u09cc])/u)?.[1];
  return sign ? SIGNS[sign] ?? "" : "oa";
};
const sameVowel = (a: string, b: string) => {
  const [x, y] = [firstVowel(a), firstVowel(b)];
  return !!x && !!y && (x.includes(y) || y.includes(x));
};

interface Word {
  text: string;
  sound: string;
}
const wordsOf = (text: string): Word[] =>
  text
    .normalize("NFC")
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => ({ text: word, sound: sound(word) }));

const score = (asked: Word, word: Word) => {
  if (word.text === asked.text) return 6;
  if (word.text.startsWith(asked.text)) return 5;
  if (asked.text.length > 2 && word.text.includes(asked.text)) return 3;
  if (!asked.sound || !word.sound) return 0;
  const same = word.sound === asked.sound;
  // One alphabet: only a spelling slip is left (বাড়ি, বাড়ী).
  if (BANGLA.test(asked.text) === BANGLA.test(word.text)) return same && asked.sound.length > 2 ? 1 : same && asked.sound.length > 1 && sameVowel(asked.text, word.text) ? 1 : 0;
  if (sameVowel(asked.text, word.text)) return same ? 4 : asked.sound.length > 1 && word.sound.startsWith(asked.sound) ? 2 : 0;
  return same && asked.sound.length > 2 ? 3 : 0;
};

export const searchBooks = (books: CatalogBook[], query: string, genre: Genre | "") => {
  const inGenre = genre ? books.filter((b) => b.genre === genre) : books;
  const asked = wordsOf(query);
  if (!asked.length) return [...inGenre.filter((b) => b.known), ...inGenre.filter((b) => !b.known)];
  return inGenre
    .map((book) => {
      let total = book.known ? 0.5 : 0;
      for (const word of asked) {
        const best = Math.max(0, ...book.words.map((w, i) => {
          const points = score(word, w);
          // A title word counts more than the author, most of all in a short title.
          return points && i < book.titleWords ? points + 1 + 1 / book.titleWords : points;
        }));
        if (!best) return { book, total: 0 };
        total += best;
      }
      return { book, total };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total)
    .map((r) => r.book);
};

// ── Reading the list ─────────────────────────────────────────────────────

const entry = (book: Book, known = false, also = ""): CatalogBook => ({
  title: book.title,
  author: book.author,
  genre: book.genre,
  key: keyOf(book),
  known,
  words: wordsOf(`${book.title} ${book.author} ${also}`),
  titleWords: wordsOf(book.title).length,
});

export const parseCatalog = (text: string): CatalogBook[] => {
  const books: CatalogBook[] = [];
  let genre: Genre = "novel";
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("# ")) genre = line.slice(2) as Genre;
    const [who, titles] = line.split(" :: ");
    if (!titles) continue;
    const [author, also = ""] = who.split(" | ");
    for (const item of titles.split("; ")) {
      const [title, other = ""] = item.replace(/^\*/, "").split("=");
      books.push(entry({ title, author, genre }, item.startsWith("*"), `${also} ${other}`));
    }
  }
  return books;
};

// Our own list, then the books visitors added.
export const withAdded = (books: CatalogBook[], added: Book[]) => {
  const have = new Set(books.map((b) => b.key));
  return [...books, ...added.map((b) => entry(b)).filter((b) => !have.has(b.key))];
};
