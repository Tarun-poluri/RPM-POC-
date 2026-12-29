import type { ChildrenProps } from "@/types/components/common-type";

export default function PublicLayout({ children }: ChildrenProps) {
  return (
    <div className="flex min-h-screen flex-col">{children}</div>
  );
}
