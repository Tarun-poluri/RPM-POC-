"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TextButton } from "@/components/ui/button";
import { signOutStaff } from "@/store/actions/auth-action";
import { useAppDispatch } from "@/store/hooks";
import { forError, forSuccess } from "@/utils/common-service";
import { PUBLIC_PATH } from "@/utils/constant";

export default function StaffSignOut() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    try {
      const res = await dispatch(signOutStaff());
      if (!res.success) return;
      forSuccess(res.message);
      router.replace(PUBLIC_PATH.STAFF_LOGIN);
    } catch (error) {
      forError((error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TextButton onClick={handleClick} disabled={isLoading}>
      Sign out
    </TextButton>
  );
}
