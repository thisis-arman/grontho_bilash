import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { errorMessage, Modal } from "../../components/dashboard/ui";
import { chipRow, container, pageTitle, sectionTitle } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { useCurrentToken } from "../../redux/features/auth/authSlice";
import {
  CLASS_GROUPS,
  Tutor,
  TuitionPost,
  TUITION_SUBJECTS,
  TUTOR_PREFERENCES,
  useGetMyTuitionsQuery,
  useGetTuitionsQuery,
  useGetTutorsQuery,
  useInviteTutorMutation,
} from "../../redux/features/tuition/tuitionApi";
import { useAppSelector } from "../../redux/hooks";
import { Area, useMyArea } from "../../utils/area";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import MyAreaBar from "../books/MyAreaBar";
import { dayKey, dayLabel } from "../notices/noticeDates";
import { areaName, chip, control, focus, payText, placeText, postTitle, primary, scheduleText, secondary, TutorFacts } from "./parts";

const closeness = (area: Area | null, home: Area | null) =>
  !area || !home || area.district !== home.district ? "" : area.upazila && area.upazila === home.upazila ? "তোমার উপজেলায়" : "তোমার জেলায়";

const PostRow = ({ post, home }: { post: TuitionPost; home: Area | null }) => {
  const near = closeness(post.area, home);
  return (
    <li className="border-t border-stone-200">
      <Link to={`/tuitions/${post._id}`} className={`group block rounded py-5 sm:flex sm:items-start sm:gap-6 ${focus}`}>
        <span className="block min-w-0 flex-1">
          <span className="block break-words text-xl font-bold leading-snug text-stone-900 group-hover:underline">{postTitle(post)}</span>
          <span className="mt-1 block text-base text-stone-700">
            {near && <strong className="font-semibold text-emerald-700">{near}: </strong>}
            {placeText(post)}
          </span>
          <span className="flex flex-wrap gap-x-4 text-base text-stone-600">
            <span>{scheduleText(post)}</span>
            {post.tutorPreference !== "any" && <span className="font-semibold text-stone-900">{post.tutorPreference === "female" ? "নারী টিউটর লাগবে" : "পুরুষ টিউটর লাগবে"}</span>}
          </span>
        </span>
        <span className="mt-2 block flex-shrink-0 sm:mt-0 sm:text-right">
          <span className="block text-xl font-bold text-stone-900">{payText(post.pay)}</span>
          {post.publishedAt && <span className="block text-base text-stone-600">{dayLabel(dayKey(new Date(post.publishedAt)))}</span>}
        </span>
      </Link>
    </li>
  );
};

// A parent asks a listed tutor to apply to one of their own live posts.
const InviteModal = ({ tutor, onClose }: { tutor: Tutor; onClose: () => void }) => {
  const { data, isLoading } = useGetMyTuitionsQuery();
  const [invite, { isLoading: sending }] = useInviteTutorMutation();
  const posts = (data?.data ?? []).filter((p) => p.open);
  const send = async (id: string) => {
    try {
      await invite({ id, tutorId: tutor._id }).unwrap();
      toast.success(`${tutor.name} তোমার পোস্টটা দেখবে।`);
      onClose();
    } catch (error) {
      toast.error(errorMessage(error, "পাঠানো গেল না"));
    }
  };
  return (
    <Modal open onClose={onClose} title={`${tutor.name}-কে ডাকো`}>
      {isLoading ? (
        <p className="text-stone-600">একটু দাঁড়াও...</p>
      ) : posts.length ? (
        <>
          <p className="mb-3 text-stone-700">কোন পোস্টে আবেদন করতে বলবে?</p>
          <ul className="space-y-2">
            {posts.map((p) => (
              <li key={p._id}>
                <button type="button" disabled={sending} onClick={() => send(p._id)} className={`${secondary} w-full !justify-start py-2 text-left`}>
                  {postTitle(p)}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="mb-4 leading-relaxed text-stone-700">আগে একটা পোস্ট দাও। আমরা দেখে চালু করলে এখান থেকে টিউটর ডাকতে পারবে।</p>
          <Link to="/tuitions/new" className={primary}>
            পোস্ট দাও
          </Link>
        </>
      )}
    </Modal>
  );
};

// Both sides of a tuition, in the order things really happen.
const HOW = [
  {
    title: "টিউশনি লাগলে",
    steps: ["টিউটর প্রোফাইল বানাও। একবার বানালেই হবে।", "পছন্দের টিউশনিতে আবেদন করো।", "তোমাকে বেছে নিলে দুজনেই নম্বর পাবে। “আমার টিউশনি”-তে দেখে নিও।"],
    to: "/user/tutor-profile",
    action: "টিউটর প্রোফাইল বানাও",
  },
  {
    title: "টিউটর লাগলে",
    steps: ["কোন ক্লাস, কোন সাবজেক্ট, বেতন কত, লিখে পোস্ট দাও।", "আমরা দেখে পোস্ট চালু করব।", "যারা আবেদন করবে, তাদের মধ্যে একজনকে বেছে নাও।"],
    to: "/tuitions/new",
    action: "টিউটর চেয়ে পোস্ট দাও",
  },
];

const TuitionList = () => {
  const [params, setParams] = useSearchParams();
  const tutors = params.get("view") === "tutors";
  const group = CLASS_GROUPS.find((g) => g.value === params.get("group"))?.value ?? "";
  const subject = TUITION_SUBJECTS.find((s) => s.value === params.get("subject"))?.value ?? "";
  const tutor = params.get("tutor") === "female" || params.get("tutor") === "male" ? (params.get("tutor") as string) : "";
  const online = params.get("online") === "1";
  const home = useMyArea();
  const within = home && !online ? params.get("within") ?? "" : "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [inviting, setInviting] = useState<Tutor | null>(null);
  const token = useAppSelector(useCurrentToken);
  const navigate = useNavigate();
  const location = useLocation();

  usePageMeta(...staticMeta("/tuitions"));

  const query = { group, subject, tutor, online: online ? "1" : "", within, district: home?.district, upazila: home?.upazila, page };
  const postList = useGetTuitionsQuery(query, { skip: tutors });
  const tutorList = useGetTutorsQuery(query, { skip: !tutors });
  const { isLoading, isFetching, isError, refetch } = tutors ? tutorList : postList;
  const posts = postList.data?.data.data ?? [];
  const people = tutorList.data?.data.data ?? [];
  const meta = (tutors ? tutorList : postList).data?.data.meta;
  const empty = tutors ? people.length === 0 : posts.length === 0;
  const narrowed = !!(group || subject || tutor || online || within);

  const go = (next: Record<string, string>) => {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.delete("page");
        for (const [key, value] of Object.entries(next)) {
          if (value) p.set(key, value);
          else p.delete(key);
        }
        return p;
      },
      { replace: !next.page }
    );
    if (next.page) window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <h1 className={pageTitle}>টিউশনি</h1>
        <p className="mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">বাসার কাছে টিউশনি খুঁজে নাও, বা টিউটর চেয়ে পোস্ট দাও। কোনো টাকা লাগে না।</p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="কী খুঁজছ" className="flex gap-2">
            {[
              { value: "", label: "টিউশনি খুঁজছি" },
              { value: "tutors", label: "টিউটর খুঁজছি" },
            ].map((tab) => {
              const active = tutors === (tab.value === "tutors");
              return (
                <button key={tab.value} type="button" aria-pressed={active} onClick={() => go({ view: tab.value })} className={chip(active)}>
                  {tab.label}
                </button>
              );
            })}
          </div>
          <Link to="/tuitions/new" className={`${secondary} w-full sm:w-auto`}>
            টিউটর চেয়ে পোস্ট দাও
          </Link>
        </div>

        <div className="mt-6 gap-x-12 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
          <div className="lg:sticky lg:top-24">
            <MyAreaBar hint={tutors ? "কাছের টিউটর আগে দেখাব।" : "কাছের টিউশনি আগে দেখাব।"} action="কাছেরগুলো দেখাও" />

            <h2 className="text-lg font-bold text-stone-900">কোন ক্লাস?</h2>
            <div className={`${chipRow} mt-1`} role="group" aria-label="কোন ক্লাস?">
              <button type="button" aria-pressed={!group && !online} onClick={() => go({ group: "", online: "" })} className={chip(!group && !online)}>
                সব
              </button>
              {CLASS_GROUPS.map((g) => (
                <button key={g.value} type="button" aria-pressed={group === g.value} onClick={() => go({ group: group === g.value ? "" : g.value })} className={chip(group === g.value)}>
                  {g.bn}
                </button>
              ))}
              <button type="button" aria-pressed={online} onClick={() => go({ online: online ? "" : "1" })} className={chip(online)}>
                অনলাইন
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-1">
              <select aria-label="কোন সাবজেক্ট" value={subject} onChange={(e) => go({ subject: e.target.value })} className={control}>
                <option value="">যেকোনো সাবজেক্ট</option>
                {TUITION_SUBJECTS.map((s) => (
                  <option key={s.value} value={s.value}>{s.bn}</option>
                ))}
              </select>
              <select aria-label="কোন টিউটর" value={tutor} onChange={(e) => go({ tutor: e.target.value })} className={control}>
                <option value="">নারী বা পুরুষ</option>
                {TUTOR_PREFERENCES.slice(1).map((t) => (
                  <option key={t.value} value={t.value}>{tutors ? `${t.bn} টিউটর` : `${t.bn} টিউটরের জন্য`}</option>
                ))}
              </select>
              {home && !online && (
                <select aria-label="কত দূরে" value={within} onChange={(e) => go({ within: e.target.value })} className={`${control} col-span-2 lg:col-span-1`}>
                  <option value="">সব জায়গা, কাছের আগে</option>
                  {home.upazila && <option value="upazila">শুধু আমার উপজেলা</option>}
                  <option value="district">শুধু আমার জেলা</option>
                </select>
              )}
            </div>
          </div>

          <div className={`mt-6 min-w-0 transition-opacity lg:mt-0 ${isFetching && !isLoading ? "opacity-50" : ""}`} aria-live="polite" aria-busy={isFetching}>
          {isLoading ? (
            <div className="space-y-4">
              {[0, 1, 2].map((n) => (
                <div key={n} className="h-28 rounded-2xl bg-stone-200" />
              ))}
            </div>
          ) : isError ? (
            <div>
              <p className="text-lg text-stone-700">লোড হলো না। নেট ঠিক আছে তো?</p>
              <button type="button" onClick={refetch} className={`${primary} mt-4`}>আবার চেষ্টা করো</button>
            </div>
          ) : empty ? (
            <div>
              <p className="font-display text-2xl font-bold text-stone-900">
                {narrowed ? tutors ? "এমন টিউটর এখন নেই" : "এমন টিউশনি এখন নেই" : tutors ? "এখনো কোনো টিউটর নাম দেয়নি" : "আপাতত কোনো টিউশনি নেই"}
              </p>
              <p className="mt-1 text-lg text-stone-600">
                {tutors ? "টিউটর চেয়ে পোস্ট দিয়ে রাখো, টিউটররাই আবেদন করবে।" : narrowed ? "অন্য ক্লাস বা এলাকা দিয়ে দেখো।" : "প্রোফাইল বানিয়ে রাখো, টিউটর খুঁজলে তোমাকে ডাকতে পারবে।"}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {narrowed && (
                  <button type="button" onClick={() => setParams(tutors ? { view: "tutors" } : {}, { replace: true })} className={secondary}>সব দেখো</button>
                )}
                {tutors ? <Link to="/tuitions/new" className={primary}>পোস্ট দাও</Link> : <Link to="/user/tutor-profile" className={primary}>টিউটর প্রোফাইল বানাও</Link>}
              </div>
            </div>
          ) : tutors ? (
            <ul>
              {people.map((t) => (
                <li key={t._id} className="border-t border-stone-200 py-5">
                  <h2 className="break-words text-xl font-bold text-stone-900">{t.name}</h2>
                  <TutorFacts tutor={t} />
                  {closeness(t.area, home) && <p className="mt-1 font-semibold text-emerald-700">{closeness(t.area, home)}, {areaName(t.area)}</p>}
                  <button
                    type="button"
                    onClick={() => (token ? setInviting(t) : navigate("/login", { state: { from: location.pathname + location.search } }))}
                    className={`${secondary} mt-3`}
                  >
                    আমার পোস্টে ডাকো
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul>
              {posts.map((p) => (
                <PostRow key={p._id} post={p} home={home} />
              ))}
            </ul>
          )}

        {meta && meta.totalPages > 1 && (
          <nav aria-label="পাতা" className="mt-8 flex items-center justify-between gap-3">
            <button type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })} className={secondary}>আগের পাতা</button>
            <span className="text-stone-600">{bnNumber(page)} / {bnNumber(meta.totalPages)}</span>
            <button type="button" disabled={page >= meta.totalPages} onClick={() => go({ page: String(page + 1) })} className={secondary}>পরের পাতা</button>
          </nav>
        )}

          </div>
        </div>

        <div className="mt-14 grid gap-x-12 gap-y-10 border-t border-stone-200 pt-8 md:grid-cols-2">
          {HOW.map((h) => (
            <section key={h.to}>
              <h2 className={sectionTitle}>{h.title}</h2>
              <ol className="mt-3 list-decimal space-y-1.5 pl-6 text-lg leading-relaxed text-stone-700">
                {h.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <Link to={h.to} className={`${secondary} mt-4`}>{h.action}</Link>
            </section>
          ))}
        </div>

        <section className="mt-10 border-t border-stone-200 pt-8">
          <h2 className={sectionTitle}>যাওয়ার আগে</h2>
          <p className="mt-2 max-w-3xl text-lg leading-relaxed text-stone-700">
            আমরা পোস্ট দেখে চালু করি, কিন্তু কে আসলে কে, সেটা যাচাই করি না। তাই প্রথম দিন বাসার কাউকে সাথে রেখো, বা খোলা জায়গায় দেখা করো। কাউকে আগে টাকা দিও না।
          </p>
        </section>
      </div>
      {inviting && <InviteModal tutor={inviting} onClose={() => setInviting(null)} />}
    </div>
  );
};

export default TuitionList;
