import ReloadOnRestore from "@/components/hoc/reload-on-restore";
import type { ChildrenProps } from "@/types/components/common-type";

export default function PrivateLayout({ children }: ChildrenProps) {
  return (
    <>
      <ReloadOnRestore />
      {children}
    </>
  );
}
