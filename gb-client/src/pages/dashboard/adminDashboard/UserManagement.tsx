import { FormEvent, useMemo, useState } from "react";
import { Ban, Pencil, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { selectCurrentUser, TUser } from "../../../redux/features/auth/authSlice";
import { useGetUsersQuery, useUpdateUserInfoMutation } from "../../../redux/features/user/userApi";
import { useAppSelector } from "../../../redux/hooks";
import { Badge, btn, ConfirmDialog, EmptyState, errorMessage, Field, formatDate, inputClass, Modal, PageHeader, Panel } from "../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../components/dashboard/table";
import { SortValue, timeOf, useSortedPage, useTableState, withinDays } from "../../../components/dashboard/useTableState";

interface Member {
    _id: string;
    name: string;
    email: string;
    // Missing for Google sign-ups who have not added one.
    contactNo?: string;
    role: "user" | "admin";
    status: "active" | "blocked";
    createdAt?: string;
}

const FILTERS = [
    { key: "role", label: "Role", options: [{ value: "", label: "Any role" }, { value: "user", label: "Members" }, { value: "admin", label: "Admins" }] },
    { key: "days", label: "Join date", options: [{ value: "", label: "Joined any time" }, { value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }, { value: "90", label: "Last 90 days" }] },
];

const SORT: Record<string, (member: Member) => SortValue> = {
    name: (m) => m.name,
    role: (m) => m.role,
    createdAt: (m) => timeOf(m.createdAt),
};

const MemberCell = ({ member, isSelf }: { member: Member; isSelf: boolean }) => (
    <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-700">
            {member.name?.charAt(0)?.toUpperCase() || "U"}
        </span>
        <Stacked title={isSelf ? `${member.name} (you)` : member.name} sub={member.email} />
    </div>
);

const UserManagement = () => {
    const me = useAppSelector(selectCurrentUser) as TUser;
    const { data, isLoading, isError, refetch } = useGetUsersQuery(undefined);
    const [updateUserInfo, { isLoading: isUpdating }] = useUpdateUserInfoMutation();

    const table = useTableState({ sort: "createdAt", filters: { status: "all", role: "", days: "" } });
    const { q, filters } = table;
    const [editing, setEditing] = useState<Member | null>(null);
    const [toggling, setToggling] = useState<Member | null>(null);

    const members: Member[] = useMemo(() => data?.data ?? [], [data]);

    const matching = useMemo(() => {
        const term = q.toLowerCase();
        return members.filter(
            (m) =>
                (!filters.role || m.role === filters.role) &&
                withinDays(m.createdAt, filters.days) &&
                (!term || [m.name, m.email, m.contactNo].some((text) => text?.toLowerCase().includes(term)))
        );
    }, [members, q, filters.role, filters.days]);
    const filtered = useMemo(() => (filters.status === "all" ? matching : matching.filter((m) => m.status === filters.status)), [matching, filters.status]);
    const { page, pageRows } = useSortedPage(filtered, table, SORT);

    const handleEdit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!editing) return;
        const form = new FormData(event.currentTarget);
        const isSelf = editing.email === me.email;
        try {
            await updateUserInfo({
                id: editing._id,
                userInfo: {
                    name: String(form.get("name")).trim(),
                    contactNo: String(form.get("contactNo")).trim() || undefined,
                    // Your own role and status are locked so you cannot lock yourself out.
                    ...(isSelf ? {} : { role: String(form.get("role")), status: String(form.get("status")) }),
                },
            }).unwrap();
            toast.success("User updated");
            setEditing(null);
        } catch (error) {
            toast.error(errorMessage(error, "Could not update the user"));
        }
    };

    const handleToggle = async () => {
        if (!toggling) return;
        const status = toggling.status === "blocked" ? "active" : "blocked";
        try {
            await updateUserInfo({ id: toggling._id, userInfo: { status } }).unwrap();
            toast.success(status === "blocked" ? "User blocked" : "User unblocked");
            setToggling(null);
        } catch (error) {
            toast.error(errorMessage(error, "Could not update the user"));
        }
    };

    const role = (m: Member) => <Badge tone={m.role === "admin" ? "amber" : "stone"}>{m.role === "admin" ? "Admin" : "Member"}</Badge>;
    const status = (m: Member) => <Badge tone={m.status === "active" ? "green" : "red"}>{m.status === "active" ? "Active" : "Blocked"}</Badge>;

    const actions = (member: Member) => {
        const isSelf = member.email === me.email;
        return (
            <div className="flex justify-end gap-1">
                <button type="button" onClick={() => setEditing(member)} aria-label={`Edit ${member.name}`} className={btn.icon}>
                    <Pencil size={16} aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={() => setToggling(member)}
                    disabled={isSelf}
                    aria-label={member.status === "blocked" ? `Unblock ${member.name}` : `Block ${member.name}`}
                    title={isSelf ? "You cannot block yourself" : member.status === "blocked" ? "Unblock" : "Block"}
                    className={`${btn.icon} ${member.status === "blocked" ? "hover:!bg-emerald-50 hover:!text-emerald-600" : "hover:!bg-red-50 hover:!text-red-600"}`}
                >
                    {member.status === "blocked" ? <UserCheck size={16} aria-hidden="true" /> : <Ban size={16} aria-hidden="true" />}
                </button>
            </div>
        );
    };

    const editingSelf = editing?.email === me.email;

    const columns: TableColumn<Member>[] = [
        { header: "User", sort: "name", cell: (m) => <div className="max-w-sm"><MemberCell member={m} isSelf={m.email === me.email} /></div> },
        { header: "Phone", from: "xl", cell: (m) => <span className="whitespace-nowrap tabular-nums">{m.contactNo || "Not given"}</span> },
        { header: "Joined", sort: "createdAt", kind: "date", cell: (m) => <span className="whitespace-nowrap">{formatDate(m.createdAt)}</span> },
        { header: "Role", sort: "role", from: "xl", cell: role },
        { header: "Status", cell: status },
        { header: "Actions", align: "right", cell: actions },
    ];
    const count = (value: Member["status"]) => matching.filter((m) => m.status === value).length;

    return (
        <>
            <PageHeader title="Users" desc="Everyone registered on Grontho Bilash." />

            <Panel flush>
                <StatusTabs
                    label="Account status"
                    value={filters.status}
                    onChange={(value) => table.set({ status: value })}
                    tabs={[
                        { value: "all", label: "Everyone", count: matching.length },
                        { value: "active", label: "Active", count: count("active") },
                        { value: "blocked", label: "Blocked", count: count("blocked") },
                    ]}
                />
                <TableFilters state={table} search="Name, email or phone" filters={FILTERS} />
                <DataTable
                    label="Users"
                    state={table}
                    rows={pageRows}
                    total={filtered.length}
                    page={page}
                    columns={columns}
                    rowKey={(m) => m._id}
                    loading={isLoading}
                    error={isError}
                    onRetry={refetch}
                    empty={<EmptyState icon={Users} title="No matching users" desc="Try a different search or filter." />}
                    card={(m) => (
                        <div className="space-y-3">
                            <MemberCell member={m} isSelf={m.email === me.email} />
                            <p className="text-sm text-stone-600">{m.contactNo || "No phone"}, joined {formatDate(m.createdAt)}</p>
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-1.5">{role(m)}{status(m)}</div>
                                {actions(m)}
                            </div>
                        </div>
                    )}
                />
            </Panel>

            <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit user">
                {editing && (
                    <form onSubmit={handleEdit} className="space-y-4">
                        <Field label="Full name">
                            <input name="name" required defaultValue={editing.name} className={inputClass} />
                        </Field>
                        <Field label="Phone number" hint="With country code, e.g. +8801712345678">
                            <input
                                name="contactNo"
                                type="tel"
                                required={!!editing.contactNo}
                                pattern="\+\d{11,19}"
                                title="Start with + and the country code, digits only"
                                defaultValue={editing.contactNo}
                                className={inputClass}
                            />
                        </Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Role">
                                <select name="role" defaultValue={editing.role} disabled={editingSelf} className={`${inputClass} cursor-pointer`}>
                                    <option value="user">Member</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </Field>
                            <Field label="Status">
                                <select name="status" defaultValue={editing.status} disabled={editingSelf} className={`${inputClass} cursor-pointer`}>
                                    <option value="active">Active</option>
                                    <option value="blocked">Blocked</option>
                                </select>
                            </Field>
                        </div>
                        {editingSelf && (
                            <p className="text-xs text-stone-500">You cannot change your own role or status.</p>
                        )}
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
                open={!!toggling}
                onClose={() => setToggling(null)}
                onConfirm={handleToggle}
                loading={isUpdating}
                title={toggling?.status === "blocked" ? "Unblock this user?" : "Block this user?"}
                desc={
                    toggling?.status === "blocked"
                        ? `${toggling?.name ?? ""} will be able to log in and use the site again.`
                        : `${toggling?.name ?? ""} will be signed out and unable to log in until unblocked.`
                }
                confirmLabel={toggling?.status === "blocked" ? "Unblock user" : "Block user"}
            />
        </>
    );
};

export default UserManagement;
