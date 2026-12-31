import { useDeferredValue, useEffect, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { bnNumber } from "../../i18n/labels";
import { control, primary, secondary } from "../tuitions/parts";
import { SITE_URL } from "../../utils/usePageMeta";
import { Book } from "./catalog";
import { drawShelf } from "./picture";

const NAME_KEY = "gb-bookshelf-name";
const readName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
};

const SharePicture = ({ books }: { books: Book[] }) => {
  const [name, setName] = useState(readName);
  const [picture, setPicture] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const wanted = useDeferredValue(name.trim());

  useEffect(() => {
    let current = true;
    let url = "";
    try {
      localStorage.setItem(NAME_KEY, wanted);
    } catch {
      // Private mode: the name is typed again next time.
    }
    drawShelf(books, wanted)
      .then((blob) => {
        if (!current) return;
        url = URL.createObjectURL(blob);
        setPicture({ file: new File([blob], "bookshelf-gronthobilash.png", { type: "image/png" }), url });
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [books, wanted]);

  const canShare = !!picture && !!navigator.canShare?.({ files: [picture.file] });
  const share = async () => {
    if (!picture) return;
    try {
      await navigator.share({ files: [picture.file], text: `আমার ${bnNumber(books.length)}টা বই পড়া হয়েছে। ${SITE_URL}/bookshelf` });
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast.error("শেয়ার করা গেল না। ছবিটা সেভ করে পোস্ট দাও।");
    }
  };

  return (
    <div className="space-y-4 pt-3">
      <label className="block text-base font-semibold text-stone-900">
        ছবিতে তোমার নাম <span className="font-normal text-stone-600">(না দিলেও চলবে)</span>
        <input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} className={`${control} mt-1.5 font-normal`} />
      </label>
      {failed ? (
        <p role="alert" className="text-base text-stone-800">ছবিটা বানানো গেল না। অন্য ব্রাউজারে চেষ্টা করো।</p>
      ) : picture ? (
        <img src={picture.url} width={1080} height={1350} alt="তোমার বুকশেলফের ছবি" className="mx-auto h-auto max-h-[52vh] w-auto max-w-full rounded-lg border border-stone-200" />
      ) : (
        <div className="mx-auto aspect-[4/5] max-h-[52vh] rounded-lg bg-stone-200" />
      )}
      {picture && !failed && (
        <div className="flex flex-wrap justify-center gap-3">
          {canShare && <button type="button" onClick={share} className={`${primary} gap-2`}><Share2 size={18} aria-hidden="true" /> শেয়ার করো</button>}
          <a href={picture.url} download={picture.file.name} className={`${canShare ? secondary : primary} gap-2`}><Download size={18} aria-hidden="true" /> ছবি সেভ করো</a>
        </div>
      )}
    </div>
  );
};

export default SharePicture;
