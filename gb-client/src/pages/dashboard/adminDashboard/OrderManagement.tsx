import { FormEvent, useMemo, useState } from "react";
import { Eye, MessageCircle, ShoppingBag, Trash2 } from "lucide-react";
import { whatsappLinkTo } from "../../../components/WhatsAppButton";
import { orderStatusLabel } from "../../../i18n/labels";
import { toast } from "sonner";
import {
    useDeleteOrderMutation,
    useGetOrdersQuery,
    useUpdateOrderMutation,
} from "../../../redux/features/order/orderApi";
import { btn, ConfirmDialog, EmptyState, errorMessage, Field, formatDate, inputClass, Modal, money, OrderStatusBadge, PageHeader, Panel, PaymentStatusBadge, plainStatus } from "../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../components/dashboard/table";
import { SortValue, timeOf, useSortedPage, useTableState, withinDays } from "../../../components/dashboard/useTableState";

interface Order {
    _id: string;
    orderId: string;
    books: { book: string; bookTitle: string; productImage: string; price: number; quantity: number }[];
    bought_by?: { name?: string; email?: string; contactNo?: string }[];
    recipientName?: string;
    phoneNumber: string;
    email: string;
    deliveryAddress: string;
    shippingArea: "inside" | "outside";
    deliveryDistrict?: string;
    shippingCost: number;
    totalAmount: number;
    paymentMethod: "cod" | "bkash";
    transactionId?: string;
    paymentStatus: string;
    orderStatus: string;
    comment?: string;
    createdAt?: string;
}

const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];
const PAYMENT_STATUSES = ["pending", "partially-paid", "paid", "failed"];

const FILTERS = [
    {
        key: "payment",
        label: "Payment status",
        options: [{ value: "", label: "Any payment" }, { value: "pending", label: "Not paid yet" }, ...PAYMENT_STATUSES.slice(1).map((value) => ({ value, label: plainStatus(value) }))],
    },
    {
        key: "method",
        label: "Payment method",
        options: [{ value: "", label: "Any method" }, { value: "cod", label: "Cash on delivery" }, { value: "bkash", label: "bKash" }],
    },
    {
        key: "days",
        label: "Order date",
        options: [{ value: "", label: "Any date" }, { value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }, { value: "90", label: "Last 90 days" }],
    },
];

const buyerName = (order: Order) => order.bought_by?.[0]?.name || order.email;

const itemsText = (order: Order) => `${order.books?.[0]?.bookTitle ?? ""}${order.books?.length > 1 ? ` and ${order.books.length - 1} more` : ""}`;

const SORT: Record<string, (order: Order) => SortValue> = {
    createdAt: (o) => timeOf(o.createdAt),
    buyer: buyerName,
    items: itemsText,
    total: (o) => o.totalAmount,
    payment: (o) => PAYMENT_STATUSES.indexOf(o.paymentStatus),
    status: (o) => ORDER_STATUSES.indexOf(o.orderStatus),
};

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex justify-between gap-4 py-1.5 text-base">
        <dt className="flex-shrink-0 text-stone-500">{label}</dt>
        <dd className="min-w-0 break-words text-right font-medium text-stone-900">{children}</dd>
    </div>
);

const OrderManagement = () => {
    const { data, isLoading, isError, refetch } = useGetOrdersQuery(undefined);
    const [updateOrder, { isLoading: isUpdating }] = useUpdateOrderMutation();
    const [deleteOrder, { isLoading: isDeleting }] = useDeleteOrderMutation();

    const table = useTableState({ sort: "createdAt", filters: { status: "all", payment: "", method: "", days: "" } });
    const { q, filters } = table;
    const [viewingId, setViewingId] = useState<string | null>(null);
    const [deleting, setDeleting] = useState<Order | null>(null);

    const orders: Order[] = useMemo(() => data?.data ?? [], [data]);
    // Looked up from the live list so the dialog reflects a saved change.
    const viewing = orders.find((order) => order._id === viewingId) ?? null;

    // Everything except the status tab, so each tab can show its count.
    const matching = useMemo(() => {
        const term = q.toLowerCase();
        return orders.filter(
            (order) =>
                (!filters.payment || order.paymentStatus === filters.payment) &&
                (!filters.method || order.paymentMethod === filters.method) &&
                withinDays(order.createdAt, filters.days) &&
                (!term ||
                    [order.orderId, buyerName(order), order.recipientName, order.email, order.phoneNumber, ...(order.books ?? []).map((b) => b.bookTitle)].some((text) =>
                        text?.toLowerCase().includes(term)
                    ))
        );
    }, [orders, q, filters.payment, filters.method, filters.days]);
    const filtered = useMemo(() => (filters.status === "all" ? matching : matching.filter((o) => o.orderStatus === filters.status)), [matching, filters.status]);
    const { page, pageRows } = useSortedPage(filtered, table, SORT);
    const value = filtered.reduce((sum, order) => sum + (order.orderStatus === "cancelled" ? 0 : order.totalAmount ?? 0), 0);

    const handleUpdate = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!viewing) return;
        const form = new FormData(event.currentTarget);
        try {
            await updateOrder({
                id: viewing._id,
                data: {
                    orderStatus: String(form.get("orderStatus")),
                    paymentStatus: String(form.get("paymentStatus")),
                },
            }).unwrap();
            toast.success("Order updated");
        } catch (error) {
            toast.error(errorMessage(error, "Could not update the order"));
        }
    };

    const handleDelete = async () => {
        if (!deleting) return;
        try {
            await deleteOrder(deleting._id).unwrap();
            toast.success("Order removed");
            setDeleting(null);
        } catch (error) {
            toast.error(errorMessage(error, "Could not remove the order"));
        }
    };

    const actions = (order: Order) => (
        <div className="flex justify-end gap-1">
            <button type="button" onClick={() => setViewingId(order._id)} aria-label={`Open order ${order.orderId}`} className={btn.icon}>
                <Eye size={16} aria-hidden="true" />
            </button>
            <button
                type="button"
                onClick={() => setDeleting(order)}
                aria-label={`Remove order ${order.orderId}`}
                className={`${btn.icon} hover:!bg-red-50 hover:!text-red-600`}
            >
                <Trash2 size={16} aria-hidden="true" />
            </button>
        </div>
    );

    const columns: TableColumn<Order>[] = [
        {
            header: "Order",
            sort: "createdAt",
            kind: "date",
            cell: (o) => (
                <button type="button" onClick={() => setViewingId(o._id)} className="rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
                    <span className="block whitespace-nowrap text-base font-semibold text-stone-900 hover:underline">{o.orderId}</span>
                    <span className="block whitespace-nowrap text-sm text-stone-600">{formatDate(o.createdAt)}</span>
                </button>
            ),
        },
        { header: "Buyer", sort: "buyer", cell: (o) => <Stacked title={buyerName(o)} sub={o.phoneNumber} className="max-w-[13rem]" /> },
        { header: "Books", sort: "items", from: "2xl", cell: (o) => <p className="line-clamp-2 max-w-[18rem] break-words">{itemsText(o)}</p> },
        { header: "Total", sort: "total", kind: "number", align: "right", cell: (o) => <span className="font-semibold tabular-nums text-stone-900">{money(o.totalAmount)}</span> },
        { header: "Payment", sort: "payment", from: "xl", cell: (o) => <PaymentStatusBadge status={o.paymentStatus} /> },
        { header: "Status", sort: "status", cell: (o) => <OrderStatusBadge status={o.orderStatus} /> },
        { header: "Actions", align: "right", cell: actions },
    ];

    return (
        <>
            <PageHeader title="Orders" desc="Confirm, ship and track every order." />

            <Panel flush>
                <StatusTabs
                    label="Order status"
                    value={filters.status}
                    onChange={(status) => table.set({ status })}
                    tabs={[
                        { value: "all", label: "All", count: matching.length },
                        ...ORDER_STATUSES.map((s) => ({ value: s, label: plainStatus(s), count: matching.filter((o) => o.orderStatus === s).length })),
                    ]}
                />
                <TableFilters state={table} search="Order ID, buyer, phone or book" filters={FILTERS} />
                {filtered.length > 0 && (
                    <p className="border-b border-stone-200 px-4 py-2.5 text-base text-stone-600 sm:px-5">
                        Worth <span className="font-semibold tabular-nums text-stone-900">{money(value)}</span>, cancelled orders left out
                    </p>
                )}
                <DataTable
                    label="Orders"
                    state={table}
                    rows={pageRows}
                    total={filtered.length}
                    page={page}
                    columns={columns}
                    rowKey={(o) => o._id}
                    loading={isLoading}
                    error={isError}
                    onRetry={refetch}
                    empty={
                        orders.length ? (
                            <EmptyState icon={ShoppingBag} title="No matching orders" desc="Try another status, search or filter." />
                        ) : (
                            <EmptyState icon={ShoppingBag} title="No orders yet" desc="New orders will appear here as customers place them." />
                        )
                    }
                    card={(o) => (
                        <div className="space-y-2">
                            <div className="flex items-start justify-between gap-3">
                                <Stacked title={buyerName(o)} sub={o.phoneNumber} />
                                <span className="flex-shrink-0 font-semibold tabular-nums text-stone-900">{money(o.totalAmount)}</span>
                            </div>
                            <p className="line-clamp-2 break-words text-base text-stone-700">{itemsText(o)}</p>
                            <p className="text-sm text-stone-600">{o.orderId}, {formatDate(o.createdAt)}</p>
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-1.5">
                                    <OrderStatusBadge status={o.orderStatus} />
                                    <PaymentStatusBadge status={o.paymentStatus} />
                                </div>
                                {actions(o)}
                            </div>
                        </div>
                    )}
                />
            </Panel>

            <Modal open={!!viewing} onClose={() => setViewingId(null)} title={viewing ? `Order ${viewing.orderId}` : "Order"} wide>
                {viewing && (
                    <div className="space-y-6">
                        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
                            {viewing.books.map((item, i) => (
                                <li key={i} className="flex items-center gap-3 p-3">
                                    <img src={item.productImage} alt="" loading="lazy" className="h-14 w-10 flex-shrink-0 rounded-md bg-stone-100 object-cover" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-semibold text-stone-900">{item.bookTitle}</p>
                                        <p className="text-xs text-stone-500">{money(item.price)} × {item.quantity}</p>
                                    </div>
                                    <span className="text-sm font-semibold text-stone-900">{money(item.price * item.quantity)}</span>
                                </li>
                            ))}
                        </ul>

                        <div className="grid gap-6 sm:grid-cols-2">
                            <dl>
                                <p className="mb-1 font-semibold text-stone-900">Delivery</p>
                                <Row label="Buyer">{buyerName(viewing)}</Row>
                                {viewing.recipientName && <Row label="Deliver to">{viewing.recipientName}</Row>}
                                <Row label="Phone">
                                    <a href={`tel:${viewing.phoneNumber}`} className="text-amber-700 hover:underline">{viewing.phoneNumber}</a>
                                </Row>
                                {(() => {
                                    // One-click status update to the buyer on WhatsApp, in Bangla.
                                    const link = whatsappLinkTo(
                                        viewing.phoneNumber,
                                        `প্রিয় ${viewing.recipientName || "গ্রাহক"}, গ্রন্থবিলাসে আপনার অর্ডার ${viewing.orderId} এর বর্তমান অবস্থা: ${orderStatusLabel(viewing.orderStatus)}। বিস্তারিত দেখুন: https://www.gronthobilash.com/user/my-orders`
                                    );
                                    return link ? (
                                        <a
                                            href={link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="my-1.5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-4 text-base font-semibold text-[#073b1c] hover:bg-[#1ebe5a]"
                                        >
                                            <MessageCircle size={14} aria-hidden="true" /> Message buyer on WhatsApp
                                        </a>
                                    ) : null;
                                })()}
                                <Row label="Email">{viewing.email}</Row>
                                <Row label="Area">
                                    {viewing.deliveryDistrict
                                        ? `${viewing.deliveryDistrict} (${viewing.shippingArea === "inside" ? "same district as seller" : "another district"})`
                                        : viewing.shippingArea === "inside" ? "Inside Chattogram" : "Outside Chattogram"}
                                </Row>
                                <Row label="Address">{viewing.deliveryAddress}</Row>
                                {viewing.comment && <Row label="Note">{viewing.comment}</Row>}
                            </dl>
                            <dl>
                                <p className="mb-1 font-semibold text-stone-900">Payment</p>
                                <Row label="Method">{viewing.paymentMethod === "bkash" ? "bKash" : "Cash on delivery"}</Row>
                                {viewing.transactionId && viewing.transactionId !== "N/A" && (
                                    <Row label="Transaction ID"><span className="font-mono">{viewing.transactionId}</span></Row>
                                )}
                                <Row label="Delivery charge">{money(viewing.shippingCost)}</Row>
                                <Row label="Total"><span className="text-base font-bold">{money(viewing.totalAmount)}</span></Row>
                                <Row label="Placed">{formatDate(viewing.createdAt)}</Row>
                            </dl>
                        </div>

                        {viewing.orderStatus === "cancelled" ? (
                            <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                                This order was cancelled and its stock returned. A cancelled order cannot be reopened.
                            </p>
                        ) : (
                            // Keyed so the selects reset to the saved values after an update.
                            <form
                                key={`${viewing.orderStatus}-${viewing.paymentStatus}`}
                                onSubmit={handleUpdate}
                                className="rounded-xl bg-stone-50 p-4"
                            >
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field label="Order status">
                                        <select name="orderStatus" defaultValue={viewing.orderStatus} className={`${inputClass} cursor-pointer`}>
                                            {ORDER_STATUSES.map((value) => (
                                                <option key={value} value={value}>{plainStatus(value)}</option>
                                            ))}
                                        </select>
                                    </Field>
                                    <Field label="Payment status">
                                        <select name="paymentStatus" defaultValue={viewing.paymentStatus} className={`${inputClass} cursor-pointer`}>
                                            {PAYMENT_STATUSES.map((value) => (
                                                <option key={value} value={value}>{value === "pending" ? "Not paid yet" : plainStatus(value)}</option>
                                            ))}
                                        </select>
                                    </Field>
                                </div>
                                <p className="mt-3 text-xs text-stone-500">
                                    Setting the order to confirmed emails the seller and shows them the buyer&apos;s name,
                                    phone and address, so check the payment first. Setting it to cancelled returns its books to stock. Marking the payment
                                    as paid (after checking the bKash transaction ID) unlocks any digital books in
                                    the buyer&apos;s library and emails them; a digital-only order is then marked delivered.
                                </p>
                                <div className="mt-4 flex justify-end">
                                    <button type="submit" disabled={isUpdating} className={`${btn.primary} w-full sm:w-auto`}>
                                        {isUpdating ? "Saving..." : "Save status"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                )}
            </Modal>

            <ConfirmDialog
                open={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
                loading={isDeleting}
                title="Remove this order?"
                desc={`Order ${deleting?.orderId ?? ""} will be removed from this list. If it is still pending or confirmed it is cancelled first and its books are returned to stock.`}
                confirmLabel="Remove order"
            />
        </>
    );
};

export default OrderManagement;
