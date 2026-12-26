import { Link, Navigate, useLocation } from "react-router-dom";
import { CheckCircle2, Library, Mail, PackageCheck, ShieldCheck } from "lucide-react";
import { usePageMeta } from "../../utils/usePageMeta";
import { bnNumber, taka } from "../../i18n/labels";
import WhatsAppButton from "../../components/WhatsAppButton";

interface PlacedOrder {
  _id: string;
  orderId: string;
  totalAmount: number;
  shippingCost: number;
  books: { bookTitle: string; quantity: number }[];
}

interface SuccessState {
  orders: PlacedOrder[];
  paymentMethod: "cod" | "bkash";
  payLater: number;
  email: string;
}


// Shown right after checkout. Reached only from the bag (the order details
// come in the navigation state); anyone landing here directly is sent to
// their orders.
const OrderSuccess = () => {
  usePageMeta("অর্ডার হয়েছে", undefined, undefined, { noindex: true });
  const state = useLocation().state as SuccessState | null;
  if (!state?.orders?.length) return <Navigate to="/user/my-orders" replace />;

  const { orders, paymentMethod, payLater, email } = state;
  const total = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const itemCount = orders.reduce((sum, o) => sum + o.books.reduce((s, b) => s + b.quantity, 0), 0);

  // Orders with nothing to ship (delivery 0) hold only digital books.
  const digitalOnly = orders.every((o) => o.shippingCost === 0);
  const hasDigital = orders.some((o) => o.shippingCost === 0);

  const steps = digitalOnly ? [
    { icon: ShieldCheck, text: "বিকাশের টাকা আমরা মিলিয়ে দেখব, সাধারণত কয়েক ঘণ্টা লাগে।" },
    { icon: Library, text: "তারপর বইটা “আমার লাইব্রেরি”-তে খুলে যাবে।" },
    { icon: Mail, text: "খুলে গেলে ইমেইলে জানাব।" },
  ] : [
    { icon: ShieldCheck, text: "বিকাশের টাকা মিলিয়ে দেখে অর্ডার কনফার্ম করব, সাধারণত কয়েক ঘণ্টা লাগে।" },
    { icon: PackageCheck, text: orders.length > 1 ? "প্রত্যেক বিক্রেতার বই আলাদা পার্সেলে আসবে।" : "তারপর বই তোমার ঠিকানায় পাঠানো হবে।" },
    {
      icon: Mail,
      text: payLater > 0 ? `বই হাতে পেয়ে ${taka(payLater)} দেবে।` : "বই হাতে পেয়ে আর কিছু দিতে হবে না।",
    },
  ];

  return (
    <div className="min-h-screen bg-stone-50 px-4 py-14 font-sans sm:py-20">
      <div className="mx-auto max-w-xl text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 size={34} aria-hidden="true" />
        </span>
        <h1 className="mt-6 font-display text-3xl font-bold text-stone-900 sm:text-4xl">অর্ডার হয়ে গেছে</h1>
        <p className="mt-2 text-stone-600">
          রসিদ যাবে <strong className="break-all text-stone-900">{email}</strong> ঠিকানায়।
        </p>
      </div>

      <div className="mx-auto mt-10 max-w-xl space-y-5">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold text-stone-900">
              {orders.length > 1 ? `${bnNumber(orders.length)}টা অর্ডার` : "তোমার অর্ডার"}, {bnNumber(itemCount)}টা বই
            </h2>
            <p className="font-display text-2xl font-bold text-stone-900">{taka(total)}</p>
          </div>
          <ul className="mt-4 divide-y divide-stone-100 text-base">
            {orders.map((order) => (
              <li key={order._id} className="py-3">
                <p className="font-mono text-base font-semibold text-stone-500">{order.orderId}</p>
                <p className="mt-1 text-stone-800">
                  {order.books.map((b) => `${b.bookTitle}${b.quantity > 1 ? ` × ${b.quantity}` : ""}`).join(", ")}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-base text-stone-500">
            {paymentMethod === "bkash" ? "পুরো টাকা বিকাশে।" : "ডেলিভারি চার্জ বিকাশে, বাকিটা বই হাতে পেয়ে।"}
          </p>
          {hasDigital && !digitalOnly && (
            <p className="mt-2 text-base text-emerald-700">ডিজিটাল বইগুলো "আমার লাইব্রেরি"-তে পাবে।</p>
          )}
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
          <h2 className="mb-4 font-semibold text-stone-900">এরপর কী হবে</h2>
          <ol className="space-y-4">
            {steps.map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3 text-base text-stone-700">
                <Icon size={20} aria-hidden="true" className="mt-0.5 flex-shrink-0 text-stone-500" />
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            to={hasDigital ? "/user/library" : "/user/my-orders"}
            className="flex-1 rounded-xl bg-amber-400 px-5 py-3 text-center text-base font-bold text-stone-950 hover:bg-amber-300"
          >
            {hasDigital ? "আমার লাইব্রেরি" : "আমার অর্ডার দেখো"}
          </Link>
          <Link
            to="/books"
            className="flex-1 rounded-xl border border-stone-200 bg-white px-5 py-3 text-center text-base font-semibold text-stone-700 hover:border-stone-400"
          >
            আরও বই দেখো
          </Link>
        </div>
        <WhatsAppButton
          message={`আসসালামু আলাইকুম, আমি একটা অর্ডার করেছি। অর্ডার আইডি: ${orders.map((o) => o.orderId).join(", ")}। অর্ডারের আপডেট WhatsApp-এ জানাবেন।`}
          className="w-full"
        >
          WhatsApp-এ খবর নাও
        </WhatsAppButton>
      </div>
    </div>
  );
};

export default OrderSuccess;
