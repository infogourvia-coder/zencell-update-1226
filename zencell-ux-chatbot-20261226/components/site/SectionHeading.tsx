import type { ReactNode } from "react";

type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  action?: ReactNode;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  action,
}: SectionHeadingProps) {
  const isCenter = align === "center";
  return (
    <div className={`flex flex-col gap-5 ${action ? "sm:flex-row sm:items-end sm:justify-between" : ""}`}>
      <div className={isCenter ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
        <p className="site-eyebrow">{eyebrow}</p>
        <h2 className="site-heading mt-3 text-3xl sm:text-4xl lg:text-[2.6rem]">{title}</h2>
        {description ? <p className="site-lead mt-4 text-base sm:text-lg">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
