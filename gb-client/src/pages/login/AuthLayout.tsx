import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ShieldCheck, Truck } from "lucide-react";
import ThemeToggle from "../../theme/ThemeToggle";

const LOGO = "/logo-96.png";

const points = [
  { icon: BookOpen, text: "কম দামে পুরনো বই কেনো" },
  { icon: Truck, text: "সারা দেশে ডেলিভারি, ক্যাশ অন ডেলিভারিও আছে" },
  { icon: ShieldCheck, text: "নিজের বই পোস্ট করতে টাকা লাগে না" },
];

export const authInput =
  "block w-full rounded-xl min-h-12 border border-stone-300 bg-white px-3.5 py-3 text-base text-stone-900 placeholder:text-stone-500 transition-colors focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200 disabled:bg-stone-50 disabled:text-stone-500";

export const authLabel = "mb-1.5 block text-base font-semibold text-stone-700";

export const authButton =
  "inline-flex w-full items-center justify-center gap-2 min-h-12 rounded-xl bg-amber-400 px-5 py-3 text-base font-bold text-stone-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60";

export const authLink = "inline-flex min-h-11 items-center font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4";

export const FormError = ({ message }: { message?: string }) =>
  message ? (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-base text-red-700">
      {message}
    </p>
  ) : null;

// Shared frame for login, sign-up and password reset: a dark brand panel on
// large screens and a single focused form everywhere else.
const AuthLayout = ({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) => (
  <div className="flex min-h-screen bg-stone-50 font-sans">
    <aside className="scheme-fixed relative hidden w-[44%] max-w-xl flex-col justify-between overflow-hidden bg-stone-950 p-12 text-white lg:flex">
      <Link to="/" className="relative flex min-h-11 items-center gap-2.5">
        <img src={LOGO} alt="" className="h-9 w-9 object-contain" />
        <span className="font-display text-xl font-bold">
          গ্রন্থ<span className="text-amber-400">বিলাস</span>
        </span>
      </Link>

      <div className="relative">
        <p className="font-display text-4xl font-extrabold leading-tight">সিনিয়রের পুরনো বই, তোমার নতুন সেমিস্টার।</p>
        <ul className="mt-10 space-y-4">
          {points.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-stone-300">
              <Icon size={20} aria-hidden="true" className="flex-shrink-0 text-amber-400" />
              {text}
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-base text-stone-500">© {new Date().getFullYear()} Grontho Bilash</p>
    </aside>

    <main className="flex flex-1 flex-col">
      <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:justify-end">
        <Link to="/" className="flex min-h-11 items-center gap-2 lg:hidden">
          <img src={LOGO} alt="" className="h-8 w-8 object-contain" />
          <span className="font-display text-lg font-bold text-stone-900">
            গ্রন্থ<span className="text-amber-500">বিলাস</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle className="text-stone-500 hover:bg-stone-200 hover:text-stone-900" />
          <Link to="/" className="inline-flex min-h-11 items-center text-base font-semibold text-stone-700 hover:underline">
            হোমে যাও
          </Link>
        </div>
      </div>

      <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-4 sm:items-center sm:px-8">
        <div className="w-full max-w-md">
          <h1 className="font-display text-3xl font-bold text-stone-900">{title}</h1>
          {subtitle && <p className="mt-2 text-base leading-relaxed text-stone-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-base text-stone-600">{footer}</div>}
        </div>
      </div>
    </main>
  </div>
);

export default AuthLayout;
