"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  USER_SLUG_PATTERN,
  userCacheTag,
  userProfilePath,
} from "@/lib/user-slug";
import { createClient } from "@/utils/supabase/admin-client";
import { ActionError, authActionClient } from "./safe-action";

const slugSchema = z
  .string()
  .trim()
  .regex(
    USER_SLUG_PATTERN,
    "Username can only use letters, numbers, hyphens, underscores, or dots (no spaces).",
  );

export const editProfileAction = authActionClient
  .metadata({
    actionName: "edit-profile",
  })
  .schema(
    z.object({
      name: z.string(),
      slug: slugSchema.nullable(),
      status: z.string().nullable(),
      bio: z.string().nullable(),
      work: z.string().nullable(),
      website: z.string().nullable(),
      social_x_link: z.string().nullable(),
      is_public: z.boolean(),
    }),
  )
  .action(
    async ({
      parsedInput: {
        name,
        slug,
        status,
        bio,
        work,
        website,
        social_x_link,
        is_public,
      },
      ctx: { userId },
    }) => {
      const supabase = await createClient();

      const { data: current } = await supabase
        .from("users")
        .select("slug")
        .eq("id", userId)
        .maybeSingle();

      const { data, error } = await supabase
        .from("users")
        .update({
          name,
          status,
          slug: slug ?? undefined,
          bio,
          work,
          website,
          social_x_link,
          public: is_public,
        })
        .eq("id", userId)
        .select("id, slug")
        .single();

      if (error) {
        if (error.code === "23505") {
          throw new ActionError(
            "That username is already taken. Please choose another.",
          );
        }
        throw new ActionError(error.message);
      }

      updateTag("users");
      if (current?.slug) {
        updateTag(userCacheTag(current.slug));
      }
      if (data.slug && data.slug !== current?.slug) {
        updateTag(userCacheTag(data.slug));
      }

      redirect(userProfilePath(data.slug));
    },
  );
