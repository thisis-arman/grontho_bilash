import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { HandCoins } from "lucide-react";
import { useGetMySalesQuery, useMarkSentMutation } from "../../../redux/features/order/orderApi";
import { btn, ConfirmDialog, EmptyState, formatDateBn, OrderStatusBadge, PageHeader, Panel, PaymentStatusBadge } from "../../../components/dashboard/ui";
import { DataTable, StatusTabs, TableColumn, TableFilters } from "../../../components/dashboard/table";
import { SortValue, timeOf, useSortedPage, useTableState } from "../../../components/dashboard/useTableState";
import { bnNumber, orderStatusLabel, taka } from "../../../i18n/labels";

interface Sale {
    _id: string;
    orderId: string;
    createdAt: string;
    orderStatus: string;
    paymentStatus: string;
    items: { book: string; bookTitle: string; productImage: string; price: number; quantity: number }[];
    itemsTotal: number;
    toSend: boolean;
    // Only while the order is confirmed or on its way.
    delivery?: { name: string; phone: string; address: string; district: string; note: string; cashDue: number };
}

const TABS = [{ value: "all", label: "সব" }, ...["pending", "confirmed", "shipped", "delivered", "cancelled"].map((value) => ({ value, label: orderStatusLabel(value) }))];
const PAID_FILTER = { key: "paid", label: "পেমেন্ট", options: [{ value: "", label: "সব পেমেন্ট" }, { value: "yes", label: "টাকা দেওয়া হয়েছে" }, { value: "no", label: "টাকা বাকি" }] };

const SORT: Record<string, (sale: Sale) => SortValue> = {
    book: (s) => s.items[0]?.bookTitle,
    createdAt: (s) => timeOf(s.createdAt),
    total: (s) => s.itemsTotal,
};

const ItemsCell = ({ sale }: { sale: Sale }) => (
    <div className="flex min-w-0 items-center gap-3">
        <img
            src={sale.items[0]?.productImage}
            alt=""
            loading="lazy"
            className="h-16 w-12 flex-shrink-0 rounded-md bg-stone-100 object-contain"
        />
        <div className="min-w-0">
            {sale.items.map((item) => (
                <p key={item.book} className="break-words text-base font-semibold text-stone-900">
                    {item.bookTitle} <span className="font-normal text-stone-500">× {bnNumber(item.quantity)}</span>
                </p>
            ))}
        </div>
    </div>
);

const WhereToSend = ({ sale, onSent }: { sale: Sale; onSent: (sale: Sale) => void }) => {
    const d = sale.delivery;
    if (!d) return null;
    const waiting = sale.orderStatus === "confirmed";
    const copy = async () => {
        try {
            await navigator.clipboard.writeText([d.name, d.phone, d.address, d.district].filter(Boolean).join("\n"));
            toast.success("ঠিকানা কপি হয়েছে।");
        } catch {
            toast.error("কপি হলো না। ঠিকানাটা চেপে ধরে কপি করো।");
        }
    };
    return (
        <li className="border-t border-stone-200 p-4 first:border-t-0 sm:p-5">
            <p className="break-words text-lg font-bold text-stone-900">
                {sale.items.map((i) => (i.quantity > 1 ? `${i.bookTitle} (${bnNumber(i.quantity)} কপি)` : i.bookTitle)).join(", ")}
            </p>
            <p className="text-base text-stone-600">অর্ডার {sale.orderId}</p>
            <address className="mt-3 break-words text-base not-italic leading-relaxed text-stone-900">
                {d.name && <span className="block font-semibold">{d.name}</span>}
                <a href={`tel:${d.phone}`} className="inline-flex min-h-11 items-center font-semibold underline decoration-amber-500 decoration-2 underline-offset-4">{d.phone}</a>
                <span className="block whitespace-pre-line">{d.address}</span>
                {d.district && <span className="block">জেলা: {d.district}</span>}
            </address>
            {d.note && <p className="mt-2 break-words text-base text-stone-700">ক্রেতা বলেছে: {d.note}</p>}
            {d.cashDue > 0 && <p className="mt-2 text-base font-semibold text-stone-900">বইয়ের দাম {taka(d.cashDue)} ক্রেতা বই হাতে পেয়ে দেবে।</p>}
            <div className="mt-4 flex flex-wrap gap-2">
                {waiting && <button type="button" onClick={() => onSent(sale)} className={btn.primary}>পাঠিয়ে দিয়েছি</button>}
                <button type="button" onClick={copy} className={btn.secondary}>ঠিকানা কপি করো</button>
            </div>
        </li>
    );
};

const MySales = () => {
    const [markSent, { isLoading: marking }] = useMarkSentMutation();
    const [sending, setSending] = useState<Sale | null>(null);
    const { data, isLoading, isError, refetch } = useGetMySalesQuery(undefined);
    const table = useTableState({ sort: "createdAt", filters: { status: "all", paid: "" } });
    const { q, filters } = table;

    const sales: Sale[] = useMemo(() => data?.data ?? [], [data]);

    const toSend = sales.filter((s) => s.delivery && s.orderStatus === "confirmed");
    const onTheWay = sales.filter((s) => s.delivery && s.orderStatus === "shipped");

    const confirmSent = async () => {
        if (!sending) return;
        try {
            await markSent(sending._id).unwrap();
            toast.success("লিখে রাখলাম, বই পাঠানো হয়েছে।");
        } catch (error) {
            toast.error((error as { data?: { message?: string } })?.data?.message ?? "হলো না। আরেকবার চেষ্টা করো।");
            refetch();
        }
        setSending(null);
    };

    const matching = useMemo(() => {
        const term = q.toLowerCase();
        return sales.filter(
            (sale) =>
                (!filters.paid || (sale.paymentStatus === "paid") === (filters.paid === "yes")) &&
                (!term || sale.orderId.toLowerCase().includes(term) || sale.items.some((item) => item.bookTitle.toLowerCase().includes(term)))
        );
    }, [sales, q, filters.paid]);
    const filtered = useMemo(() => (filters.status === "all" ? matching : matching.filter((s) => s.orderStatus === filters.status)), [matching, filters.status]);
    const { page, pageRows } = useSortedPage(filtered, table, SORT);

    const columns: TableColumn<Sale>[] = [
        { header: "বই", sort: "book", cell: (sale) => <div className="max-w-sm"><ItemsCell sale={sale} /></div> },
        {
            header: "অর্ডার",
            sort: "createdAt",
            kind: "date",
            cell: (sale) => (
                <div className="whitespace-nowrap">
                    <p className="text-stone-900">{sale.orderId}</p>
                    <p className="text-stone-600">{formatDateBn(sale.createdAt)}</p>
                </div>
            ),
        },
        { header: "অবস্থা", cell: (sale) => <OrderStatusBadge status={sale.orderStatus} /> },
        { header: "পেমেন্ট", from: "xl", cell: (sale) => <PaymentStatusBadge status={sale.paymentStatus} /> },
        { header: "মোট", sort: "total", kind: "number", align: "right", cell: (sale) => <span className="font-bold text-stone-900">{taka(sale.itemsTotal)}</span> },
    ];

    return (
        <>
            <PageHeader
                title="আমার বিক্রি"
                desc="অর্ডার কনফার্ম হলে ক্রেতার ঠিকানা এখানে পাবে, ইমেইলেও জানাব।"
            />

            {toSend.length > 0 && (
                <section aria-labelledby="to-send" className="mb-6">
                    <h2 id="to-send" className="mb-3 text-xl font-bold text-stone-900">{bnNumber(toSend.length)}টা অর্ডার পাঠাতে হবে</h2>
                    <Panel flush>
                        <ul>{toSend.map((sale) => <WhereToSend key={sale._id} sale={sale} onSent={setSending} />)}</ul>
                    </Panel>
                </section>
            )}
            {onTheWay.length > 0 && (
                <details className="mb-6 rounded-2xl border border-stone-200 bg-white">
                    <summary className="flex min-h-12 cursor-pointer items-center px-4 text-base font-semibold text-stone-900 sm:px-5">{bnNumber(onTheWay.length)}টা অর্ডার পথে আছে, ঠিকানা দেখো</summary>
                    <ul className="border-t border-stone-200">{onTheWay.map((sale) => <WhereToSend key={sale._id} sale={sale} onSent={setSending} />)}</ul>
                </details>
            )}

            <Panel flush>
                <StatusTabs
                    label="অর্ডারের অবস্থা"
                    value={filters.status}
                    onChange={(status) => table.set({ status })}
                    tabs={TABS.map((t) => ({ ...t, count: t.value === "all" ? matching.length : matching.filter((s) => s.orderStatus === t.value).length }))}
                />
                <TableFilters state={table} search="অর্ডার আইডি বা বইয়ের নাম" filters={[PAID_FILTER]} />
                <DataTable
                    label="আমার বিক্রি"
                    state={table}
                    rows={pageRows}
                    total={filtered.length}
                    page={page}
                    columns={columns}
                    rowKey={(sale) => sale._id}
                    loading={isLoading}
                    error={isError}
                    onRetry={refetch}
                    empty={
                        sales.length ? (
                            <EmptyState icon={HandCoins} title="এমন কোনো বিক্রি নেই" desc="অন্যভাবে লিখে দেখো।" />
                        ) : (
                            <EmptyState
                                icon={HandCoins}
                                title="এখনো কিছু বিক্রি হয়নি"
                                desc="কেউ তোমার বই অর্ডার করলে এখানে দেখতে পাবে।"
                                action={<Link to="/user/add-product" className={btn.primary}>বই পোস্ট করো</Link>}
                            />
                        )
                    }
                    card={(sale) => (
                        <div className="space-y-3">
                            <ItemsCell sale={sale} />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-1.5">
                                    <OrderStatusBadge status={sale.orderStatus} />
                                    <PaymentStatusBadge status={sale.paymentStatus} />
                                </div>
                                <span className="font-bold text-stone-900">{taka(sale.itemsTotal)}</span>
                            </div>
                            <p className="text-base text-stone-600">{sale.orderId}, {formatDateBn(sale.createdAt)}</p>
                        </div>
                    )}
                />
            </Panel>

            <ConfirmDialog
                open={!!sending}
                onClose={() => setSending(null)}
                onConfirm={confirmSent}
                title="কুরিয়ারে দিয়েছ?"
                desc="ক্রেতা তার অর্ডারে দেখবে, বই পাঠানো হয়েছে। এটা আর বদলানো যাবে না।"
                confirmLabel="হ্যাঁ, দিয়েছি"
                loading={marking}
                danger={false}
            />
        </>
    );
};

export default MySales;
