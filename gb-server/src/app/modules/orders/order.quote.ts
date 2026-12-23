import { Types } from "mongoose";
import { ProductModel } from "../book/product.model";
import { ShippingArea } from "./order.interface";
import { areaOf, IArea } from "../../utils/area";

// Delivery charge per parcel. Each seller ships their own parcel, so a cart
// with books from two sellers pays it twice. Parcels with only digital items
// are free. "inside" is a parcel that stays in one district.
export const SHIPPING_RATES: Record<ShippingArea, number> = {
  inside: 70,
  outside: 130,
};

// Business rule shown at checkout: the delivery charge is paid up front by
// bKash even for cash-on-delivery orders, so the order carries a bKash
// transaction ID either way. Set to false to allow pure cash on delivery.
export const REQUIRE_ADVANCE_DELIVERY_CHARGE = true;

// Where the order goes. The buyer's district is compared with each seller's;
// shippingArea is what older copies of the site still send instead.
export interface Destination {
  deliveryDistrict?: string;
  shippingArea?: ShippingArea;
}

// The delivery charge of one seller's parcel. Every printed book in it has
// to come from the buyer's own district for the lower rate.
export const parcelShipping = (
  books: { productType?: string; area?: IArea | null; location?: string }[],
  to: Destination
): { shippingArea: ShippingArea; shipping: number; from?: string } => {
  const printed = books.filter((book) => book.productType !== "Digital");
  const districts = [...new Set(printed.map((book) => areaOf(book)?.district))];
  const shippingArea: ShippingArea = to.deliveryDistrict
    ? districts.every((district) => district === to.deliveryDistrict)
      ? "inside"
      : "outside"
    : to.shippingArea ?? "outside";
  return {
    shippingArea,
    shipping: printed.length ? SHIPPING_RATES[shippingArea] : 0,
    ...(districts.length === 1 && districts[0] ? { from: districts[0] } : {}),
  };
};

export type QuoteLineStatus = "ok" | "limited" | "soldOut" | "unavailable" | "own";

export interface QuoteLine {
  book: string;
  quantity: number;
  status: QuoteLineStatus;
  // Present when the product still exists.
  title?: string;
  slug?: string;
  image?: string;
  unitPrice?: number;
  productType?: "Physical" | "Digital";
  maxQuantity?: number;
  seller?: { _id: string; name?: string };
}

export interface CartQuote {
  lines: QuoteLine[];
  parcels: { seller: string; sellerName?: string; itemsTotal: number; shipping: number; from?: string }[];
  subtotal: number;
  shipping: number;
  total: number;
  hasPhysical: boolean;
  // False while any line needs the buyer's attention.
  canCheckout: boolean;
}

// Prices a cart from the database, exactly the way an order would be
// charged. The bag page uses it to show real totals and flag problems
// before the buyer submits; createOrder applies the same rules.
export const quoteCart = async (
  items: { book: string; quantity: number }[],
  to: Destination,
  buyerId?: string
): Promise<CartQuote> => {
  const merged = new Map<string, number>();
  for (const item of items) {
    merged.set(item.book, (merged.get(item.book) ?? 0) + item.quantity);
  }

  const ids = [...merged.keys()].filter((id) => Types.ObjectId.isValid(id));
  const products = await ProductModel.find({ _id: { $in: ids } }).populate<{
    seller: { _id: Types.ObjectId; name?: string };
  }>("seller", "name");
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines: QuoteLine[] = [...merged.entries()].map(([book, quantity]) => {
    const product = byId.get(book);
    if (!product || product.isDeleted || !product.isPublished) {
      return { book, quantity, status: "unavailable" };
    }

    const isDigital = product.productType === "Digital";
    const stock = isDigital ? Infinity : product.inventory?.quantity ?? 0;
    const sellerId = String(product.seller?._id ?? product.seller);

    const base: QuoteLine = {
      book,
      quantity,
      status: "ok",
      title: product.title,
      slug: product.slug,
      image: product.images?.[0],
      unitPrice: product.price.basePrice,
      productType: product.productType,
      seller: { _id: sellerId, name: product.seller?.name },
      ...(isDigital ? {} : { maxQuantity: stock }),
    };

    if (buyerId && sellerId === String(buyerId)) return { ...base, status: "own" };
    if (!isDigital && (product.stockStatus === "Out of Stock" || stock <= 0)) {
      return { ...base, status: "soldOut" };
    }
    // A digital copy is one per buyer.
    if (isDigital && quantity > 1) return { ...base, quantity: 1, status: "limited", maxQuantity: 1 };
    if (quantity > stock) return { ...base, quantity: stock, status: "limited" };
    return base;
  });

  const priced = lines.filter((l) => l.status === "ok" || l.status === "limited");
  const groups = new Map<string, QuoteLine[]>();
  for (const line of priced) {
    const key = line.seller!._id;
    groups.set(key, [...(groups.get(key) ?? []), line]);
  }

  const parcels = [...groups.entries()].map(([seller, group]) => {
    const { shipping, from } = parcelShipping(group.map((l) => byId.get(l.book)!), to);
    return {
      seller,
      sellerName: group[0].seller?.name,
      itemsTotal: group.reduce((sum, l) => sum + l.unitPrice! * l.quantity, 0),
      shipping,
      ...(from ? { from } : {}),
    };
  });

  const subtotal = parcels.reduce((sum, p) => sum + p.itemsTotal, 0);
  const shipping = parcels.reduce((sum, p) => sum + p.shipping, 0);

  return {
    lines,
    parcels,
    subtotal,
    shipping,
    total: subtotal + shipping,
    hasPhysical: priced.some((l) => l.productType === "Physical"),
    canCheckout: lines.length > 0 && lines.every((l) => l.status === "ok"),
  };
};
