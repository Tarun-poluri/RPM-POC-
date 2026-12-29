"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ErrorNotice from "@/components/ui/error-notice";
import { Button } from "@/components/ui/button";
import { signOut } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import { PUBLIC_PATH } from "@/utils/constant";

export default function SignOutButton() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const handleClick = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await dispatch(signOut());
      if (!res.success) return setErrorMessage(res.message);
      router.replace(PUBLIC_PATH.LOGIN);
    } catch (error) {
      setErrorMessage((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <>
      <ErrorNotice message={errorMessage} />
      <Button variant="ghost" size="lg" onClick={handleClick} disabled={isLoading}>
        Sign out
      </Button>
    </>
  );
}
