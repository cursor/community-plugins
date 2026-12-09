"use client";

import { usePathname, useRouter } from "next/navigation";
import { parseAsBoolean, useQueryStates } from "nuqs";
import { useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "../ui/button";

export function AddCompanyButton({ redirect }: { redirect?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(false);

  const [_, setAddCompany] = useQueryStates({
    addCompany: parseAsBoolean.withDefault(false),
    redirect: parseAsBoolean.withDefault(redirect ?? false),
  });

  const handleClick = async () => {
    setChecking(true);
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setAddCompany({ addCompany: true, redirect });
    } finally {
      setChecking(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled={checking}
      onClick={handleClick}
    >
      Add company
    </Button>
  );
}
