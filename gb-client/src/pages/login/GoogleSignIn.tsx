import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { GOOGLE_CLIENT_ID } from "../../config/google";
import { useGoogleLoginMutation } from "../../redux/features/auth/authApi";
import { setUser, type TUser } from "../../redux/features/auth/authSlice";
import { useAppDispatch } from "../../redux/hooks";
import { useTheme } from "../../theme/ThemeProvider";
import { verifyToken } from "../../utils/verifyToken";
import { FormError } from "./AuthLayout";
import { useReturnPath } from "./authHelpers";

interface GoogleId {
  initialize: (options: { client_id: string; callback: (r: { credential: string }) => void; ux_mode: "popup" }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SCRIPT = "https://accounts.google.com/gsi/client";
let loading: Promise<void> | undefined;
// Only the login and sign-up pages load Google's script, once.
const loadGoogle = () =>
  (loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      loading = undefined;
      reject(new Error("Google script failed"));
    };
    document.head.appendChild(script);
  }));

// Google refuses to sign people in inside the browsers of these apps.
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Messenger/i;

const GoogleSignIn = () => {
  const [googleLogin, { isLoading }] = useGoogleLoginMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const returnPath = useReturnPath();
  const { theme } = useTheme();
  const holder = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");
  const inApp = IN_APP.test(navigator.userAgent);

  const signIn = async (credential: string) => {
    setError("");
    try {
      const { data } = await googleLogin({ credential }).unwrap();
      const user = verifyToken(data.accessToken) as TUser;
      dispatch(setUser({ user, token: data.accessToken }));
      if (data.isNew) {
        // Google doesn't give a phone number, and couriers need one.
        toast.success("অ্যাকাউন্ট হয়ে গেছে! প্রোফাইলে ফোন নম্বরটা দিয়ে রাখো।", {
          duration: 10000,
          action: { label: "নম্বর দাও", onClick: () => navigate("/user/user-profile") },
        });
      } else toast.success("লগইন হয়েছে");
      navigate(returnPath(user.role), { replace: true });
    } catch (err) {
      const { status, data } = err as { status?: number | string; data?: { message?: string } };
      setError(status === "FETCH_ERROR" ? "কানেকশন পাচ্ছি না। নেট দেখে আবার চেষ্টা করো।" : data?.message || "লগইন করা যায়নি। আবার চেষ্টা করো।");
    }
  };
  // Google keeps the first callback it is given, so it calls the latest one.
  const latest = useRef(signIn);
  latest.current = signIn;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || inApp) return;
    let gone = false;
    loadGoogle()
      .then(() => {
        const id = window.google?.accounts.id;
        if (gone || !holder.current || !id) return;
        id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => latest.current(r.credential), ux_mode: "popup" });
        holder.current.replaceChildren();
        id.renderButton(holder.current, {
          type: "standard",
          theme: theme === "dark" ? "filled_black" : "outline",
          size: "large",
          shape: "rectangular",
          text: "signin_with",
          logo_alignment: "center",
          locale: "bn",
          width: Math.min(400, holder.current.clientWidth),
        });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [theme, inApp]);

  if (!GOOGLE_CLIENT_ID || failed) return null;

  return (
    <div className="mb-6">
      <FormError message={error} />
      {inApp ? (
        <p className="rounded-xl bg-stone-100 px-4 py-3 text-base leading-relaxed text-stone-700">
          Google দিয়ে লগইন করতে চাইলে পেজটা Chrome-এ খোলো। এখানে ইমেইল দিয়েও লগইন হবে।
        </p>
      ) : (
        <div
          ref={holder}
          aria-busy={isLoading}
          // Google draws its button in a light frame; this keeps night mode clean.
          style={{ colorScheme: "light" }}
          className={`flex min-h-11 justify-center ${error ? "mt-4" : ""} ${isLoading ? "pointer-events-none opacity-60" : ""}`}
        />
      )}
      {!inApp && (
        <p className="mt-3 text-center text-base leading-relaxed text-stone-600">
          প্রথমবার হলে নতুন অ্যাকাউন্ট খুলে যাবে। তাতে তুমি আমাদের{" "}
          <Link to="/terms" className="underline">নিয়ম</Link> আর{" "}
          <Link to="/privacy" className="underline">প্রাইভেসি পলিসি</Link> মেনে নিচ্ছ।
        </p>
      )}
      <div className="mt-6 flex items-center gap-4 text-base text-stone-600">
        <span aria-hidden="true" className="h-px flex-1 bg-stone-200" />
        অথবা ইমেইল দিয়ে
        <span aria-hidden="true" className="h-px flex-1 bg-stone-200" />
      </div>
    </div>
  );
};

export default GoogleSignIn;
