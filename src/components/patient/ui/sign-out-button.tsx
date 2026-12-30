"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signOut } from "@/store/actions/auth-action";
import { forError } from "@/utils/common-service";
import { useAppDispatch } from "@/store/hooks";
import { PUBLIC_PATH } from "@/utils/constant";

export default function SignOutButton() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const handleClick = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(signOut());
      if (!res.success) return;
      router.replace(PUBLIC_PATH.LOGIN);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <>
      <Button variant="ghost" size="lg" className="lg:w-auto! lg:min-w-[260px] lg:self-end" onClick={handleClick} disabled={isLoading}>
        Sign out
      </Button>
    </>
  );
}
