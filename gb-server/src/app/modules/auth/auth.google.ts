import { createPublicKey, randomBytes } from "crypto";
import httpStatus from "http-status";
import jwt from "jsonwebtoken";
import config from "../../config";
import AppError from "../../errors/AppError";
import { User } from "../user/user.model";

// "Continue with Google". The browser gets a signed ID token from Google's own
// button and sends it here; nothing in it is trusted until the signature, the
// audience (our client ID), the issuer and the expiry have been checked.
// https://developers.google.com/identity/gsi/web/guides/verify-google-id-token

const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS: [string, string] = ["https://accounts.google.com", "accounts.google.com"];

type Jwk = { kid: string; kty: string; n: string; e: string };
let keys: { list: Jwk[]; until: number } = { list: [], until: 0 };

const unavailable = () => new AppError(httpStatus.SERVICE_UNAVAILABLE, "Google দিয়ে এখন লগইন করা যাচ্ছে না। একটু পরে আবার চেষ্টা করো।");
const refused = () => new AppError(httpStatus.UNAUTHORIZED, "Google লগইন মেলেনি। আবার চেষ্টা করো।");

const loadKeys = async () => {
  try {
    const res = await fetch(CERTS_URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    const { keys: list } = (await res.json()) as { keys: Jwk[] };
    // Google changes its keys now and then and says how long these last.
    const seconds = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1] ?? 3600);
    keys = { list, until: Date.now() + seconds * 1000 };
  } catch {
    throw unavailable();
  }
};

const publicKey = async (kid?: string) => {
  if (Date.now() >= keys.until) await loadKeys();
  const jwk = keys.list.find((k) => k.kid === kid);
  if (!jwk) throw refused();
  return createPublicKey({ key: jwk, format: "jwk" }).export({ type: "spki", format: "pem" });
};

interface GoogleProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  // Set when the address belongs to a Google Workspace domain.
  hd?: string;
}

const verifyCredential = async (credential: string): Promise<GoogleProfile> => {
  if (!config.google_client_id) throw unavailable();
  const kid = jwt.decode(credential, { complete: true })?.header.kid;
  const key = await publicKey(kid);
  let profile: Partial<GoogleProfile>;
  try {
    profile = jwt.verify(credential, key, {
      algorithms: ["RS256"],
      audience: config.google_client_id,
      issuer: ISSUERS,
    }) as Partial<GoogleProfile>;
  } catch {
    throw refused();
  }
  if (!profile.sub || !profile.email || profile.email_verified !== true) throw refused();
  return profile as GoogleProfile;
};

const isDuplicate = (error: unknown) => (error as { code?: number })?.code === 11000;

// The account for a Google sign-in, made on the first visit.
export const userFromGoogle = async (credential: string) => {
  const google = await verifyCredential(credential);

  const known = await User.findOne({ googleId: google.sub });
  if (known) return { user: known, isNew: false };

  const sameEmail = await User.isUserExistsByEmail(google.email);
  if (sameEmail) {
    // Google only vouches for who owns an address today when it runs the
    // mailbox. Anything else could be someone's old address, so the password
    // is still needed there.
    const ownsMailbox = /@gmail\.com$/i.test(google.email) || !!google.hd;
    if (!ownsMailbox || sameEmail.googleId) {
      throw new AppError(httpStatus.CONFLICT, "এই ইমেইলে আগেই অ্যাকাউন্ট আছে। ইমেইল আর পাসওয়ার্ড দিয়ে লগইন করো।");
    }
    await User.updateOne({ _id: sameEmail._id }, { $set: { googleId: google.sub } });
    return { user: sameEmail, isNew: false };
  }

  try {
    const name = (google.name?.trim() || google.email.split("@")[0]).slice(0, 80);
    const user = await User.create({
      name,
      email: google.email.toLowerCase(),
      googleId: google.sub,
      // Nobody knows this one. "Forgot password" sets a real one if wanted.
      password: randomBytes(32).toString("hex"),
      hasPassword: false,
    });
    return { user, isNew: true };
  } catch (error) {
    // Two taps at once: the other one has just made the account.
    const made = isDuplicate(error) ? await User.findOne({ googleId: google.sub }) : null;
    if (!made) throw error;
    return { user: made, isNew: false };
  }
};
