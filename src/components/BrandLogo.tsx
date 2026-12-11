import Image from "next/image";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  dark?: boolean;
  subtitle?: string;
}

export function BrandLogo({ size = "md", dark = false, subtitle }: BrandLogoProps) {
  const dim = size === "sm" ? 38 : size === "lg" ? 64 : 46;

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className="relative shrink-0 rounded-full bg-white p-0.5 shadow-sm ring-2 ring-[#f5b400]/70 overflow-hidden"
        style={{ width: dim, height: dim }}
      >
        <Image
          src="/images/dav-logo.png"
          alt="D.A.V Inter College Logo"
          width={dim}
          height={dim}
          className="h-full w-full object-contain rounded-full"
          priority
        />
      </div>
      <div className="min-w-0">
        <p
          className={`font-extrabold tracking-tight truncate ${
            size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base"
          } ${dark ? "text-white" : "text-[#0b1f4b]"}`}
        >
          D.A.V Inter College
        </p>
        {subtitle && (
          <p
            className={`text-xs truncate font-medium ${
              dark ? "text-[#f5b400]" : "text-slate-500"
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
