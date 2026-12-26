import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, BookOpen, Lock, Minus, Plus, ShoppingBag, Trash2, Truck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { selectCurrentUser, TUser } from "../../redux/features/auth/authSlice";
import {
  CartItem,
  clearCart,
  getProductsFromCart,
  removeFromCart,
  syncCartItems,
  updateQuantity,
} from "../../redux/features/cart/cartSlice";
import { useCreateOrderMutation, useGetCartQuoteQuery } from "../../redux/features/order/orderApi";
import { usePageMeta } from "../../utils/usePageMeta";
import { bnNumber, taka } from "../../i18n/labels";
import { DISTRICT_OPTIONS, districtBn, setMyArea, SHIPPING_RATES, useMyArea } from "../../utils/area";

// Keep in sync with gb-server/src/app/modules/orders/order.quote.ts.
const REQUIRE_ADVANCE_DELIVERY_CHARGE = true;
const BKASH_NUMBER = "01883-350118";

// Delivery details are remembered on this device for next time.
const DETAILS_KEY = "gb-checkout-details";

type Method = "cod" | "bkash";

interface QuoteLine {
  book: string;
  quantity: number;
  status: "ok" | "limited" | "soldOut" | "unavailable" | "own";
  title?: string;
  slug?: string;
  image?: string;
  unitPrice?: number;
  productType?: "Physical" | "Digital";
  maxQuantity?: number;
  seller?: { _id: string; name?: string };
}

interface Quote {
  lines: QuoteLine[];
  parcels: { seller: string; sellerName?: string; itemsTotal: number; shipping: number; from?: string }[];
  subtotal: number;
  shipping: number;
  total: number;
  hasPhysical: boolean;
  canCheckout: boolean;
}


const PHONE_RE = /^01[3-9]\d{8}$/;
const TRX_RE = /^[A-Z0-9]{8,12}$/;
const BN = "০১২৩৪৫৬৭৮৯";
// People type the number in Bangla digits too.
const normalisePhone = (v: string) => v.replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).replace(/[\s-]/g, "").replace(/^\+?88/, "");

const STATUS_NOTE: Record<QuoteLine["status"], string | null> = {
  ok: null,
  limited: "এত কপি নেই, তাই কমিয়ে দিয়েছি।",
  soldOut: "বইটা বিক্রি হয়ে গেছে। ব্যাগ থেকে সরাও।",
  unavailable: "বইটা আর নেই। ব্যাগ থেকে সরাও।",
  own: "এটা তোমার নিজের বই। ব্যাগ থেকে সরাও।",
};

const field =
  "block w-full min-h-12 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-500 transition-colors focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200";
const labelClass = "mb-1.5 block text-base font-semibold text-stone-700";
const card = "rounded-2xl border border-stone-200 bg-white p-5 sm:p-6";

const loadDetails = () => {
  try {
    return JSON.parse(localStorage.getItem(DETAILS_KEY) ?? "{}") as Partial<{
      recipientName: string;
      phone: string;
      address: string;
      district: string;
    }>;
  } catch {
    return {};
  }
};

// Waits for the bag to stop changing before asking the server again, so
// tapping + five times sends one request, not five.
const useDebounced = <T,>(value: T, ms = 300) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
};

const Cart = () => {
  usePageMeta("তোমার ব্যাগ", undefined, undefined, { noindex: true });
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector(selectCurrentUser) as TUser | null;
  const items = useAppSelector(getProductsFromCart);
  const [createOrder, { isLoading: isPlacing }] = useCreateOrderMutation();

  const saved = useMemo(loadDetails, []);
  const home = useMyArea();
  const [district, setDistrict] = useState<string>(saved.district || home?.district || "");
  const [method, setMethod] = useState<Method>("cod");
  const [form, setForm] = useState({
    recipientName: saved.recipientName ?? user?.name ?? "",
    phone: saved.phone ?? "",
    email: user?.email ?? "",
    address: saved.address ?? "",
    note: "",
    trxId: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");

  const liveArgs = useMemo(
    () => ({ books: items.map(({ book, quantity }) => ({ book, quantity })), ...(district ? { deliveryDistrict: district } : {}) }),
    [items, district]
  );
  const quoteArgs = useDebounced(liveArgs);
  const { data, isFetching, isError, refetch } = useGetCartQuoteQuery(quoteArgs, { skip: items.length === 0 });
  const quote: Quote | undefined = data?.data;
  // True from the moment the bag or district changes until the new totals
  // arrive, so an order can never be placed against an out-of-date total.
  const totalsPending = isFetching || JSON.stringify(liveArgs) !== JSON.stringify(quoteArgs);
  const lineFor = (book: string) => quote?.lines.find((l) => l.book === book);

  // Bring the bag in line with the server: current price, title, image and
  // available copies. Tell the buyer if a price changed.
  const announcedPriceChange = useRef(false);
  useEffect(() => {
    if (!quote) return;
    let priceChanged = false;
    const updates = quote.lines
      .filter((line) => line.title)
      .map((line) => {
        const item = items.find((i) => i.book === line.book);
        if (!item) return null;
        const changes: Partial<CartItem> = {};
        if (line.unitPrice !== undefined && line.unitPrice !== item.price) {
          changes.price = line.unitPrice;
          priceChanged = true;
        }
        if (line.title !== item.bookTitle) changes.bookTitle = line.title!;
        if (line.image && line.image !== item.productImage) changes.productImage = line.image;
        if (line.productType && line.productType !== item.productType) changes.productType = line.productType;
        if (line.slug && line.slug !== item.slug) changes.slug = line.slug;
        if (line.seller && line.seller._id !== item.seller) changes.seller = line.seller._id;
        if (line.maxQuantity !== item.maxQuantity) changes.maxQuantity = line.maxQuantity;
        if (line.status === "limited" && line.quantity !== item.quantity) changes.quantity = line.quantity;
        return Object.keys(changes).length ? { book: line.book, changes } : null;
      })
      .filter(Boolean) as { book: string; changes: Partial<CartItem> }[];

    if (updates.length) dispatch(syncCartItems(updates));
    if (priceChanged && !announcedPriceChange.current) {
      announcedPriceChange.current = true;
      toast.info("কিছু বইয়ের দাম বদলেছে। এখনকার দামটাই দেখাচ্ছি।");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote]);

  const digitalOnly = quote ? !quote.hasPhysical : items.every((i) => i.productType === "Digital");
  const effectiveMethod: Method = digitalOnly ? "bkash" : method;
  const needsTrx = effectiveMethod === "bkash" || (REQUIRE_ADVANCE_DELIVERY_CHARGE && !digitalOnly);
  // Without a district there is no delivery charge to show yet.
  const needsDistrict = !digitalOnly && !district;
  const payNow = quote ? (effectiveMethod === "bkash" ? quote.total : REQUIRE_ADVANCE_DELIVERY_CHARGE ? quote.shipping : 0) : 0;
  const payLater = quote ? quote.total - payNow : 0;
  const parcels = quote?.parcels.length ?? 0;

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (form.recipientName.trim().length < 2) next.recipientName = "যে বই নেবে তার নাম লেখো।";
    if (!PHONE_RE.test(normalisePhone(form.phone))) next.phone = "সঠিক মোবাইল নম্বর দাও, যেমন 01712345678।";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "সঠিক ইমেইল দাও।";
    // Digital books are read online, so there is nothing to deliver.
    if (needsDistrict) next.district = "কোন জেলায় বই যাবে?";
    if (!digitalOnly && form.address.trim().length < 10) next.address = "পুরো ঠিকানা লেখো: বাসা, রোড, এলাকা, থানা।";
    if (needsTrx && !TRX_RE.test(form.trxId.trim().toUpperCase())) {
      next.trxId = "বিকাশের SMS-এ যে ট্রানজেকশন আইডি এসেছে সেটা দাও।";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const placeOrder = async (event: FormEvent) => {
    event.preventDefault();
    setServerError("");
    if (!quote?.canCheckout || totalsPending) return;
    if (!validate()) {
      // Take the buyer to the first box that needs fixing.
      setTimeout(() => document.querySelector<HTMLElement>("#checkout-form [aria-invalid=true]")?.focus(), 0);
      return;
    }

    try {
      const result = await createOrder({
        books: items.map(({ book, quantity }) => ({ book, quantity })),
        recipientName: form.recipientName.trim(),
        phoneNumber: normalisePhone(form.phone),
        email: form.email.trim(),
        ...(digitalOnly ? {} : { deliveryAddress: form.address.trim() }),
        ...(district ? { deliveryDistrict: district } : {}),
        paymentMethod: effectiveMethod,
        ...(needsTrx ? { transactionId: form.trxId.trim().toUpperCase() } : {}),
        ...(form.note.trim() ? { comment: form.note.trim() } : {}),
      }).unwrap();

      try {
        localStorage.setItem(
          DETAILS_KEY,
          JSON.stringify({ recipientName: form.recipientName.trim(), phone: form.phone, address: form.address.trim(), district })
        );
        if (!home && district) setMyArea({ district });
      } catch {
        // Not remembering details is fine.
      }
      dispatch(clearCart());
      navigate("/checkout/success", {
        replace: true,
        state: { orders: result.data, paymentMethod: effectiveMethod, payLater, email: form.email.trim() },
      });
    } catch (err) {
      const message = (err as { data?: { message?: string } })?.data?.message;
      setServerError(message || "অর্ডার করা যায়নি। আবার চেষ্টা করো।");
      refetch();
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-stone-50 px-4 text-center font-sans">
        <ShoppingBag size={40} aria-hidden="true" className="mb-4 text-stone-500" />
        <h1 className="font-display text-3xl font-bold text-stone-900">তোমার ব্যাগ খালি</h1>
        <p className="mt-2 text-stone-600">পছন্দের বই এখানে জমা হবে।</p>
        <Link to="/books" className="mt-6 rounded-xl bg-amber-400 px-6 py-3 text-base font-bold text-stone-950 hover:bg-amber-300">
          বই দেখো
        </Link>
      </div>
    );
  }

  const summary = (
    <div className={`${card} space-y-3`}>
      <h2 className="font-display text-lg font-bold text-stone-900">মোট কত</h2>
      <dl className="space-y-2 text-base">
        <div className="flex justify-between">
          <dt className="text-stone-600">বই</dt>
          <dd className="font-semibold text-stone-900">{quote ? taka(quote.subtotal) : "…"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-stone-600">
            ডেলিভারি
            {parcels > 1 && <span className="block text-base text-stone-500">{bnNumber(parcels)} জন বিক্রেতা আলাদা করে পাঠাবে</span>}
          </dt>
          <dd className="font-semibold text-stone-900">
            {needsDistrict ? "জেলা সিলেক্ট করো" : quote ? (quote.shipping ? taka(quote.shipping) : "ফ্রি") : "…"}
          </dd>
        </div>
        {!needsDistrict && quote && quote.parcels.some((p) => p.shipping > 0) && (
          <div>
            <dt className="sr-only">পার্সেল</dt>
            <dd className="space-y-0.5 text-base text-stone-500">
              {quote.parcels.filter((p) => p.shipping > 0).map((p) => (
                <span key={p.seller} className="flex justify-between gap-3">
                  <span>{p.from ? `${districtBn(p.from)} থেকে ${districtBn(district)}` : `${p.sellerName ?? "বিক্রেতা"} পাঠাবে`}</span>
                  <span>{taka(p.shipping)}</span>
                </span>
              ))}
            </dd>
          </div>
        )}
        <div className="flex justify-between border-t border-stone-200 pt-3 text-base">
          <dt className="font-bold text-stone-900">মোট</dt>
          <dd
            className={`font-display text-2xl font-bold text-stone-900 transition-opacity ${totalsPending ? "opacity-40" : ""}`}
            aria-live="polite"
          >
            {quote ? taka(needsDistrict ? quote.subtotal : quote.total) : "…"}
          </dd>
        </div>
      </dl>

      {user && quote && !needsDistrict && (
        <dl className="space-y-1.5 rounded-xl bg-stone-50 p-3 text-base">
          <div className="flex justify-between">
            <dt className="text-stone-600">এখন বিকাশে দাও</dt>
            <dd className="font-semibold text-stone-900">{taka(payNow)}</dd>
          </div>
          {payLater > 0 && (
            <div className="flex justify-between">
              <dt className="text-stone-600">ডেলিভারির সময় দাও</dt>
              <dd className="font-semibold text-stone-900">{taka(payLater)}</dd>
            </div>
          )}
        </dl>
      )}

      {serverError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-base text-red-700">
          {serverError}
        </p>
      )}

      {user ? (
        <button
          type="submit"
          form="checkout-form"
          disabled={!quote?.canCheckout || totalsPending || isPlacing}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 min-h-12 px-5 py-3 text-base font-bold text-stone-950 transition-colors hover:bg-amber-300 disabled:pointer-events-none disabled:opacity-50"
        >
          <Lock size={16} aria-hidden="true" />
          {isPlacing ? "অর্ডার হচ্ছে…" : totalsPending || !quote ? "হিসাব আপডেট হচ্ছে…" : needsDistrict ? "আগে জেলা সিলেক্ট করো" : `অর্ডার করো, ${taka(quote.total)}`}
        </button>
      ) : (
        <Link
          to="/login"
          state={{ from: "/cart" }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 min-h-12 px-5 py-3 text-base font-bold text-stone-950 hover:bg-amber-300"
        >
          অর্ডার করতে লগইন করো
        </Link>
      )}
      {quote && !quote.canCheckout && (
        <p className="text-center text-base font-medium text-red-600">আগে লাল লেখা বইগুলো ব্যাগ থেকে সরাও।</p>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-stone-50 font-sans">
      <div className="mx-auto max-w-6xl px-4 pb-32 pt-8 sm:px-6 lg:px-8 lg:pb-16 lg:pt-12">
        <h1 className="font-display text-3xl font-bold text-stone-900 sm:text-4xl">তোমার ব্যাগ</h1>
        <p className="mt-1 text-base text-stone-500">
          {bnNumber(items.reduce((s, i) => s + i.quantity, 0))}টা বই
          {isError && (
            <button type="button" onClick={() => refetch()} className="ml-2 font-semibold text-red-600 underline">
              দাম আসেনি। আবার চেষ্টা করো
            </button>
          )}
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="min-w-0 space-y-6">
            {/* Items */}
            <ul className={`${card} divide-y divide-stone-100 !py-2`}>
              {items.map((item) => {
                const line = lineFor(item.book);
                const note = line ? STATUS_NOTE[line.status] : null;
                const blocked = line && ["soldOut", "unavailable", "own"].includes(line.status);
                const max = item.productType === "Digital" ? 1 : item.maxQuantity ?? 100;
                return (
                  <li key={item.book} className="flex gap-4 py-4">
                    <Link to={item.slug ? `/products/${item.slug}` : "#"} className="flex-shrink-0">
                      {item.productImage ? (
                        <img
                          src={item.productImage}
                          alt=""
                          className={`h-24 w-[4.5rem] rounded-lg bg-stone-100 object-contain ${blocked ? "opacity-40 grayscale" : ""}`}
                        />
                      ) : (
                        <span className="flex h-24 w-[4.5rem] items-center justify-center rounded-lg bg-stone-100 text-stone-500">
                          <BookOpen size={24} aria-hidden="true" />
                        </span>
                      )}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={item.slug ? `/products/${item.slug}` : "#"}
                            className="line-clamp-2 min-h-11 text-base font-semibold text-stone-900 hover:underline"
                          >
                            {item.bookTitle}
                          </Link>
                          <p className="mt-0.5 text-base text-stone-500">
                            {item.productType === "Digital" ? "ডিজিটাল কপি" : "বই"}
                            {line?.seller?.name ? `, বিক্রেতা ${line.seller.name}` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => dispatch(removeFromCart(item.book))}
                          aria-label={`${item.bookTitle} সরিয়ে দাও`}
                          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>

                      {note && (
                        <p className={`mt-2 flex items-start gap-1.5 text-base font-medium ${blocked ? "text-red-600" : "text-amber-700"}`}>
                          <AlertTriangle size={14} aria-hidden="true" className="mt-px flex-shrink-0" />
                          {note}
                        </p>
                      )}

                      <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                        {item.productType === "Digital" ? (
                          <span className="text-base text-stone-500">১ কপি</span>
                        ) : (
                          <div className="flex items-center rounded-xl border border-stone-200" role="group" aria-label="সংখ্যা">
                            <button
                              type="button"
                              onClick={() => dispatch(updateQuantity({ productId: item.book, quantity: item.quantity - 1 }))}
                              disabled={item.quantity <= 1 || !!blocked}
                              aria-label="একটা কমাও"
                              className="flex h-11 w-11 items-center justify-center text-stone-600 hover:text-stone-900 disabled:opacity-30"
                            >
                              <Minus size={14} aria-hidden="true" />
                            </button>
                            <span className="w-8 text-center text-base font-semibold text-stone-900" aria-live="polite">
                              {bnNumber(item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => dispatch(updateQuantity({ productId: item.book, quantity: item.quantity + 1 }))}
                              disabled={item.quantity >= max || !!blocked}
                              aria-label="একটা বাড়াও"
                              className="flex h-11 w-11 items-center justify-center text-stone-600 hover:text-stone-900 disabled:opacity-30"
                            >
                              <Plus size={14} aria-hidden="true" />
                            </button>
                          </div>
                        )}
                        <p className="text-right">
                          <span className="block font-display text-base font-bold text-stone-900">
                            {taka(item.price * item.quantity)}
                          </span>
                          {item.quantity > 1 && <span className="text-base text-stone-500">প্রতিটা {taka(item.price)}</span>}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {user ? (
              <form id="checkout-form" onSubmit={placeOrder} noValidate className="space-y-6">
                {/* Delivery */}
                <section className={card} aria-labelledby="delivery-heading">
                  <h2 id="delivery-heading" className="mb-5 flex items-center gap-2 font-display text-lg font-bold text-stone-900">
                    <Truck size={20} aria-hidden="true" className="text-amber-500" /> {digitalOnly ? "তোমার তথ্য" : "বই কোথায় যাবে"}
                  </h2>

                  {digitalOnly && (
                    <p className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-base leading-relaxed text-emerald-800">
                      এটা ডিজিটাল বই, তাই ঠিকানা বা ডেলিভারি চার্জ লাগবে না। বিকাশের টাকা মিলিয়ে দেখলেই "আমার লাইব্রেরি"-তে খুলে যাবে।
                    </p>
                  )}

                  {!digitalOnly && (
                    <div className="mb-5">
                      <label htmlFor="district" className={labelClass}>কোন জেলায় বই যাবে</label>
                      <select
                        id="district"
                        value={district}
                        onChange={(e) => {
                          setDistrict(e.target.value);
                          if (errors.district) setErrors((prev) => ({ ...prev, district: "" }));
                        }}
                        aria-invalid={!!errors.district}
                        className={`${field} cursor-pointer ${errors.district ? "border-red-400" : ""}`}
                      >
                        <option value="">জেলা সিলেক্ট করো</option>
                        {DISTRICT_OPTIONS.map((d) => (
                          <option key={d.name} value={d.name}>{d.bn}</option>
                        ))}
                      </select>
                      {errors.district && <p className="mt-1 text-base text-red-600">{errors.district}</p>}
                      <p className="mt-1.5 text-base text-stone-500">
                        একই জেলার বই হলে {taka(SHIPPING_RATES.inside)}, অন্য জেলার হলে {taka(SHIPPING_RATES.outside)}। প্রতি বিক্রেতার চার্জ আলাদা।
                      </p>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="recipientName" className={labelClass}>কে নেবে</label>
                      <input
                        id="recipientName"
                        value={form.recipientName}
                        onChange={(e) => set("recipientName", e.target.value)}
                        autoComplete="name"
                        maxLength={80}
                        aria-invalid={!!errors.recipientName}
                        className={`${field} ${errors.recipientName ? "border-red-400" : ""}`}
                      />
                      {errors.recipientName && <p className="mt-1 text-base text-red-600">{errors.recipientName}</p>}
                    </div>
                    <div>
                      <label htmlFor="phone" className={labelClass}>মোবাইল নম্বর</label>
                      <input
                        id="phone"
                        type="tel"
                        inputMode="tel"
                        value={form.phone}
                        onChange={(e) => set("phone", e.target.value)}
                        autoComplete="tel-national"
                        placeholder="01712345678"
                        aria-invalid={!!errors.phone}
                        className={`${field} ${errors.phone ? "border-red-400" : ""}`}
                      />
                      {errors.phone && <p className="mt-1 text-base text-red-600">{errors.phone}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="email" className={labelClass}>রসিদের জন্য ইমেইল</label>
                      <input
                        id="email"
                        type="email"
                        value={form.email}
                        onChange={(e) => set("email", e.target.value)}
                        autoComplete="email"
                        aria-invalid={!!errors.email}
                        className={`${field} ${errors.email ? "border-red-400" : ""}`}
                      />
                      {errors.email && <p className="mt-1 text-base text-red-600">{errors.email}</p>}
                    </div>
                    {!digitalOnly && (
                      <div className="sm:col-span-2">
                        <label htmlFor="address" className={labelClass}>
                          পুরো ঠিকানা
                        </label>
                        <textarea
                          id="address"
                          rows={2}
                          value={form.address}
                          onChange={(e) => set("address", e.target.value)}
                          autoComplete="street-address"
                          maxLength={300}
                          placeholder="বাসা, রোড, এলাকা, থানা"
                          aria-invalid={!!errors.address}
                          className={`${field} ${errors.address ? "border-red-400" : ""}`}
                        />
                        {errors.address && <p className="mt-1 text-base text-red-600">{errors.address}</p>}
                      </div>
                    )}
                    <div className="sm:col-span-2">
                      <label htmlFor="note" className={labelClass}>
                        আর কিছু বলবে? <span className="font-normal text-stone-500">(না দিলেও চলবে)</span>
                      </label>
                      <input
                        id="note"
                        value={form.note}
                        onChange={(e) => set("note", e.target.value)}
                        maxLength={500}
                        placeholder="যেমন: ডেলিভারির আগে কল দিও"
                        className={field}
                      />
                    </div>
                  </div>
                </section>

                {/* Payment */}
                <section className={card} aria-labelledby="payment-heading">
                  <h2 id="payment-heading" className="mb-5 flex items-center gap-2 font-display text-lg font-bold text-stone-900">
                    <Wallet size={20} aria-hidden="true" className="text-amber-500" /> টাকা কীভাবে দেবে
                  </h2>

                  <fieldset className="space-y-3">
                    <legend className="sr-only">পেমেন্টের ধরন</legend>
                    {(
                      [
                        {
                          value: "cod",
                          title: "ক্যাশ অন ডেলিভারি",
                          desc: REQUIRE_ADVANCE_DELIVERY_CHARGE
                            ? "এখন শুধু ডেলিভারি চার্জ বিকাশে পাঠাও। বইয়ের দাম বই হাতে পেয়ে দেবে।"
                            : "অর্ডার হাতে পেলে পুরো টাকা দাও।",
                        },
                        { value: "bkash", title: "পুরো টাকা বিকাশে", desc: "বই হাতে পেয়ে আর কিছু দিতে হবে না।" },
                      ] as const
                    ).map((option) => {
                      const disabled = option.value === "cod" && digitalOnly;
                      const active = effectiveMethod === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`flex items-start gap-3 rounded-xl border p-4 transition-colors ${
                            disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                          } ${active ? "border-amber-400 bg-amber-50 ring-1 ring-amber-400" : "border-stone-200 hover:border-stone-300"}`}
                        >
                          <input
                            type="radio"
                            name="payment"
                            value={option.value}
                            checked={active}
                            disabled={disabled}
                            onChange={() => setMethod(option.value)}
                            className="mt-1 h-5 w-5 border-stone-300 text-amber-500 focus:ring-amber-400"
                          />
                          <span>
                            <span className="block text-base font-semibold text-stone-900">{option.title}</span>
                            <span className="block text-base text-stone-500">
                              {disabled ? "ডিজিটাল বইয়ের জন্য এটা চলবে না।" : option.desc}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>

                  {needsTrx && (
                    <div className="mt-5 rounded-xl border border-pink-200 bg-pink-50 p-4">
                      <ol className="list-decimal space-y-1 pl-5 text-base text-stone-700">
                        <li>
                          বিকাশ অ্যাপ খুলে <strong className="whitespace-nowrap">{BKASH_NUMBER}</strong> নম্বরে <strong>সেন্ড মানি</strong> করো।{" "}
                          <button
                            type="button"
                            onClick={() =>
                              navigator.clipboard
                                .writeText(BKASH_NUMBER.replace("-", ""))
                                .then(() => toast.success("নম্বর কপি হয়েছে"))
                                .catch(() => toast.error("কপি হলো না, নম্বরটা লিখে নাও"))
                            }
                            className="min-h-11 font-semibold text-stone-900 underline decoration-2 underline-offset-4"
                          >
                            নম্বর কপি করো
                          </button>
                        </li>
                        <li>
                          ঠিক <strong>{quote ? taka(payNow) : "…"}</strong> পাঠাও
                          {effectiveMethod === "cod" ? " (ডেলিভারি চার্জ)।" : " (অর্ডারের মোট টাকা)।"}
                        </li>
                        <li>বিকাশের SMS থেকে ট্রানজেকশন আইডিটা নিচে লেখো।</li>
                      </ol>
                      <label htmlFor="trxId" className={`${labelClass} mt-4`}>বিকাশ ট্রানজেকশন আইডি</label>
                      <input
                        id="trxId"
                        value={form.trxId}
                        onChange={(e) => set("trxId", e.target.value.toUpperCase().replace(/\s/g, ""))}
                        placeholder="যেমন: 8N7X654WQA"
                        maxLength={12}
                        autoComplete="off"
                        aria-invalid={!!errors.trxId}
                        className={`${field} font-mono uppercase ${errors.trxId ? "border-red-400" : ""}`}
                      />
                      {errors.trxId && <p className="mt-1 text-base text-red-600">{errors.trxId}</p>}
                      <p className="mt-2 text-base text-stone-500">
                        টাকা মিলিয়ে দেখে আমরা অর্ডার কনফার্ম করি।
                      </p>
                    </div>
                  )}
                </section>
              </form>
            ) : (
              <div className={`${card} text-center`}>
                <p className="font-semibold text-stone-900">অর্ডার করতে লগইন করো</p>
                <p className="mt-1 text-base text-stone-600">লগইন করলেও ব্যাগের বইগুলো থেকে যাবে।</p>
              </div>
            )}
          </div>

          <aside className="hidden lg:sticky lg:top-24 lg:block">{summary}</aside>
          <div className="lg:hidden">{summary}</div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
