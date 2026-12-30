"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { cn } from "@/utils/class-names";

/** Password input with an eye button that shows or hides what was typed. */
export default function PasswordInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  const [isShown, setIsShown] = useState(false);
  const Icon = isShown ? EyeOff : Eye;

  return (
    <div className="relative min-w-0 flex-1">
      <input {...props} type={isShown ? "text" : "password"} className={cn(className, "pr-12!")} />
      <button
        type="button"
        aria-label={isShown ? "Hide password" : "Show password"}
        aria-pressed={isShown}
        onClick={() => setIsShown(!isShown)}
        className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center rounded-r-xl text-muted hover:text-navy"
      >
        <Icon size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
