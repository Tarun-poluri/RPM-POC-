"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { signOut } from "@/store/actions/auth-action";
import { forError } from "@/utils/common-service";
import { useAppDispatch } from "@/store/hooks";
import { PUBLIC_PATH } from "@/utils/constant";

export default function SignOutButton() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const handleClick = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(signOut());
      if (!res.success) {
        return;
      }
      router.replace(PUBLIC_PATH.LOGIN);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
      setIsAsking(false);
    }
  };
  return (
    <>
      <Button variant="outline-light" size="sm" onClick={() => setIsAsking(true)}>
        Sign out
      </Button>
      <ConfirmDialog
        open={isAsking}
        title="Sign out?"
        message="You'll need to sign in again to use the app."
        confirmLabel="Yes, sign out"
        isLoading={isLoading}
        onConfirm={handleClick}
        onCancel={() => setIsAsking(false)}
      />
    </>
  );
}
