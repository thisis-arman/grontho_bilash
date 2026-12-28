import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ExternalLink, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
    useDeleteBookMutation,
    useGetAdminProductsQuery,
    useUpdateBookMutation,
} from "../../../redux/features/book/bookApi";
import { IProduct } from "../../../types/interface";
import { ListingCell, ListingStatus } from "../userDashboard/MyProducts";
import { btn, ConfirmDialog, EmptyState, errorMessage, Field, formatDate, inputClass, Modal, money, PageHeader, Panel } from "../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../components/dashboard/table";
import { pageQuery, useTableState } from "../../../components/dashboard/useTableState";

type AdminProduct = Omit<IProduct, "seller"> & {
    seller?: { name?: string; email?: string; contactNo?: string } | null;
};

const TYPE_FILTER = { key: "type", label: "Type", options: [{ value: "", label: "Any type" }, { value: "Physical", label: "Physical" }, { value: "Digital", label: "Digital" }] };
const STOCK_FILTER = { key: "stock", label: "Stock", options: [{ value: "", label: "Any stock" }, { value: "in", label: "In stock" }, { value: "out", label: "Out of stock" }] };

const STOCK_STATUSES = ["In Stock", "Out of Stock", "Pre-order"];

const ProductManagement = () => {
    const table = useTableState({ sort: "createdAt", filters: { status: "all", type: "", category: "", stock: "" } });
    const { q, filters } = table;
    const [editing, setEditing] = useState<AdminProduct | null>(null);
    const [deleting, setDeleting] = useState<AdminProduct | null>(null);

    const { data, isLoading, isFetching, isError, refetch } = useGetAdminProductsQuery({
        ...pageQuery(table),
        ...(q ? { search: q } : {}),
        ...(filters.type ? { productType: filters.type } : {}),
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.stock ? { stock: filters.stock } : {}),
        ...(filters.status !== "all" ? { status: filters.status } : {}),
    });
    const [updateBook, { isLoading: isUpdating }] = useUpdateBookMutation();
    const [deleteBook, { isLoading: isDeleting }] = useDeleteBookMutation();

    const products: AdminProduct[] = data?.data?.data ?? [];
    const meta = data?.data?.meta;
    const summary = data?.data?.summary;
    const categories: string[] = data?.data?.categories ?? [];
    const isFiltered = table.isFiltered || filters.status !== "all";

    const handleUpdate = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editing) return;
        const form = new FormData(event.currentTarget);
        try {
            await updateBook({
                id: editing._id,
                data: {
                    title: String(form.get("title")).trim(),
                    category: String(form.get("category")).trim(),
                    stockStatus: String(form.get("stockStatus")),
                    isPublished: form.get("isPublished") === "on",
                    price: { basePrice: Number(form.get("basePrice")) },
                },
            }).unwrap();
            toast.success("Listing updated");
            setEditing(null);
        } catch (error) {
            toast.error(errorMessage(error, "Could not update the listing"));
        }
    };

    const togglePublished = async (product: AdminProduct) => {
        try {
            await updateBook({ id: product._id, data: { isPublished: !product.isPublished } }).unwrap();
            toast.success(product.isPublished ? "Listing hidden from buyers" : "Listing published");
        } catch (error) {
            toast.error(errorMessage(error, "Could not update the listing"));
        }
    };

    const handleDelete = async () => {
        if (!deleting) return;
        try {
            await deleteBook(deleting._id).unwrap();
            toast.success("Listing deleted");
            setDeleting(null);
        } catch (error) {
            toast.error(errorMessage(error, "Could not delete the listing"));
        }
    };

    const actions = (product: AdminProduct) => (
        <div className="flex justify-end gap-1">
            {product.isPublished && (
                <Link to={`/products/${product.slug}`} aria-label={`View ${product.title}`} className={btn.icon}>
                    <ExternalLink size={16} aria-hidden="true" />
                </Link>
            )}
            <button
                type="button"
                onClick={() => togglePublished(product)}
                disabled={isUpdating}
                aria-label={product.isPublished ? `Hide ${product.title}` : `Publish ${product.title}`}
                title={product.isPublished ? "Hide from buyers" : "Publish"}
                className={btn.icon}
            >
                {product.isPublished ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </button>
            <button type="button" onClick={() => setEditing(product)} aria-label={`Edit ${product.title}`} className={btn.icon}>
                <Pencil size={16} aria-hidden="true" />
            </button>
            <button
                type="button"
                onClick={() => setDeleting(product)}
                aria-label={`Delete ${product.title}`}
                className={`${btn.icon} hover:!bg-red-50 hover:!text-red-600`}
            >
                <Trash2 size={16} aria-hidden="true" />
            </button>
        </div>
    );

    const asListing = (product: AdminProduct) => product as unknown as IProduct;
    const columns: TableColumn<AdminProduct>[] = [
        { header: "Listing", sort: "title", cell: (p) => <div className="max-w-md"><ListingCell product={asListing(p)} /></div> },
        { header: "Seller", from: "xl", cell: (p) => <Stacked title={p.seller?.name ?? "—"} sub={p.seller?.contactNo} className="max-w-[12rem]" /> },
        { header: "Price", sort: "price", kind: "number", align: "right", cell: (p) => <span className="font-semibold tabular-nums text-stone-900">{money(p.price?.basePrice)}</span> },
        { header: "Views", sort: "viewCount", kind: "number", align: "right", from: "2xl", cell: (p) => <span className="tabular-nums">{p.viewCount ?? 0}</span> },
        { header: "Listed", sort: "createdAt", kind: "date", from: "2xl", cell: (p) => <span className="whitespace-nowrap">{formatDate(p.createdAt)}</span> },
        { header: "Status", cell: (p) => <ListingStatus product={asListing(p)} /> },
        { header: "Actions", align: "right", cell: actions },
    ];

    return (
        <>
            <PageHeader title="Products" desc="Every listing on the marketplace, including hidden and out-of-stock ones." />

            <Panel flush>
                <StatusTabs
                    label="Visibility"
                    value={filters.status}
                    onChange={(status) => table.set({ status })}
                    tabs={[
                        { value: "all", label: "All", count: summary?.all },
                        { value: "published", label: "Published", count: summary?.published },
                        { value: "draft", label: "Hidden", count: summary?.drafts },
                    ]}
                />
                <TableFilters
                    state={table}
                    search="Title, SKU or category"
                    filters={[
                        { key: "category", label: "Category", options: [{ value: "", label: "Any category" }, ...categories.map((c) => ({ value: c, label: c }))] },
                        TYPE_FILTER,
                        STOCK_FILTER,
                    ]}
                />
                <DataTable
                    label="Products"
                    state={table}
                    rows={products}
                    total={meta?.total ?? 0}
                    columns={columns}
                    rowKey={(p) => p._id}
                    loading={isLoading}
                    updating={isFetching}
                    error={isError}
                    onRetry={refetch}
                    empty={
                        <EmptyState
                            icon={BookOpen}
                            title={isFiltered ? "No matching listings" : "No listings yet"}
                            desc={isFiltered ? "Try a different search or filter." : "Listings appear here as sellers add them."}
                        />
                    }
                    card={(p) => (
                        <div className="space-y-3">
                            <ListingCell product={asListing(p)} />
                            <p className="text-sm text-stone-600">
                                {p.seller?.name ?? "No seller"}, listed {formatDate(p.createdAt)}, {p.viewCount ?? 0} views
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-base font-semibold tabular-nums text-stone-900">{money(p.price?.basePrice)}</span>
                                <ListingStatus product={asListing(p)} />
                            </div>
                            {actions(p)}
                        </div>
                    )}
                />
            </Panel>

            <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit listing">
                {editing && (
                    <form onSubmit={handleUpdate} className="space-y-4">
                        <Field label="Title">
                            <input name="title" required defaultValue={editing.title} className={inputClass} />
                        </Field>
                        <Field label="Category">
                            <input name="category" required defaultValue={editing.category} className={inputClass} />
                        </Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Price (৳)">
                                <input name="basePrice" type="number" min={0} step="1" required defaultValue={editing.price?.basePrice} className={inputClass} />
                            </Field>
                            <Field label="Stock status">
                                <select name="stockStatus" defaultValue={editing.stockStatus} className={`${inputClass} cursor-pointer`}>
                                    {STOCK_STATUSES.map((value) => (
                                        <option key={value}>{value}</option>
                                    ))}
                                </select>
                            </Field>
                        </div>
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-stone-200 p-3.5">
                            <input
                                name="isPublished"
                                type="checkbox"
                                defaultChecked={editing.isPublished}
                                className="h-4 w-4 rounded border-stone-300 text-amber-500 focus:ring-amber-400"
                            />
                            <span className="text-sm font-semibold text-stone-900">Published (visible to buyers)</span>
                        </label>
                        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                            <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>
                                Close
                            </button>
                            <button type="submit" disabled={isUpdating} className={btn.primary}>
                                {isUpdating ? "Saving..." : "Save changes"}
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
                title="Delete this listing?"
                desc={`"${deleting?.title ?? ""}" will be removed from the marketplace. Existing orders for it are not affected.`}
                confirmLabel="Delete listing"
            />
        </>
    );
};

export default ProductManagement;
