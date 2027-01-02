// The "Web client" ID from Google Cloud, for "Continue with Google". It is
// public by design. The server checks sign-ins against the same ID
// (GOOGLE_CLIENT_ID). While it is empty the button is not shown.
export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
