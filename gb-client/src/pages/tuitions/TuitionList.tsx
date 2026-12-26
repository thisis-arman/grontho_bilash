import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { errorMessage, Modal } from "../../components/dashboard/ui";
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
    <li>
      <Link to={`/tuitions/${post._id}`} className={`group block rounded-lg py-5 ${focus}`}>
        <span className="block break-words text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{postTitle(post)}</span>
        <span className="mt-1 block text-stone-600">
          {near && <strong className="font-semibold text-emerald-700">{near}: </strong>}
          {placeText(post)}
        </span>
        <span className="mt-2 block text-xl font-bold text-stone-900">{payText(post.pay)}</span>
        <span className="mt-1 flex flex-wrap gap-x-5 text-stone-600">
          <span>{scheduleText(post)}</span>
          {post.tutorPreference !== "any" && <span className="font-semibold text-stone-800">{post.tutorPreference === "female" ? "নারী টিউটর চাই" : "পুরুষ টিউটর চাই"}</span>}
          {post.publishedAt && <span className="text-stone-500">{dayLabel(dayKey(new Date(post.publishedAt)))}</span>}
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
      toast.success(`${tutor.name} তোমার পোস্টটা দেখতে পাবে।`);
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
          <p className="mb-4 leading-relaxed text-stone-700">টিউটর ডাকতে তোমার একটা চালু পোস্ট লাগবে। পোস্ট দিলে আমরা দেখে চালু করব, তারপর এখান থেকে ডাকতে পারবে।</p>
          <Link to="/tuitions/new" className={primary}>
            পোস্ট দাও
          </Link>
        </>
      )}
    </Modal>
  );
};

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
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-bold text-stone-900 sm:text-5xl">টিউশনি</h1>
            <p className="mt-3 text-lg leading-relaxed text-stone-600">বাসার কাছে টিউশনি খুঁজে নাও। টিউটর লাগলে পোস্ট করো। কোনো ফি নেই।</p>
          </div>
          <Link to="/tuitions/new" className={primary}>
            টিউটর লাগবে? পোস্ট করো
          </Link>
        </div>

        <div className="mb-6 mt-8 flex gap-6 border-b border-stone-200">
          {[
            { value: "", label: "টিউশনি খুঁজো" },
            { value: "tutors", label: "টিউটর খুঁজো" },
          ].map((tab) => {
            const active = tutors === (tab.value === "tutors");
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => go({ view: tab.value })}
                className={`-mb-px min-h-11 border-b-2 text-base font-semibold ${focus} ${
                  active ? "border-amber-400 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <MyAreaBar hint={tutors ? "কাছের টিউটর আগে দেখাব।" : "কাছের টিউশনি আগে দেখাব।"} action="কাছেরগুলো দেখাও" />

        <div className="flex flex-wrap gap-2" role="group" aria-label="কোন শ্রেণি">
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
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <select aria-label="কোন বিষয়" value={subject} onChange={(e) => go({ subject: e.target.value })} className={control}>
            <option value="">যেকোনো বিষয়</option>
            {TUITION_SUBJECTS.map((s) => (
              <option key={s.value} value={s.value}>{s.bn}</option>
            ))}
          </select>
          <select aria-label="কোন টিউটর" value={tutor} onChange={(e) => go({ tutor: e.target.value })} className={control}>
            <option value="">{tutors ? "নারী বা পুরুষ" : "নারী ও পুরুষ টিউটর"}</option>
            {TUTOR_PREFERENCES.slice(1).map((t) => (
              <option key={t.value} value={t.value}>{tutors ? `${t.bn} টিউটর` : `${t.bn} টিউটরের জন্য`}</option>
            ))}
          </select>
          {home && !online && (
            <select aria-label="কত দূরে" value={within} onChange={(e) => go({ within: e.target.value })} className={`${control} col-span-2 sm:col-span-1`}>
              <option value="">সব জায়গা, কাছের আগে</option>
              {home.upazila && <option value="upazila">শুধু আমার উপজেলা</option>}
              <option value="district">শুধু আমার জেলা</option>
            </select>
          )}
        </div>

        <div className={`mt-6 transition-opacity ${isFetching && !isLoading ? "opacity-50" : ""}`} aria-live="polite" aria-busy={isFetching}>
          {isLoading ? (
            <div className="space-y-4">
              {[0, 1, 2].map((n) => (
                <div key={n} className="h-28 animate-pulse rounded-lg bg-stone-100 motion-reduce:animate-none" />
              ))}
            </div>
          ) : isError ? (
            <div>
              <p className="text-lg text-stone-700">লোড করা গেল না।</p>
              <button type="button" onClick={refetch} className={`${chip(true)} mt-4`}>আবার চেষ্টা করো</button>
            </div>
          ) : empty ? (
            <div className="border-t border-stone-200 pt-6">
              <p className="text-lg text-stone-700">
                {narrowed ? "এমন কিছু এখন নেই।" : tutors ? "তালিকায় এখনো কোনো টিউটর নেই।" : "এখন কোনো চালু টিউশনি নেই।"}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {narrowed && (
                  <button type="button" onClick={() => setParams(tutors ? { view: "tutors" } : {}, { replace: true })} className={secondary}>সব দেখো</button>
                )}
                {!narrowed && <Link to="/user/tutor-profile" className={secondary}>টিউটর প্রোফাইল বানাও</Link>}
              </div>
            </div>
          ) : tutors ? (
            <ul className="divide-y divide-stone-200 border-t border-stone-200">
              {people.map((t) => (
                <li key={t._id} className="py-5">
                  <h2 className="text-lg font-semibold text-stone-900">{t.name}</h2>
                  <TutorFacts tutor={t} />
                  {closeness(t.area, home) && <p className="mt-1 font-semibold text-emerald-700">{closeness(t.area, home)}, {areaName(t.area)}</p>}
                  <button
                    type="button"
                    onClick={() => (token ? setInviting(t) : navigate("/login", { state: { from: location.pathname + location.search } }))}
                    className={`${secondary} mt-3 !min-h-11`}
                  >
                    আমার পোস্টে ডাকো
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-stone-200 border-t border-stone-200">
              {posts.map((p) => (
                <PostRow key={p._id} post={p} home={home} />
              ))}
            </ul>
          )}
        </div>

        {meta && meta.totalPages > 1 && (
          <nav aria-label="পাতা" className="mt-8 flex items-center justify-between gap-3">
            <button type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })} className={`${chip(false)} disabled:opacity-40`}>আগের পাতা</button>
            <span className="text-stone-600">{bnNumber(page)} / {bnNumber(meta.totalPages)}</span>
            <button type="button" disabled={page >= meta.totalPages} onClick={() => go({ page: String(page + 1) })} className={`${chip(false)} disabled:opacity-40`}>পরের পাতা</button>
          </nav>
        )}

        <p className="mt-12 text-sm leading-relaxed text-stone-600">
          পোস্ট আমরা দেখে তারপর চালু করি, কিন্তু কারও পরিচয় যাচাই করি না। প্রথম দেখা পরিবারের কারও সামনে বা খোলা জায়গায় করো। কাউকে আগে টাকা দিও না।
        </p>
      </div>
      {inviting && <InviteModal tutor={inviting} onClose={() => setInviting(null)} />}
    </div>
  );
};

export default TuitionList;
