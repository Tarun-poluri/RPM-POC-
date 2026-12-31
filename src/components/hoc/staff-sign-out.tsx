"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { signOutStaff } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import { forError } from "@/utils/common-service";
import { PUBLIC_PATH, SIGNED_OUT_NOTICE_KEY } from "@/utils/constant";

export default function StaffSignOut() {
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(signOutStaff());
      if (!res.success) {
        return;
      }
      // A full load: the router would reuse a cached sign-in page, and signed-in data would stay in memory.
      sessionStorage.setItem(SIGNED_OUT_NOTICE_KEY, res.message);
      window.location.replace(PUBLIC_PATH.STAFF_LOGIN);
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
