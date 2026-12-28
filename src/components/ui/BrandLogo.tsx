import Image from "next/image";
import { cn } from "@/lib/format";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandLogo({ size = "md", className }: BrandLogoProps) {
  const iconSizes = {
    sm: "h-10 w-10",
    md: "h-12 w-12 sm:h-14 sm:w-14",
    lg: "h-16 w-16 sm:h-20 sm:w-20",
  };

  const titleSizes = {
    sm: "text-base",
    md: "text-xl sm:text-2xl",
    lg: "text-2xl sm:text-3xl",
  };

  const subSizes = {
    sm: "text-[10px]",
    md: "text-[11px] sm:text-xs",
    lg: "text-xs sm:text-sm",
  };

  const taglineSizes = {
    sm: "text-[9px]",
    md: "text-[10px] sm:text-[11px]",
    lg: "text-[11px] sm:text-xs",
  };

  return (
    <div
      dir="ltr"
      className={cn(
        "inline-flex items-center gap-1.5 select-none",
        className
      )}
    >
      <div className={cn("relative shrink-0", iconSizes[size])}>
        <Image
          src="/images/brand/icon.png"
          alt="Koroshina"
          fill
          priority
          sizes="80px"
          className="object-contain mix-blend-multiply"
        />
      </div>

      <div className="flex flex-col items-start leading-none">
        <span
          className={cn(
            "font-extrabold tracking-tight text-purple",
            titleSizes[size]
          )}
        >
          koroshina
          <sup className="ms-0.5 text-[0.45em] font-bold text-plum">TM</sup>
        </span>
        <span
          className={cn(
            "mt-0.5 font-bold tracking-wide text-plum",
            subSizes[size]
          )}
        >
          By Dina Omar
        </span>
        <span
          className={cn(
            "mt-0.5 italic font-medium text-plum/80",
            taglineSizes[size]
          )}
        >
          Keep It Simple
        </span>
      </div>
    </div>
  );
}
