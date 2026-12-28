import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { selectCurrentUser, TUser } from "../../../redux/features/auth/authSlice";
import {
    useDeleteBookMutation,
    useGetBooksByEmailQuery,
    useUpdateBookMutation,
} from "../../../redux/features/book/bookApi";
import { useAppSelector } from "../../../redux/hooks";
import { IProduct } from "../../../types/interface";
import { Badge, btn, ConfirmDialog, EmptyState, errorMessage, Field, formatDateBn, inputClass, Modal, PageHeader, Panel } from "../../../components/dashboard/ui";
import { DataTable, StatusTabs, TableColumn, TableFilters } from "../../../components/dashboard/table";
import { SortValue, timeOf, useSortedPage, useTableState } from "../../../components/dashboard/useTableState";
import { bnNumber, categoryLabel, conditionLabel, taka } from "../../../i18n/labels";
import AreaSelects from "../../../components/AreaSelects";
import { Area } from "../../../utils/area";

const TYPE_FILTER = { key: "type", label: "বইয়ের ধরন", options: [{ value: "", label: "ছাপা ও ডিজিটাল" }, { value: "Physical", label: "ছাপা বই" }, { value: "Digital", label: "ডিজিটাল" }] };

const CONDITIONS = ["New", "Like New", "Used"];

const isOut = (product: IProduct) => product.stockStatus === "Out of Stock";

const TABS: { value: string; label: string; has: (product: IProduct) => boolean }[] = [
    { value: "all", label: "সব", has: () => true },
    { value: "published", label: "চালু", has: (p) => p.isPublished && !isOut(p) },
    { value: "draft", label: "লুকানো", has: (p) => !p.isPublished },
    { value: "out", label: "স্টকে নেই", has: isOut },
];

const SORT: Record<string, (product: IProduct) => SortValue> = {
    title: (p) => p.title,
    price: (p) => p.price?.basePrice,
    stock: (p) => (p.productType === "Digital" ? null : p.inventory?.quantity ?? 0),
    views: (p) => p.viewCount ?? 0,
    createdAt: (p) => timeOf(p.createdAt),
};

// Also used by the admin product table, which stays in English, so the
// Bangla text is opt-in through `bn`.
export const ListingStatus = ({ product, bn = false }: { product: IProduct; bn?: boolean }) =>
    isOut(product) ? (
        <Badge tone="red">{bn ? "স্টকে নেই" : "Out of stock"}</Badge>
    ) : product.isPublished ? (
        <Badge tone="green">{bn ? "চালু" : "Published"}</Badge>
    ) : (
        <Badge tone="stone">{bn ? "লুকানো" : "Hidden"}</Badge>
    );

export const ListingCell = ({ product, bn = false }: { product: IProduct; bn?: boolean }) => (
    <div className="flex min-w-0 items-center gap-3">
        <img
            src={product.images?.[0]}
            alt=""
            loading="lazy"
            className="h-16 w-12 flex-shrink-0 rounded-md bg-stone-100 object-contain"
        />
        <div className="min-w-0">
            <p className="line-clamp-2 break-words text-base font-semibold text-stone-900">{product.title}</p>
            <p className="truncate text-base text-stone-500">
                {bn ? categoryLabel(product.category) : product.category},{" "}
                {product.productType === "Digital"
                    ? bn ? "ডিজিটাল" : "Digital"
                    : bn ? conditionLabel(product.condition) : product.condition}
            </p>
        </div>
    </div>
);

const MyProducts = () => {
    const { email } = useAppSelector(selectCurrentUser) as TUser;
    const { data, isLoading, isError, refetch } = useGetBooksByEmailQuery(email);
    const [updateBook, { isLoading: isUpdating }] = useUpdateBookMutation();
    const [deleteBook, { isLoading: isDeleting }] = useDeleteBookMutation();

    const table = useTableState({ sort: "createdAt", filters: { status: "all", type: "" } });
    const { q, filters } = table;
    const [editing, setEditing] = useState<IProduct | null>(null);
    const [area, setArea] = useState<Area | null>(null);
    const [deleting, setDeleting] = useState<IProduct | null>(null);

    const products: IProduct[] = useMemo(() => data?.data ?? [], [data]);

    const matching = useMemo(() => {
        const term = q.toLowerCase();
        return products.filter(
            (p) => (!filters.type || p.productType === filters.type) && (!term || [p.title, p.sku, p.bookMetadata?.author].some((text) => text?.toLowerCase().includes(term)))
        );
    }, [products, q, filters.type]);
    const filtered = useMemo(() => matching.filter((TABS.find((t) => t.value === filters.status) ?? TABS[0]).has), [matching, filters.status]);
    const { page, pageRows } = useSortedPage(filtered, table, SORT);
    const views = products.reduce((sum, p) => sum + (p.viewCount ?? 0), 0);

    const handleUpdate = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editing) return;
        const form = new FormData(event.currentTarget);
        const text = (name: string) => String(form.get(name) ?? "").trim();
        const year = text("publicationYear");
        if (editing.productType === "Physical" && !area) {
            toast.error("বইটা কোন জেলায় আছে, সিলেক্ট করো");
            return;
        }

        try {
            await updateBook({
                id: editing._id,
                data: {
                    title: text("title"),
                    ...(area ? { area } : {}),
                    isPublished: form.get("isPublished") === "on",
                    price: {
                        basePrice: Number(text("basePrice")),
                        discountPrice: Number(text("discountPrice") || 0),
                    },
                    bookMetadata: {
                        author: text("author"),
                        publisher: text("publisher"),
                        ...(year ? { publicationYear: Number(year) } : {}),
                    },
                    // Digital listings have no physical stock or condition.
                    ...(editing.productType === "Physical"
                        ? {
                              condition: text("condition"),
                              inventory: { quantity: Number(text("quantity")) },
                          }
                        : {}),
                },
            }).unwrap();
            toast.success("সেভ হয়েছে");
            setEditing(null);
        } catch (error) {
            toast.error(errorMessage(error, "সেভ করা যায়নি"));
        }
    };

    const handleDelete = async () => {
        if (!deleting) return;
        try {
            await deleteBook(deleting._id).unwrap();
            toast.success("মুছে ফেলা হয়েছে");
            setDeleting(null);
        } catch (error) {
            toast.error(errorMessage(error, "মুছে ফেলা যায়নি"));
        }
    };

    const actions = (product: IProduct) => (
        <div className="flex justify-end gap-1">
            {product.isPublished && (
                <Link to={`/products/${product.slug}`} aria-label={`${product.title} দেখো`} className={btn.icon}>
                    <ExternalLink size={16} aria-hidden="true" />
                </Link>
            )}
            <button type="button" onClick={() => { setEditing(product); setArea(product.area ?? null); }} aria-label={`${product.title} এডিট করো`} className={btn.icon}>
                <Pencil size={16} aria-hidden="true" />
            </button>
            <button
                type="button"
                onClick={() => setDeleting(product)}
                aria-label={`${product.title} মুছে ফেলো`}
                className={`${btn.icon} hover:!bg-red-50 hover:!text-red-600`}
            >
                <Trash2 size={16} aria-hidden="true" />
            </button>
        </div>
    );

    const stock = (p: IProduct) => (p.productType === "Digital" ? "—" : `${bnNumber(p.inventory?.quantity ?? 0)}টা`);
    const columns: TableColumn<IProduct>[] = [
        { header: "বই", sort: "title", cell: (p) => <div className="max-w-md"><ListingCell product={p} bn /></div> },
        { header: "দাম", sort: "price", kind: "number", align: "right", cell: (p) => <span className="font-semibold text-stone-900">{taka(p.price?.basePrice)}</span> },
        { header: "স্টক", sort: "stock", kind: "number", align: "right", from: "xl", cell: stock },
        { header: "কতবার দেখেছে", sort: "views", kind: "number", align: "right", from: "xl", cell: (p) => bnNumber(p.viewCount ?? 0) },
        { header: "কবে দিয়েছ", sort: "createdAt", kind: "date", from: "2xl", cell: (p) => <span className="whitespace-nowrap">{formatDateBn(p.createdAt)}</span> },
        { header: "অবস্থা", cell: (p) => <ListingStatus product={p} bn /> },
        { header: "কাজ", align: "right", cell: actions },
    ];

    return (
        <>
            <PageHeader
                title="আমার বই"
                desc={`যেগুলো বিক্রির জন্য দিয়েছ।${views ? ` মোট ${bnNumber(views)} বার দেখা হয়েছে।` : ""}`}
                action={
                    <Link to="/user/add-product" className={btn.primary}>
                        <Plus size={16} aria-hidden="true" /> আরেকটা বই দাও
                    </Link>
                }
            />

            <Panel flush>
                <StatusTabs
                    label="কোন বইগুলো দেখবে"
                    value={filters.status}
                    onChange={(status) => table.set({ status })}
                    tabs={TABS.map((t) => ({ value: t.value, label: t.label, count: matching.filter(t.has).length }))}
                />
                <TableFilters state={table} search="বই বা লেখকের নাম" filters={[TYPE_FILTER]} />
                <DataTable
                    label="আমার বই"
                    state={table}
                    rows={pageRows}
                    total={filtered.length}
                    page={page}
                    columns={columns}
                    rowKey={(p) => p._id}
                    loading={isLoading}
                    error={isError}
                    onRetry={refetch}
                    empty={
                        products.length ? (
                            <EmptyState icon={BookOpen} title="এমন কোনো বই নেই" desc="অন্যভাবে লিখে দেখো।" />
                        ) : (
                            <EmptyState
                                icon={BookOpen}
                                title="এখনো কোনো বই দাওনি"
                                desc="পড়া শেষ এমন একটা বই দিয়ে শুরু করো।"
                                action={<Link to="/user/add-product" className={btn.primary}>প্রথম বইটা দাও</Link>}
                            />
                        )
                    }
                    card={(p) => (
                        <div className="space-y-3">
                            <ListingCell product={p} bn />
                            <p className="text-base text-stone-600">
                                {p.productType !== "Digital" && `স্টকে ${stock(p)}, `}{bnNumber(p.viewCount ?? 0)} বার দেখা হয়েছে
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-base font-bold text-stone-900">{taka(p.price?.basePrice)}</span>
                                <ListingStatus product={p} bn />
                                <div className="ml-auto">{actions(p)}</div>
                            </div>
                        </div>
                    )}
                />
            </Panel>

            <Modal open={!!editing} onClose={() => setEditing(null)} title="বইয়ের তথ্য বদলাও" wide>
                {editing && (
                    <form onSubmit={handleUpdate} className="space-y-4">
                        <Field label="বইয়ের নাম">
                            <input name="title" required defaultValue={editing.title} className={inputClass} />
                        </Field>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="দাম (৳)">
                                <input name="basePrice" type="number" min={0} step="1" required defaultValue={editing.price?.basePrice} className={inputClass} />
                            </Field>
                            <Field label="নতুন কিনলে কত (৳)" hint="না দিলেও চলবে। না জানলে ০ রাখো।">
                                <input name="discountPrice" type="number" min={0} step="1" defaultValue={editing.price?.discountPrice ?? 0} className={inputClass} />
                            </Field>
                            {editing.productType === "Physical" && (
                                <>
                                    <Field label="কয়টা কপি আছে" hint="০ দিলে 'স্টকে নেই' দেখাবে।">
                                        <input name="quantity" type="number" min={0} step="1" required defaultValue={editing.inventory?.quantity ?? 1} className={inputClass} />
                                    </Field>
                                    <Field label="বইয়ের কন্ডিশন">
                                        <select name="condition" defaultValue={editing.condition} className={`${inputClass} cursor-pointer`}>
                                            {CONDITIONS.map((condition) => (
                                                <option key={condition} value={condition}>
                                                    {conditionLabel(condition)}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                </>
                            )}
                            <Field label="লেখক">
                                <input name="author" defaultValue={editing.bookMetadata?.author ?? ""} className={inputClass} />
                            </Field>
                            <Field label="প্রকাশক">
                                <input name="publisher" defaultValue={editing.bookMetadata?.publisher ?? ""} className={inputClass} />
                            </Field>
                            <Field label="প্রকাশের সাল">
                                <input name="publicationYear" type="number" min={1800} max={2100} defaultValue={editing.bookMetadata?.publicationYear ?? ""} className={inputClass} />
                            </Field>
                        </div>
                        {editing.productType === "Physical" && (
                            <AreaSelects id="edit-area" value={area} onChange={setArea} />
                        )}

                        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-200 p-3.5">
                            <input
                                name="isPublished"
                                type="checkbox"
                                defaultChecked={editing.isPublished}
                                className="mt-1 h-5 w-5 rounded border-stone-300 text-amber-500 focus:ring-amber-400"
                            />
                            <span>
                                <span className="block text-base font-semibold text-stone-900">সবাইকে দেখাও</span>
                                <span className="block text-base text-stone-500">টিক তুলে দিলে বইটা মুছবে না, শুধু অন্যরা দেখতে পাবে না।</span>
                            </span>
                        </label>

                        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                            <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>
                                বন্ধ করো
                            </button>
                            <button type="submit" disabled={isUpdating} className={btn.primary}>
                                {isUpdating ? "সেভ হচ্ছে..." : "সেভ করো"}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            <ConfirmDialog
                open={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
                loading={isDeleting}
                title="বইটা মুছে ফেলবে?"
                desc={`"${deleting?.title ?? ""}" আর সাইটে দেখা যাবে না। আগের অর্ডারগুলো ঠিকই থাকবে।`}
                confirmLabel="মুছে ফেলো"
            />
        </>
    );
};

export default MyProducts;
