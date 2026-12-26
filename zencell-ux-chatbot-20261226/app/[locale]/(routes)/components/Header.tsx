"use client";
import { CommandComponent } from "@/components/CommandComponent";
import { CurrencySwitcher } from "@/components/CurrencySwitcher";
import AvatarDropdown from "./ui/AvatarDropdown";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { PwaInstallButton } from "@/components/pwa/PwaInstallButton";
import FeedbackDialog from "./Feedback";

type Props = {
  id: string;
  lang: string;
  name: string;
  email: string;
};

const Header = ({ id, lang, name, email }: Props) => {
  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex w-full items-center gap-2 px-4">
          {/* Sidebar Trigger */}
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="h-6" />

          <div className="flex w-full justify-between items-center gap-2">
            <div className="flex-1 flex justify-center">
              <CommandComponent />
            </div>
            <div className="flex items-center gap-2">
              <PwaInstallButton />
              <FeedbackDialog />
              <CurrencySwitcher />
              <AvatarDropdown avatar={""} userId={id} name={name} email={email} />
            </div>
          </div>
        </div>
      </header>
    </>
  );
};

export default Header;
