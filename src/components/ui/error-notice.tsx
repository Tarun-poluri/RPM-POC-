import Notice from "@/components/ui/notice";
import type { ErrorNoticeProps } from "@/types/components/ui-type";

/** Shows why the last save failed, until it is tried again. */
export default function ErrorNotice({ message }: ErrorNoticeProps) {
  if (!message) return null;
  return (
    <Notice tone="danger" role="alert">
      {message}
    </Notice>
  );
}
