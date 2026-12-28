import { useMemo } from "react";
import { Link } from "react-router-dom";
import { HandCoins } from "lucide-react";
import { useGetMySalesQuery } from "../../../redux/features/order/orderApi";
import { btn, EmptyState, formatDateBn, OrderStatusBadge, PageHeader, Panel, PaymentStatusBadge } from "../../../components/dashboard/ui";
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

const MySales = () => {
    const { data, isLoading, isError, refetch } = useGetMySalesQuery(undefined);
    const table = useTableState({ sort: "createdAt", filters: { status: "all", paid: "" } });
    const { q, filters } = table;

    const sales: Sale[] = useMemo(() => data?.data ?? [], [data]);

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
                desc="তোমার যে বইগুলোর অর্ডার এসেছে।"
            />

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
        </>
    );
};

export default MySales;
