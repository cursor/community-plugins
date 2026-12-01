import { COMPONENT_TYPES } from "@directories/plugins/types";
import { z } from "zod";

// What someone has entered in the submit form, kept across a reload.
//
// When the site is updated while the form is open, the form has to reload
// before it can post again (see lib/stale-page.ts). It saves a draft first
// and takes it back once the new page is showing.
//
// The page that saves a draft and the page that reads it are different
// versions of the site, so this is a format between versions: change what it
// holds and the `version` number together. A draft the reading page does not
// understand is dropped, and the form starts empty.

const KEY = "plugin-form-draft";
// Long enough for a reload, short enough that a draft from an earlier visit
// does not turn up in a later one.
const MAX_AGE_MS = 5 * 60 * 1000;

const optionalText = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined);

const componentSchema = z.object({
  id: z.string(),
  type: z.enum(COMPONENT_TYPES),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  content: z.string(),
});

const draftSchema = z.object({
  version: z.literal(1),
  savedAt: z.number(),
  /** The step that failed. The new page takes it up again. */
  failedStep: z.enum(["scan", "publish"]),
  mode: z.enum(["auto", "manual"]),
  url: z.string(),
  /** What the scan found about the repository; null before a scan. */
  scanned: z
    .object({
      name: z.string(),
      description: z.string(),
      logo: optionalText,
      homepage: optionalText,
      repository: z.string(),
      keywords: z.array(z.string()),
      author_name: optionalText,
    })
    .nullable(),
  editedName: z.string(),
  editedDescription: z.string(),
  editedComponents: z.array(componentSchema),
  autoLogo: z.string().nullable(),
  manualName: z.string(),
  manualDescription: z.string(),
  manualLogo: z.string().nullable(),
  manualRepository: z.string(),
  manualHomepage: z.string(),
  manualKeywords: z.string(),
  manualComponents: z.array(componentSchema),
});

export type PluginFormDraft = z.infer<typeof draftSchema>;

/** Saves the draft. Returns false when the browser would not store it. */
export function savePluginFormDraft(
  fields: Omit<PluginFormDraft, "version" | "savedAt">,
): boolean {
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ ...fields, version: 1, savedAt: Date.now() }),
    );
    return true;
  } catch {
    // Storage is off, or the draft is larger than it allows.
    return false;
  }
}

/** The saved draft, if there is a recent one. It is handed out once. */
export function takePluginFormDraft(): PluginFormDraft | null {
  try {
    const stored = sessionStorage.getItem(KEY);
    if (!stored) return null;
    sessionStorage.removeItem(KEY);

    const draft = draftSchema.safeParse(JSON.parse(stored));
    if (!draft.success) return null;
    if (Date.now() - draft.data.savedAt > MAX_AGE_MS) return null;
    return draft.data;
  } catch {
    return null;
  }
}
