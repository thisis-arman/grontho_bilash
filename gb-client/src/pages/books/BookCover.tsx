import { ReactNode, useState } from "react";

// Cloudinary serves the picture at the size the page needs. Other addresses
// are used as they are.
const isCloudinary = (url: string) => url.includes("res.cloudinary.com") && url.includes("/image/upload/");
export const sized = (url: string, width: number) =>
  isCloudinary(url) ? url.replace("/image/upload/", `/image/upload/f_auto,q_auto,w_${width},c_limit/`) : url;
const srcSet = (url: string, widths: number[]) =>
  isCloudinary(url) ? widths.map((w) => `${sized(url, w)} ${w}w`).join(", ") : undefined;

// A book's picture on a 3:4 tile. Tall pictures fill it; wide ones are shown
// whole, because cropping them cuts the title in half. If the picture is
// missing or gone, the title stands in.
const BookCover = ({ image, title, sizes, dim, children }: { image?: string; title: string; sizes: string; dim?: boolean; children?: ReactNode }) => {
  const [failed, setFailed] = useState(false);
  const [wide, setWide] = useState(false);

  return (
    <span className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl bg-stone-200">
      {image && !failed ? (
        <img
          src={sized(image, 400)}
          srcSet={srcSet(image, [240, 360, 480, 640])}
          sizes={sizes}
          alt=""
          width={360}
          height={480}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          onLoad={(e) => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight)}
          className={`h-full w-full ${wide ? "object-contain" : "object-cover"} ${dim ? "opacity-50" : ""}`}
        />
      ) : (
        <span className="line-clamp-5 break-words p-4 text-center font-display text-lg font-bold leading-snug text-stone-700">{title}</span>
      )}
      {children}
    </span>
  );
};

export default BookCover;
