import Link from "next/link";

interface ProfileRowProps {
  href: string;
  title: string;
  detail: string;
}

export default function ProfileRow({ href, title, detail }: ProfileRowProps) {
  return (
    <Link href={href} className="flex items-center gap-3.5 py-4 text-navy no-underline">
      <span className="min-w-0">
        <b className="block text-[17px] font-semibold">{title}</b>
        <span className="mt-0.5 block text-[15px] text-muted">{detail}</span>
      </span>
      <span className="ml-auto flex-none text-[15px] font-semibold text-link">Edit</span>
    </Link>
  );
}
