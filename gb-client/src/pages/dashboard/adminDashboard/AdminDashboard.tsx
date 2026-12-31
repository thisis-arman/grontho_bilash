import { useMemo } from "react";
import { Link } from "react-router-dom";
import { BellRing, BookPlus, LibraryBig, ChevronRight, Flag, Presentation, ShoppingBag, UserCheck } from "lucide-react";
import { useGetAdminShelfBooksQuery } from "../../../redux/features/shelfBook/shelfBookApi";
import { useGetAdminBookRequestsQuery } from "../../../redux/features/bookRequest/bookRequestApi";
import { useGetAdminProductsQuery } from "../../../redux/features/book/bookApi";
import { useGetAdminNoticesQuery } from "../../../redux/features/notice/noticeApi";
import { useGetOrdersQuery } from "../../../redux/features/order/orderApi";
import { useGetAdminTuitionsQuery } from "../../../redux/features/tuition/tuitionApi";
import { useGetUsersQuery } from "../../../redux/features/user/userApi";
import { EmptyState, ErrorState, formatDate, LoadingRows, money, OrderStatusBadge, PageHeader, Panel, plainStatus } from "../../../components/dashboard/ui";
import { Stacked } from "../../../components/dashboard/table";
import OrdersChart from "./OrdersChart";

interface OrderSummary {
  _id: string;
  orderId: string;
  createdAt: string;
  orderStatus: string;
  totalAmount: number;
  email: string;
  books: unknown[];
  bought_by?: { name?: string }[];
}

const STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];
const link = "inline-flex min-h-11 items-center whitespace-nowrap text-base font-semibold text-stone-900 underline underline-offset-4";

const AdminDashboard = () => {
  const users = useGetUsersQuery(undefined);
  const orderList = useGetOrdersQuery(undefined);
  // Only the counts are needed from these, so ask for a single row.
  const products = useGetAdminProductsQuery({ limit: 1 });
  const notices = useGetAdminNoticesQuery({ status: "pending", limit: 1 });
  const tuitions = useGetAdminTuitionsQuery({ status: "pending", limit: 1 });

  const shelfBooks = useGetAdminShelfBooksQuery({ status: "pending", limit: 1 });
  const wanted = useGetAdminBookRequestsQuery({ status: "pending", limit: 1 });

  const orders: OrderSummary[] = useMemo(() => orderList.data?.data ?? [], [orderList.data]);
  const members: { status: string }[] = users.data?.data ?? [];
  const catalogue = products.data?.data?.summary;
  const count = (status: string) => orders.filter((o) => o.orderStatus === status).length;
  const orderValue = orders.reduce((sum, o) => sum + (o.orderStatus === "cancelled" ? 0 : o.totalAmount ?? 0), 0);
  const waiting = tuitions.data?.data.counts;

  // undefined: still loading. null: could not be read.
  const tell = (query: { isError: boolean; isLoading: boolean }, n: number | undefined) => (query.isError ? null : query.isLoading ? undefined : n ?? 0);
  const todo = [
    { icon: ShoppingBag, label: "Orders to confirm", n: tell(orderList, count("pending")), to: "/admin/order-management?status=pending" },
    { icon: BellRing, label: "Notices to check", n: tell(notices, notices.data?.data.counts.pending), to: "/admin/notices" },
    { icon: BookPlus, label: "Book requests to approve", n: tell(wanted, wanted.data?.data.counts.pending), to: "/admin/book-requests" },
    { icon: LibraryBig, label: "Bookshelf books to check", n: tell(shelfBooks, shelfBooks.data?.data.counts.pending), to: "/admin/shelf-books" },
    { icon: Presentation, label: "Tuition posts to approve", n: tell(tuitions, waiting?.pending), to: "/admin/tuitions" },
    { icon: UserCheck, label: "Tutors to approve", n: tell(tuitions, waiting?.tutors), to: "/admin/tuitions?status=tutors&sort=updatedAt" },
    { icon: Flag, label: "Reported posts", n: tell(tuitions, waiting?.reported), to: "/admin/tuitions?status=reported&dir=desc" },
  ];

  const figures = [
    { label: "Order value", value: tell(orderList, 1) && money(orderValue), hint: "Without cancelled orders" },
    { label: "Orders", value: tell(orderList, orders.length), hint: `${count("delivered")} delivered` },
    { label: "Listings", value: tell(products, catalogue?.all), hint: `${catalogue?.published ?? 0} published` },
    { label: "Users", value: tell(users, members.length), hint: `${members.filter((m) => m.status === "blocked").length} blocked` },
  ];
  const show = (value: string | number | null | undefined) => (value === null ? "—" : value ?? "…");

  return (
    <>
      <PageHeader title="Overview" />

      <div className="grid gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel title="Waiting for you" flush>
          <ul className="divide-y divide-stone-200">
            {todo.map(({ icon: Icon, label, n, to }) => (
              <li key={label}>
                <Link to={to} className="flex min-h-14 items-center gap-3 px-4 transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 sm:px-5">
                  <Icon size={18} aria-hidden="true" className="flex-shrink-0 text-stone-600" />
                  <span className={`flex-1 text-base ${n ? "font-semibold text-stone-900" : "text-stone-600"}`}>{label}</span>
                  <span className={`tabular-nums ${n ? "rounded-full bg-amber-400 px-2.5 py-0.5 font-semibold text-stone-950" : "text-stone-600"}`}>{show(n)}</span>
                  <ChevronRight size={16} aria-hidden="true" className="flex-shrink-0 text-stone-500" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        {orderList.isError ? (
          <Panel title="Orders over time" flush>
            <ErrorState onRetry={orderList.refetch} />
          </Panel>
        ) : (
          <OrdersChart orders={orders} />
        )}
      </div>

      <dl className="my-6 grid grid-cols-2 rounded-2xl border border-stone-200 bg-white lg:grid-cols-4">
        {figures.map((f, i) => (
          <div key={f.label} className={`min-w-0 border-stone-200 p-4 sm:p-5 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${i ? "lg:border-l" : ""}`}>
            <dt className="text-base text-stone-600">{f.label}</dt>
            <dd className="mt-1 truncate font-display text-2xl font-bold tabular-nums text-stone-900">{show(f.value)}</dd>
            <dd className="text-sm text-stone-600">{f.hint}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <Panel title="Latest orders" flush action={<Link to="/admin/order-management" className={link}>All orders</Link>}>
          {orderList.isLoading ? (
            <LoadingRows />
          ) : orderList.isError ? (
            <ErrorState onRetry={orderList.refetch} />
          ) : orders.length === 0 ? (
            <EmptyState icon={ShoppingBag} title="No orders yet" desc="New orders will appear here as customers place them." />
          ) : (
            <ul className="divide-y divide-stone-200">
              {orders.slice(0, 6).map((o) => (
                <li key={o._id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <Stacked title={o.bought_by?.[0]?.name || o.email} sub={`${o.orderId}, ${formatDate(o.createdAt)}, ${o.books?.length ?? 0} item${o.books?.length === 1 ? "" : "s"}`} />
                  <div className="flex flex-shrink-0 flex-col items-end gap-1 sm:flex-row-reverse sm:items-center sm:gap-4">
                    <span className="w-20 text-right font-semibold tabular-nums text-stone-900">{money(o.totalAmount)}</span>
                    <OrderStatusBadge status={o.orderStatus} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Orders by status" flush>
          <ul className="divide-y divide-stone-200">
            {STATUSES.map((s) => (
              <li key={s}>
                <Link to={`/admin/order-management?status=${s}`} className="grid min-h-14 grid-cols-[6rem_minmax(0,1fr)_2.5rem] items-center gap-3 px-4 transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 sm:px-5">
                  <span className="text-base text-stone-700">{plainStatus(s)}</span>
                  <span aria-hidden="true" className="h-2 rounded-full bg-stone-100">
                    <span className="block h-2 rounded-full bg-amber-600" style={{ width: `${orders.length ? (count(s) / orders.length) * 100 : 0}%` }} />
                  </span>
                  <span className="text-right font-semibold tabular-nums text-stone-900">{orderList.isLoading ? "…" : count(s)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
};

export default AdminDashboard;
