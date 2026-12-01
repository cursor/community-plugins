"use client";

import { useRouter } from "next/navigation";
import { useQueryState } from "nuqs";
import { SearchField } from "./ui/search-field";

export function GlobalSearchInput({
  onFocus,
}: {
  /** Called when the field is focused: a search is about to start. */
  onFocus?: () => void;
}) {
  const [search, setSearch] = useQueryState("q", { defaultValue: "" });
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) {
      router.push(`/?q=${encodeURIComponent(search.trim())}`);
    }
  };

  const handleClear = () => setSearch("");

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as React.FormEvent);
    }
    if (e.key === "Escape") handleClear();
  };

  return (
    <form className="w-full sm:w-[300px]" onSubmit={handleSubmit}>
      <SearchField
        value={search}
        onChange={setSearch}
        onKeyDown={handleKeyDown}
        onFocus={onFocus}
        onClear={handleClear}
        placeholder="Search plugins or authors"
        className="h-10"
      />
    </form>
  );
}
