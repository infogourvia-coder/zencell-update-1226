export type PcdState = {
  slug: string;
  name: string;
};

export const PCD_STATES: PcdState[] = [
  { slug: "andhra-pradesh", name: "Andhra Pradesh" },
  { slug: "assam", name: "Assam" },
  { slug: "bihar", name: "Bihar" },
  { slug: "chandigarh", name: "Chandigarh" },
  { slug: "chhattisgarh", name: "Chhattisgarh" },
  { slug: "delhi", name: "Delhi" },
  { slug: "goa", name: "Goa" },
  { slug: "gujarat", name: "Gujarat" },
  { slug: "haryana", name: "Haryana" },
  { slug: "himachal-pradesh", name: "Himachal Pradesh" },
  { slug: "jammu-and-kashmir", name: "Jammu and Kashmir" },
  { slug: "jharkhand", name: "Jharkhand" },
  { slug: "karnataka", name: "Karnataka" },
  { slug: "kerala", name: "Kerala" },
  { slug: "madhya-pradesh", name: "Madhya Pradesh" },
  { slug: "maharashtra", name: "Maharashtra" },
  { slug: "odisha", name: "Odisha" },
  { slug: "punjab", name: "Punjab" },
  { slug: "rajasthan", name: "Rajasthan" },
  { slug: "tamil-nadu", name: "Tamil Nadu" },
  { slug: "telangana", name: "Telangana" },
  { slug: "uttar-pradesh", name: "Uttar Pradesh" },
  { slug: "uttarakhand", name: "Uttarakhand" },
  { slug: "west-bengal", name: "West Bengal" },
];

const bySlug = new Map(PCD_STATES.map((s) => [s.slug, s]));

export function pcdStateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getPcdStateBySlug(slug: string): PcdState | undefined {
  return bySlug.get(slug.toLowerCase());
}

export function listPcdStates(): PcdState[] {
  return PCD_STATES;
}
