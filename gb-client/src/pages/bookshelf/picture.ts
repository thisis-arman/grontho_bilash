import balooBangla from "@fontsource/baloo-da-2/files/baloo-da-2-bengali-800-normal.woff2";
import balooLatin from "@fontsource/baloo-da-2/files/baloo-da-2-latin-800-normal.woff2";
import { bnNumber } from "../../i18n/labels";
import { Book, GENRES } from "./catalog";
import { onShelf, spineOf } from "./shelf";

// Draws the picture people share: 1080 x 1350, the tallest a Facebook or
// Instagram post shows in full. Every shelf with books is in it.

const WIDTH = 1080;
const HEIGHT = 1350;
const EDGE = 60;
const TOP = 226; // where the shelves start
const BOTTOM = 1226; // and end
const LABEL = 70; // the plank, the name under it and some air
const BOOK = 204; // the tallest book, leaning, at scale 1
const GAP = 40;
const TILT = (7 * Math.PI) / 180;
const LEAN_ROOM = 48; // a leaning book needs space on both sides

const INK = "#1c1917";
const SOFT = "#66605b";
const PAPER = "#fffdf8";
const display = (size: number) => `800 ${size}px "Baloo Picture", "Hind Siliguri", sans-serif`;
const body = (size: number, weight = 400) => `${weight} ${size}px "Hind Siliguri", sans-serif`;

// নুসরাত -> নুসরাতের, রিয়া -> রিয়ার. Names in other letters get "-এর".
const ownerOf = (name: string) => {
  const last = name.slice(-1);
  if (/(?:[ক-হৎ]|\u09bc)$/.test(name)) return `${name}ের`;
  return /[\u09be-\u09cc]/.test(last) ? `${name}র` : `${name}-এর`;
};

// The site itself skips Baloo on a slow line. A picture can wait for it.
let baloo: Promise<unknown> | undefined;
const loadBaloo = () =>
  (baloo ??= Promise.all(
    [
      [balooBangla, "U+0951-0952, U+0964-0965, U+0980-09FE, U+200C-200D, U+25CC"],
      [balooLatin, "U+0000-00FF"],
    ].map(async ([file, unicodeRange]) => document.fonts.add(await new FontFace("Baloo Picture", `url(${file})`, { weight: "800", unicodeRange }).load()))
  ).catch(() => (baloo = undefined)));

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });

const cut = (ctx: CanvasRenderingContext2D, text: string, room: number) => {
  if (ctx.measureText(text).width <= room) return text;
  // Whole letters, so a joined letter or a vowel sign is never cut in two.
  const letters = text.match(/(?:\p{L}\p{M}*\u09cd\u200d?)*\P{M}\p{M}*/gu) ?? [text];
  while (letters.length > 1 && ctx.measureText(`${letters.join("")}…`).width > room) letters.pop();
  return `${letters.join("").trimEnd()}…`;
};

const drawSpine = (ctx: CanvasRenderingContext2D, book: Book, colours: { deep: string; pale: string }, width: number, height: number, scale: number) => {
  const { pale } = spineOf(book);
  const text = pale ? colours.deep : "#ffffff";
  ctx.fillStyle = pale ? colours.pale : colours.deep;
  ctx.beginPath();
  ctx.roundRect(0, -height, width, height, [Math.min(4, width / 4), Math.min(4, width / 4), 0, 0]);
  ctx.fill();
  ctx.fillStyle = text;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(0, -height + 8 * scale, width, Math.max(1, 1.5 * scale));
  ctx.globalAlpha = 1;
  // Too thin to read: leave the colour only.
  const size = Math.min(16 * scale, width * 0.56);
  if (size < 9) return;
  ctx.save();
  ctx.translate(width / 2, -height / 2 + 5 * scale);
  ctx.rotate(Math.PI / 2);
  ctx.font = body(size, 600);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(cut(ctx, book.title, height - 26 * scale), 0, size * 0.08);
  ctx.restore();
};

type Shelf = { genre: (typeof GENRES)[number]; books: Book[] };
type Plank = Shelf & { total?: number }; // the name and the total stand under the last plank

const roomFor = (books: Book[]) => books.reduce((sum, b) => sum + spineOf(b).width + 2, 0) + (books.length > 2 ? LEAN_ROOM : 0);

// Splits a shelf into planks that each hold what fits.
const toPlanks = ({ genre, books }: Shelf, room: number): Plank[] => {
  const planks: Plank[] = [{ genre, books: [] }];
  for (const book of books) {
    const now = planks[planks.length - 1];
    if (now.books.length && roomFor([...now.books, book]) > room) planks.push({ genre, books: [book] });
    else now.books.push(book);
  }
  planks[planks.length - 1].total = books.length;
  return planks;
};

// The largest books that fit the picture, in one column or two.
const arrange = (shelves: Shelf[]) => {
  const options = (scale: number) =>
    [1, 2].map((columns) => {
      const width = (WIDTH - EDGE * 2 - GAP * (columns - 1)) / columns;
      return { columns, scale, planks: shelves.flatMap((shelf) => toPlanks(shelf, width / scale)) };
    });
  for (let scale = 2.4; scale > 0.45; scale -= 0.05) {
    const fits = options(scale).find((o) => Math.ceil(o.planks.length / o.columns) * (BOOK * scale + LABEL) <= BOTTOM - TOP);
    if (fits) return fits;
  }
  // Many hundreds of books: one plank a shelf, with thin books.
  const rows = Math.ceil(shelves.length / 2);
  return { columns: 2, scale: Math.min(1.5, ((BOTTOM - TOP) / rows - LABEL) / BOOK), planks: shelves.map((s): Plank => ({ ...s, total: s.books.length })) };
};

export const drawShelf = async (books: Book[], name: string): Promise<Blob> => {
  const [logo] = await Promise.all([
    loadImage("/logo-96.png"),
    loadBaloo(),
    ...[body(30), body(30, 600)].flatMap((font) => ["বই", "Book?"].map((text) => document.fonts.load(font, text))),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = SOFT;
  ctx.font = body(34);
  ctx.fillText(cut(ctx, name ? `${ownerOf(name)} বুকশেলফ` : "আমার বুকশেলফ", WIDTH - EDGE * 2), EDGE, 78);
  ctx.fillStyle = INK;
  ctx.font = display(76);
  ctx.fillText(`${bnNumber(books.length)}টা বই পড়া হয়েছে`, EDGE, 178);

  const shelves = GENRES.map((genre) => ({ genre, books: onShelf(books, genre.value) })).filter((s) => s.books.length);
  const { columns, scale, planks } = arrange(shelves);
  const columnWidth = (WIDTH - EDGE * 2 - GAP * (columns - 1)) / columns;
  const rowHeight = BOOK * scale + LABEL;
  const start = TOP + Math.max(0, (BOTTOM - TOP - rowHeight * Math.ceil(planks.length / columns)) / 2);

  planks.forEach((plank, i) => {
    const alone = columns === 2 && i === planks.length - 1 && i % 2 === 0;
    const width = alone ? WIDTH - EDGE * 2 : columnWidth;
    const left = EDGE + (i % columns) * (columnWidth + GAP);
    const floor = start + Math.floor(i / columns) * rowHeight + BOOK * scale;
    // Only a very large shelf still needs thinner books here.
    const across = Math.min(scale, width / roomFor(plank.books));

    let x = left;
    plank.books.forEach((book, n) => {
      const spine = spineOf(book);
      const last = plank.books.length > 2 && n === plank.books.length - 1;
      ctx.save();
      ctx.translate(last ? x + 24 * across : x, floor);
      if (last) ctx.rotate(-Math.min(TILT, Math.atan((22 * across) / (spine.height * scale))));
      drawSpine(ctx, book, plank.genre, spine.width * across, spine.height * scale, scale);
      ctx.restore();
      x += (spine.width + 2) * across;
    });

    ctx.fillStyle = INK;
    ctx.fillRect(left, floor, width, 4);
    if (!plank.total) return;
    ctx.font = body(27, 600);
    ctx.fillText(plank.genre.bn, left, floor + 38);
    ctx.fillStyle = SOFT;
    ctx.font = body(27);
    ctx.textAlign = "right";
    ctx.fillText(`${bnNumber(plank.total)}টা`, left + width, floor + 38);
    ctx.textAlign = "left";
  });

  let x = EDGE;
  if (logo) {
    const height = (logo.height / logo.width) * 54;
    ctx.drawImage(logo, x, 1290 - height / 2 - 4, 54, height);
    x += 68;
  }
  ctx.font = display(40);
  ctx.fillStyle = INK;
  ctx.fillText("গ্রন্থ", x, 1303);
  x += ctx.measureText("গ্রন্থ").width;
  ctx.fillStyle = "#b45309";
  ctx.fillText("বিলাস", x, 1303);
  ctx.fillStyle = INK;
  ctx.font = body(30);
  ctx.textAlign = "right";
  ctx.fillText("gronthobilash.com/bookshelf", WIDTH - EDGE, 1301);

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png"));
};
