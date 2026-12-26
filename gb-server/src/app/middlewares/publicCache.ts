import { RequestHandler } from "express";

// Lists that are the same for every visitor. Vercel keeps a copy close to the
// reader for a minute, and for five more it answers from that copy while it
// fetches a new one. Signed-in people always get a fresh answer.
// Only add a path here if its answer never depends on who is asking. Pages
// that count views (one book, one post) are left out on purpose.
const PUBLIC_LISTS = [
  /^\/books\/(all-products|shop-facets|products)$/,
  /^\/blogs(\/categories)?$/,
  /^\/(booklists|suggestions)(\/filters)?$/,
  /^\/(levels|faculties|departments)$/,
];

const publicCache: RequestHandler = (req, res, next) => {
  const path = req.path.replace(/\/+$/, "");
  if (req.method === "GET" && !req.headers.authorization && PUBLIC_LISTS.some((p) => p.test(path))) {
    res.set("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
  }
  next();
};

export default publicCache;
