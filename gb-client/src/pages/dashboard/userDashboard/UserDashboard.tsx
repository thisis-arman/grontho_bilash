import { ReactNode, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BellRing, ExternalLink } from "lucide-react";
import SaveButton from "../../../components/SaveButton";
import { btn, ErrorState, LoadingRows, } from "../../../components/dashboard/ui";
import { focus, textLink } from "../../../components/ui/page";
import { bnNumber, orderStatusLabel, taka, yearLabel } from "../../../i18n/labels";
import { selectCurrentUser, TUser } from "../../../redux/features/auth/authSlice";
import { Board, Interest, useGetBoardQuery } from "../../../redux/features/board/boardApi";
import { useGetBooksByEmailQuery } from "../../../redux/features/book/bookApi";
import { useGetMySalesQuery, useGetOrderByUserIdQuery } from "../../../redux/features/order/orderApi";
import { useAppSelector } from "../../../redux/hooks";
import { examDay, untilExam } from "../../courses/examDates";
import { daysLeft } from "../../notices/noticeDates";
import AlertsForm from "./board/AlertsForm";
import ExamsForm from "./board/ExamsForm";
import { LEVELS } from "./board/levels";
import StudyForm from "./board/StudyForm";

// "আমার বোর্ড": the first page after logging in. The next exam, last dates
// and notices that concern this student, then their buying and selling.

const SKIP_KEY = "gb-board-later";
const ACTIVE_ORDER = ["pending", "confirmed", "shipped"];

interface OrderSummary { _id: string; orderStatus: string; books: { bookTitle: string }[] }
interface SaleSummary { orderStatus: string; itemsTotal: number }
interface ListingSummary { isPublished: boolean; stockStatus: string }

const Card = ({ title, sub, action, order, children }: { title: string; sub?: string; action?: ReactNode; order: string; children: ReactNode }) => (
  <section className={`${order} min-w-0 rounded-2xl border border-stone-200 bg-white`}>
    <div className="flex items-center justify-between gap-3 px-4 pt-3 sm:px-5">
      <h2 className="font-display text-xl font-bold text-stone-900">{title}</h2>
      {action}
    </div>
    {sub && <p className="px-4 text-base text-stone-600 sm:px-5">{sub}</p>}
    <div className="mt-2 divide-y divide-stone-100 border-t border-stone-100">{children}</div>
  </section>
);

// ১০ over জানু
const DateMark = ({ iso }: { iso: string }) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return (
    <span className="w-14 flex-shrink-0 text-center text-base leading-tight text-stone-600">
      <span className="block font-display text-[1.7rem] font-bold leading-none text-stone-900">{d.toLocaleDateString("bn-BD", { day: "numeric", timeZone: "UTC" })}</span>
      {d.toLocaleDateString("bn-BD", { month: "short", timeZone: "UTC" })}
    </span>
  );
};

const rowLink = `rounded hover:underline hover:decoration-amber-500 hover:decoration-2 hover:underline-offset-4 ${focus}`;
const Title = ({ to, children }: { to?: string; children: ReactNode }) =>
  !to ? (
    <span className="block break-words text-lg font-semibold leading-snug text-stone-900">{children}</span>
  ) : to.startsWith("/") ? (
    <Link to={to} className={`block break-words text-lg font-semibold leading-snug text-stone-900 ${rowLink}`}>
      {children}
    </Link>
  ) : (
    <a href={to} target="_blank" rel="noopener noreferrer" className={`block break-words text-lg font-semibold leading-snug text-stone-900 ${rowLink}`}>
      {children} <ExternalLink size={14} aria-hidden="true" className="inline text-stone-500" />
      <span className="sr-only">(নতুন ট্যাবে খুলবে)</span>
    </a>
  );
const Empty = ({ children }: { children: ReactNode }) => <p className="px-4 py-5 text-base leading-relaxed text-stone-600 sm:px-5">{children}</p>;

const Prompt = ({ title, desc, button, onClick }: { title: string; desc: string; button: string; onClick: () => void }) => (
  <section className="mb-6 flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <h2 className="font-display text-2xl font-bold text-stone-900">{title}</h2>
      <p className="text-base text-stone-600">{desc}</p>
    </div>
    <button type="button" onClick={onClick} className={`${btn.primary} min-h-12 flex-shrink-0 px-6`}>
      {button}
    </button>
  </section>
);

const NextExam = ({ board, onEdit }: { board: Board; onEdit: () => void }) => {
  const exam = board.exams[0];
  if (!exam) {
    return <Prompt title="সামনে কোন পরীক্ষা?" desc="তারিখ বসালে দিন গুনে দেখাব, আগের দিন মনেও করিয়ে দেব।" button="পরীক্ষার তারিখ দাও" onClick={onEdit} />;
  }
  const left = daysLeft(exam.date);
  const button = `inline-flex min-h-12 items-center justify-center rounded-xl bg-amber-400 px-6 text-lg font-semibold text-[#1c1917] transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`;
  return (
    <section className="scheme-fixed mb-6 flex flex-col gap-4 rounded-2xl bg-stone-900 p-5 text-white sm:flex-row sm:items-center sm:gap-7 sm:p-7">
      <p className="flex flex-shrink-0 items-center gap-3 font-display font-bold">
        <span className="text-6xl leading-none text-amber-400">{left <= 0 ? "আজ" : left === 1 ? "কাল" : bnNumber(left)}</span>
        <span className="text-2xl leading-tight">
          {left > 1 && (
            <>
              দিন পর
              <br />
            </>
          )}
          পরীক্ষা
        </span>
      </p>
      <div className="min-w-0 flex-1 sm:border-l sm:border-white/20 sm:pl-7">
        <p className="break-words text-xl font-semibold leading-snug">{exam.title}</p>
        <p className="text-lg text-stone-300">
          {examDay(exam.date)}
          {!exam.own && board.routine && `, ${board.routine.time}`}
        </p>
      </div>
      {exam.link ? (
        <Link to={exam.link} className={button}>
          কোর্সটা দেখো
        </Link>
      ) : (
        <button type="button" onClick={onEdit} className={button}>
          সব পরীক্ষা
        </button>
      )}
    </section>
  );
};

const CAN_APPLY: Record<string, string> = {
  "below-ssc": "SSC পাশ না করেও যেগুলোতে পারবে",
  ssc: "SSC পাশে যেগুলোতে পারবে",
  hsc: "HSC পাশে যেগুলোতে পারবে",
  diploma: "ডিপ্লোমা পাশে যেগুলোতে পারবে",
  degree: "অনার্স বা ডিগ্রি পাশে যেগুলোতে পারবে",
  masters: "মাস্টার্স পাশে যেগুলোতে পারবে",
};
const MORE: Record<Interest, { to: string; label: string }> = {
  job: { to: "/jobs", label: "চাকরির সার্কুলার" },
  admission: { to: "/tools/admission-eligibility", label: "কোথায় ভর্তির আবেদন করতে পারবে" },
  tuition: { to: "/tuitions", label: "টিউশনি" },
  books: { to: "/books", label: "পুরনো বই" },
  ielts: { to: "/blogs?category=IELTS", label: "IELTS প্রিপারেশন" },
};

const studyLine = ({ study }: Board) =>
  [
    study.level === "done" ? "পড়া শেষ" : `${LEVELS.find((l) => l.value === study.level)?.label ?? ""}${study.year ? ` ${yearLabel(study.year)}` : ""}`,
    study.departmentBn,
    study.board && `${study.board} বোর্ড`,
  ]
    .filter(Boolean)
    .join(", ");

const Trade = () => {
  const { id, email } = useAppSelector(selectCurrentUser) as TUser;
  const { data: orderData, isLoading: a } = useGetOrderByUserIdQuery(id);
  const { data: bookData, isLoading: b } = useGetBooksByEmailQuery(email);
  const { data: salesData, isLoading: c } = useGetMySalesQuery(undefined);
  const orders: OrderSummary[] = orderData?.data ?? [];
  const listings: ListingSummary[] = bookData?.data ?? [];
  const sales: SaleSummary[] = (salesData?.data ?? []).filter((s: SaleSummary) => s.orderStatus !== "cancelled");
  const coming = orders.filter((o) => ACTIVE_ORDER.includes(o.orderStatus));
  const live = listings.filter((l) => l.isPublished && l.stockStatus !== "Out of Stock").length;
  const row = "flex items-center justify-between gap-3 px-4 py-3 sm:px-5";

  return (
    <Card
      title="বই কেনাবেচা"
      order="order-4"
      action={
        <Link to="/user/add-product" className={textLink}>
          বই বিক্রি করো
        </Link>
      }
    >
      {a || b || c ? (
        <LoadingRows rows={2} />
      ) : (
        <>
          {coming.slice(0, 2).map((o) => (
            <div key={o._id} className={row}>
              <Title to="/user/my-orders">{o.books?.[0]?.bookTitle ?? "অর্ডার"}</Title>
              <span className="flex-shrink-0 text-base text-stone-600">{orderStatusLabel(o.orderStatus)}</span>
            </div>
          ))}
          <div className={row}>
            <Title to="/user/my-orders">{coming.length ? "সব অর্ডার" : "আমার অর্ডার"}</Title>
            <span className="text-base text-stone-600">{orders.length ? `${bnNumber(orders.length)}টা` : "এখনো নেই"}</span>
          </div>
          <div className={row}>
            <Title to="/user/my-products">বিক্রির জন্য আছে</Title>
            <span className="text-base text-stone-600">{live ? `${bnNumber(live)}টা বই` : "কিছু নেই"}</span>
          </div>
          {sales.length > 0 && (
            <div className={row}>
              <Title to="/user/sales">মোট বিক্রি</Title>
              <span className="text-base text-stone-600">{taka(sales.reduce((n, s) => n + (s.itemsTotal ?? 0), 0))}</span>
            </div>
          )}
        </>
      )}
    </Card>
  );
};

const skippedBefore = () => {
  try {
    return localStorage.getItem(SKIP_KEY) === "1";
  } catch {
    return false;
  }
};

const UserDashboard = () => {
  const { email, name } = useAppSelector(selectCurrentUser) as TUser;
  const { data, isLoading, isError, refetch } = useGetBoardQuery();
  const [params, setParams] = useSearchParams();
  const [skipped, setSkipped] = useState(skippedBefore);
  const show = params.get("show");
  const open = (view: string) => {
    setParams({ show: view });
    window.scrollTo(0, 0);
  };
  const close = () => {
    setParams({}, { replace: true });
    window.scrollTo(0, 0);
  };
  const board = data?.data;

  if (board && (show === "study" || (!board.ready && !skipped && !show))) {
    return (
      <StudyForm
        study={board.study}
        first={!board.ready && show !== "study"}
        onDone={close}
        onSkip={() => {
          if (show === "study") return close();
          try {
            localStorage.setItem(SKIP_KEY, "1");
          } catch {
            // Private mode: they are asked again next time.
          }
          setSkipped(true);
          window.scrollTo(0, 0);
        }}
      />
    );
  }
  if (board && show === "exams") return <ExamsForm board={board} onBack={close} />;
  if (board && show === "alerts") return <AlertsForm board={board} email={email} onBack={close} />;

  const more = board?.study.interests.filter((i) => i !== "job" && MORE[i]) ?? [];
  return (
    <>
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words font-display text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">হ্যালো, {name?.split(" ")[0] || "বন্ধু"}</h1>
          {board?.ready && (
            <p className="flex flex-wrap items-center gap-x-3 text-lg text-stone-600">
              {studyLine(board)}
              <button type="button" onClick={() => open("study")} className={textLink}>
                বদলাও
              </button>
            </p>
          )}
        </div>
        {board && (
          <button type="button" onClick={() => open("alerts")} className={`${btn.secondary} self-start sm:self-auto`}>
            <BellRing size={18} aria-hidden="true" /> কখন জানাব ঠিক করো
          </button>
        )}
      </header>

      {isLoading && <div className="mb-6 h-40 animate-pulse rounded-2xl bg-stone-200 motion-reduce:animate-none" aria-busy="true" aria-label="লোড হচ্ছে" />}
      {isError && !board && (
        <div className="mb-6 rounded-2xl border border-stone-200 bg-white">
          <ErrorState onRetry={refetch} />
        </div>
      )}
      {board && !board.ready && <Prompt title="তুমি কী পড়ো?" desc="বলে দিলে তোমার পরীক্ষা, নোটিশ আর চাকরির খবর এখানে দেখাব।" button="বলে দাও" onClick={() => open("study")} />}
      {board && (board.ready || board.exams.length > 0) && <NextExam board={board} onEdit={() => open("exams")} />}

      {/* One list on phones, in the order above; two columns on wide screens. */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="contents min-w-0 gap-6 lg:grid">
          {board && board.exams.length > 0 && (
            <Card
              title="তোমার পরীক্ষা"
              order="order-1"
              action={
                <button type="button" onClick={() => open("exams")} className={textLink}>
                  সব দেখো
                </button>
              }
            >
              {board.exams.slice(0, 4).map((e) => (
                <div key={`${e.date}-${e.title}`} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <DateMark iso={e.date} />
                  <div className="min-w-0 flex-1">
                    <Title to={e.link}>{e.title}</Title>
                    <p className="text-base text-stone-600">
                      {e.link && `কোড ${e.code}, `}
                      <span className="font-semibold text-stone-700">{untilExam(e.date)}</span>
                    </p>
                  </div>
                </div>
              ))}
            </Card>
          )}
          {board?.ready && (
            <Card
              title="তোমার নোটিশ"
              order="order-3"
              action={
                <Link to="/notices" className={textLink}>
                  সব নোটিশ
                </Link>
              }
            >
              {!board.notices.length && <Empty>এখন তোমার জন্য আলাদা কোনো নোটিশ নেই। এলে এখানে দেখাব।</Empty>}
              {board.notices.map((n) => (
                <div key={n._id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <DateMark iso={n.noticeDate} />
                  <div className="min-w-0 flex-1">
                    <Title to={n.url}>{n.title}</Title>
                    <p className="text-base text-stone-600">{n.sourceName}</p>
                  </div>
                </div>
              ))}
            </Card>
          )}
          <Trade />
        </div>

        <div className="contents min-w-0 gap-6 lg:grid">
          {board && (board.ready || board.deadlines.length > 0) && (
            <Card
              title="আবেদনের শেষ তারিখ"
              order="order-2"
              sub={board.study.interests.includes("job") && board.education ? `চাকরি: ${CAN_APPLY[board.education]}` : undefined}
              action={
                <Link to={board.education ? `/jobs?education=${board.education}` : "/jobs"} className={textLink}>
                  সব চাকরি
                </Link>
              }
            >
              {!board.deadlines.length && (
                <Empty>{board.study.interests.includes("job") ? "এখন তোমার জন্য কোনো সার্কুলার নেই। নতুন এলে এখানে দেখাব।" : "কোনো চাকরির সার্কুলার সেভ করলে তার শেষ তারিখ এখানে থাকবে।"}</Empty>
              )}
              {board.deadlines.map((d) => {
                const left = daysLeft(d.date);
                return (
                  <div key={d.id ?? d.title} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <DateMark iso={d.date} />
                    <div className="min-w-0 flex-1">
                      <Title to={d.link}>{d.title}</Title>
                      <p className="break-words text-base text-stone-600">{d.detail}</p>
                      <p className={`text-base font-semibold ${left <= 4 ? "text-red-700" : "text-stone-700"}`}>{left <= 0 ? "আজই শেষ দিন" : `আর ${bnNumber(left)} দিন`}</p>
                    </div>
                    {d.id && <SaveButton id={d.id} name={d.title} iconOnly className={btn.icon} />}
                  </div>
                );
              })}
            </Card>
          )}

          {board && (more.length > 0 || board.study.department) && (
            <Card title="আরও দেখো" order="order-5">
              {board.study.department && (
                <div className="px-4 py-3 sm:px-5">
                  <Title to={`/courses/${board.study.department}${board.study.year ? `?year=${board.study.year}` : ""}`}>তোমার বিষয়ের সিলেবাস</Title>
                </div>
              )}
              {more.map((i) => (
                <div key={i} className="px-4 py-3 sm:px-5">
                  <Title to={MORE[i].to}>{MORE[i].label}</Title>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>
    </>
  );
};

export default UserDashboard;
