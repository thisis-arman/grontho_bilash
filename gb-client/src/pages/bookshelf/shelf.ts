import { useEffect, useState } from "react";
import { Book, GENRES, Genre, keyOf } from "./catalog";

// The visitor's own shelf. It lives on their phone, so no login is needed.
const STORAGE_KEY = "gb-bookshelf";

const isBook = (b: unknown): b is Book => {
  const book = b as Book | null;
  return !!book && typeof book.title === "string" && typeof book.author === "string" && GENRES.some((g) => g.value === book.genre);
};

const read = (): Book[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isBook) : [];
  } catch {
    return [];
  }
};

export const useShelf = () => {
  const [books, setBooks] = useState<Book[]>(read);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
    } catch {
      // Private mode: the shelf lasts until the page is closed.
    }
  }, [books]);

  const add = ({ title, author, genre }: Book) =>
    setBooks((now) => (now.some((b) => keyOf(b) === keyOf({ title, author })) ? now : [...now, { title, author, genre }]));
  const remove = (key: string) => setBooks((now) => now.filter((b) => keyOf(b) !== key));
  return { books, add, remove };
};

export const onShelf = (books: Book[], genre: Genre) => books.filter((b) => b.genre === genre);

// How a book looks on the shelf: always the same for the same title.
export const spineOf = (book: Book) => {
  let n = 0;
  for (const c of book.title) n = (n * 31 + c.charCodeAt(0)) % 9973;
  const long = book.title.length > 16;
  return {
    height: 146 + (n % 5) * 9 + (book.title.length > 12 ? 14 : 0),
    width: book.title.length > 30 ? 62 : long ? 48 : 33 + (n % 4) * 3,
    pale: n % 7 < 3,
  };
};
