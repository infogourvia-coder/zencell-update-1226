"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";
import { trackEvent, type TrackEventName } from "@/lib/track-event";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  eventName: TrackEventName;
  eventParams?: Record<string, unknown>;
  children: ReactNode;
};

export function TrackedLink({ href, eventName, eventParams, onClick, children, ...rest }: Props) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    trackEvent(eventName, { href, ...(eventParams || {}) });
    onClick?.(e);
  };

  const isInternal = href.startsWith("/") && !href.startsWith("//");
  if (isInternal) {
    return (
      <Link href={href} onClick={handleClick} {...(rest as any)}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
