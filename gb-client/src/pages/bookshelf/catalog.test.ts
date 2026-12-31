import { describe, expect, it } from "vitest";
import text from "./catalog.txt?raw";
import { GENRES, parseCatalog, searchBooks, withAdded } from "./catalog";

const books = parseCatalog(text);
const first = (query: string) => searchBooks(books, query, "")[0]?.title;

describe("bookshelf list", () => {
  it("holds each book once, in a known genre", () => {
    expect(books.length).toBeGreaterThan(1000);
    expect(books.every((b) => b.title && b.author && GENRES.some((g) => g.value === b.genre))).toBe(true);
    const seen = books.map((b) => `${b.genre} ${b.key}`);
    expect(seen.filter((k, i) => seen.indexOf(k) !== i)).toEqual([]);
  });

  it.each([
    ["pother panchali", "পথের পাঁচালী"],
    ["pather pachali", "পথের পাঁচালী"],
    ["debi", "দেবী"],
    ["দেবী", "দেবী"],
    ["sesher kobita", "শেষের কবিতা"],
    ["ekattorer dinguli", "একাত্তরের দিনগুলি"],
    ["chander pahar", "চাঁদের পাহাড়"],
    ["dipu number 2", "দীপু নাম্বার টু"],
    ["surjo dighol bari", "সূর্য দীঘল বাড়ী"],
    ["সূর্য দীঘল বাড়ি", "সূর্য দীঘল বাড়ী"],
    ["আলকেমিস্ট", "The Alchemist"],
    ["ma anisul", "মা"],
  ])("finds %s", (query, title) => expect(first(query)).toBe(title));

  it("finds nothing for nonsense", () => expect(searchBooks(books, "zzzz", "")).toEqual([]));

  it("does not repeat a book that a visitor added too", () => {
    const { title, author, genre } = books[0];
    expect(withAdded(books, [{ title, author, genre }])).toHaveLength(books.length);
  });
});
