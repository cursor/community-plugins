"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { editProfileAction } from "@/actions/edit-profile";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  isValidUserSlug,
  suggestAsciiUserSlug,
  USER_SLUG_PATTERN,
} from "@/lib/user-slug";

const formSchema = z.object({
  name: z
    .string()
    .min(2, {
      message: "Name must be at least 2 characters.",
    })
    .max(50, {
      message: "Name must be less than 50 characters.",
    }),
  status: z
    .string()
    .max(100, {
      message: "Status must be less than 100 characters.",
    })
    .optional(),
  bio: z
    .string()
    .max(500, {
      message: "Bio must be less than 500 characters.",
    })
    .optional(),
  work: z
    .string()
    .max(100, {
      message: "Work must be less than 100 characters.",
    })
    .optional()
    .nullable(),
  website: z
    .string()
    .url({ message: "Please enter a valid website URL." })
    .or(z.literal("")),
  social_x_link: z
    .string()
    .url({ message: "Please enter a valid X URL." })
    .or(z.literal("")),
  is_public: z.boolean().optional(),
  slug: z
    .string()
    .trim()
    .min(1, {
      message: "Username is required.",
    })
    .regex(USER_SLUG_PATTERN, {
      message:
        "Use only letters, numbers, hyphens, underscores, or dots (no spaces).",
    }),
});

type ProfileData = {
  name?: string;
  status?: string;
  bio?: string;
  work?: string;
  website?: string;
  social_x_link?: string;
  is_public?: boolean;
  slug?: string;
};

export function ProfileForm({ data }: { data: ProfileData }) {
  const { execute, isExecuting, result } = useAction(editProfileAction, {
    onNavigation: () => {
      window.dispatchEvent(new Event("viewer-updated"));
    },
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: data?.name,
      status: data?.status ?? "",
      bio: data?.bio ?? "",
      work: data?.work ?? "",
      website: data?.website ?? "",
      social_x_link: data?.social_x_link ?? "",
      is_public: data?.is_public ?? true,
      slug: data?.slug,
    },
  });

  const watchedSlug = form.watch("slug") ?? "";
  const suggestedSlug = !isValidUserSlug(watchedSlug)
    ? suggestAsciiUserSlug(watchedSlug || data?.name || "")
    : "";

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    execute({
      name: data.name,
      status: data.status || null,
      bio: data.bio || null,
      work: data.work || null,
      website: data.website || null,
      social_x_link: data.social_x_link || null,
      is_public: data.is_public ?? true,
      slug: data.slug,
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <ScrollArea className="h-[450px] pr-4">
          <div className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Your name"
                      {...field}
                      className="placeholder:text-[#878787] border-border"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Your username"
                      {...field}
                      className="placeholder:text-[#878787] border-border"
                    />
                  </FormControl>
                  {suggestedSlug ? (
                    <p className="text-xs text-muted-foreground">
                      Use a URL-safe username.{" "}
                      <button
                        type="button"
                        onClick={() =>
                          form.setValue("slug", suggestedSlug, {
                            shouldValidate: true,
                            shouldDirty: true,
                          })
                        }
                        className="underline hover:text-foreground"
                      >
                        Use &ldquo;{suggestedSlug}&rdquo;
                      </button>
                    </p>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Your current status"
                      {...field}
                      className="placeholder:text-[#878787] border-border"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="bio"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bio</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Tell us about yourself"
                      {...field}
                      className="placeholder:text-[#878787] border-border"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="work"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Work</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Your current work"
                      {...field}
                      value={field.value || ""}
                      className="placeholder:text-[#878787] border-border"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Website</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="https://your-website.com"
                      {...field}
                      type="url"
                      value={field.value || ""}
                      className="placeholder:text-[#878787] border-border"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="social_x_link"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>X Profile</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="https://x.com/your-profile"
                      {...field}
                      type="url"
                      value={field.value || ""}
                      className="placeholder:text-[#878787] border-border"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_public"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between border border-border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-sm">Public Profile</FormLabel>
                    <p className="text-xs text-[#878787]">
                      Make your profile visible to everyone
                    </p>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </ScrollArea>

        {result.serverError ? (
          <p className="text-sm text-destructive">{result.serverError}</p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={isExecuting}
        >
          {isExecuting ? "Saving..." : "Save Profile"}
        </Button>
      </form>
    </Form>
  );
}
