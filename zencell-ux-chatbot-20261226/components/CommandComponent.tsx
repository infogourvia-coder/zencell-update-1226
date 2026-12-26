"use client";

import * as React from "react";
import {
  LogOut,
  Search,
  Settings,
  User,
} from "lucide-react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useRouter } from "next/navigation";

import { signOut } from "@/lib/auth-client";
import { useTranslations } from "next-intl";

export function CommandComponent() {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const t = useTranslations("CommandComponent");

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "j" && e.metaKey) {
        setOpen((open) => !open);
      }
      if (e.key === "Escape") {
        setOpen(false);
      }
      if (e.key === "D" && e.metaKey && e.shiftKey) {
        router.push("/");
        setOpen(false);
      }
      if (e.key === "P" && e.metaKey && e.shiftKey) {
        router.push("/profile");
        setOpen(false);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [router]);

  return (
    <div className="flex w-full justify-center">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 w-full max-w-md h-9 px-3 rounded-md border border-input bg-muted/50 text-sm text-muted-foreground hover:bg-muted transition-colors"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-left">Search...</span>
        <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium sm:flex">
          <span className="text-xs">⌘</span>J
        </kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder={t("placeholder")} />
        <CommandList>
          <CommandEmpty>{t("noResults")}</CommandEmpty>
          <CommandSeparator />
          <CommandGroup heading={t("settings")}>
            <CommandItem onSelect={() => { setOpen(false); router.push("/"); }}>
              <User className="mr-2 h-4 w-4" />
              <span>{t("dashboard")}</span>
              <CommandShortcut>Shift + ⌘ + D</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => { setOpen(false); router.push("/profile"); }}>
              <Settings className="mr-2 h-4 w-4" />
              <span>{t("profileSettings")}</span>
              <CommandShortcut>Shift + ⌘ + P</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={async () => { await signOut(); window.location.href = "/sign-in"; }}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>{t("logout")}</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
}
