"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { signOut } from "@/store/actions/auth-action";
import { forError } from "@/utils/common-service";
import { useAppDispatch } from "@/store/hooks";
import { PUBLIC_PATH, SIGNED_OUT_NOTICE_KEY } from "@/utils/constant";

export default function SignOutButton() {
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
      // A full load: nothing of the signed-in pages stays in memory for the Back button to show.
      sessionStorage.setItem(SIGNED_OUT_NOTICE_KEY, res.message);
      window.location.replace(PUBLIC_PATH.LOGIN);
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
