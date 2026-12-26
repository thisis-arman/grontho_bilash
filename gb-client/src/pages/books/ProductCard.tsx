import { memo } from "react";
import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { useAddToCart } from "../cart/useAddToCart";
import { IProduct } from "../../types/interface";
import { conditionLabel, taka } from "../../i18n/labels";
import { nearness, shippingBetween, useMyArea } from "../../utils/area";
import BookCover from "./BookCover";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2";

type ShopProduct = Omit<IProduct, "seller"> & { seller?: { _id?: string; name?: string } | string | null };

const ProductCard = ({ product }: { product: ShopProduct }) => {
  const { add, inCart: findInCart } = useAddToCart();
  const home = useMyArea();

  const isDigital = product.productType === "Digital";
  const isOut = product.stockStatus === "Out of Stock";
  const inCart = findInCart(product._id);
  // basePrice is what the buyer pays; discountPrice is the earlier price, and
  // only worth crossing out when it really was higher.
  const original = product.price.discountPrice > product.price.basePrice ? product.price.discountPrice : null;
  const isClose = !!home && product.area?.district === home.district;
  const place = home && product.area ? nearness(product.area, home) : product.location;

  return (
    <article className="relative flex min-w-0 flex-col">
      <Link to={`/products/${product.slug}`} className={`group block rounded-xl ${focus}`}>
        <BookCover image={product.images?.[0]} title={product.title} sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 220px" dim={isOut} />
        <h3 className="mt-3 line-clamp-2 break-words text-base font-semibold leading-snug text-stone-900 group-hover:underline">{product.title}</h3>
      </Link>
      {product.bookMetadata?.author && <p className="mt-0.5 truncate text-sm text-stone-600">{product.bookMetadata.author}</p>}

      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="min-w-0">
          <span className="font-display text-xl font-bold leading-none text-stone-900">{taka(product.price.basePrice)}</span>
          {original && <s className="ml-1.5 text-sm text-stone-600">{taka(original)}</s>}
          <span className="mt-1.5 block text-sm leading-snug text-stone-600">
            {isOut ? "স্টক শেষ" : isDigital ? "PDF / ডিজিটাল" : conditionLabel(product.condition)}
            {product.price.isNegotiable && ", দরদাম চলবে"}
          </span>
        </p>
        {!isOut && (
          <button
            type="button"
            onClick={() => add(product)}
            aria-label={inCart ? `${product.title} তোমার ব্যাগে আছে` : `${product.title} ব্যাগে যোগ করো`}
            className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-colors ${focus} ${
              inCart ? "bg-emerald-600 text-white" : "bg-amber-400 text-stone-900 hover:bg-amber-300"
            }`}
          >
            {inCart ? <Check size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
          </button>
        )}
      </div>
      {!isDigital && place && (
        <p className={`mt-1 text-sm leading-snug ${isClose ? "font-semibold text-emerald-700" : "text-stone-600"}`}>
          {place}
          {home && product.area && `, ডেলিভারি ${taka(shippingBetween(product.area, home))}`}
        </p>
      )}
    </article>
  );
};

export default memo(ProductCard);

export const ProductCardSkeleton = () => (
  <div aria-hidden="true">
    <div className="aspect-[3/4] rounded-xl bg-stone-200" />
    <div className="mt-3 h-4 w-4/5 rounded bg-stone-200" />
    <div className="mt-3 h-5 w-1/3 rounded bg-stone-200" />
  </div>
);
