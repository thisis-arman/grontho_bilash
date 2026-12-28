export const asciiDigits = (value: string) => value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

// Text everyone can read must not carry a phone number, email or link: people
// deal through the site, where numbers are only shared when they have to be.
export const noContact = (value: string) => {
  const digits = asciiDigits(value);
  return !/(\d[\s().+-]*){9,}/.test(digits) && !/@|https?:|www\.|\.(com|me|net|org|bd)\b/i.test(value);
};
export const CONTACT_MESSAGE = "এখানে ফোন নম্বর, ইমেইল বা লিংক লেখা যাবে না।";
