"use client";

import { ChevronsUpDown, LogOut, Plug } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLibraryDialogs } from "@/components/library-dialogs";
import { SideRow } from "@/components/library-switcher";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { agentMark } from "@/lib/agent-policy";
import { authClient } from "@/lib/auth-client";
import { settingsNav } from "@/lib/site";

/** Settings' sections, as the menu names them: the library's own first. */
const ITEMS = settingsNav.map((s) => ({
  href: s.href,
  label: s.label === "Library" ? "Settings" : s.label,
}));

/** Who it is: a rounded-square avatar, the name, and the email small and gray under it. */
function Person({ email, name, image }: { email: string; name: string; image?: string | null }) {
  const shown = name.trim() || email;
  return (
    <>
      <Avatar shape="square" label={`${shown}'s picture`}>
        {image && <AvatarImage src={image} alt="" />}
        <AvatarFallback>{(shown[0] ?? "?").toUpperCase()}</AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="truncate text-sm font-medium">{shown}</span>
        {shown !== email && <span className="truncate text-xs text-muted-foreground">{email}</span>}
      </span>
    </>
  );
}

/**
 * Who is signed in, the side bar's footer (shadcn's sidebar-07 nav-user,
 * on our own parts): one row with the avatar, the name and the email
 * under it. Its menu opens beside the row (over it, at the foot of a
 * phone's drawer): who it is again, then Settings' sections (Settings,
 * Team, Billing, Account), Connect an agent, then Sign out.
 */
export function AccountMenu({
  email,
  name,
  image,
}: {
  email: string;
  name: string;
  /** Their own picture (convex/avatars.ts), or none: their initial shows. */
  image?: string | null;
}) {
  const router = useRouter();
  const dialogs = useLibraryDialogs();
  const shown = name.trim() || email;
  // Beside the row where there's room for it; over it on a phone.
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const md = window.matchMedia("(min-width: 48rem)");
    const tell = () => setWide(md.matches);
    tell();
    md.addEventListener("change", tell);
    return () => md.removeEventListener("change", tell);
  }, []);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<SideRow aria-label={`Account, ${shown}`} {...agentMark("account.menu")} />}
      >
        <Person email={email} name={name} image={image} />
        <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="min-w-56"
        side={wide ? "right" : "top"}
        align={wide ? "end" : "start"}
        sideOffset={wide ? 8 : 4}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="flex min-w-0 items-center gap-2 font-normal text-foreground">
              <Person email={email} name={name} image={image} />
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {ITEMS.map((i) => (
            <DropdownMenuItem key={i.href} onClick={() => router.push(i.href)}>
              {i.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        {dialogs && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                {...agentMark("connect.open")}
                onClick={() => void dialogs.connect.open()}
              >
                <Plug />
                Connect an agent
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            {...agentMark("account.sign-out")}
            onClick={async () => {
              await authClient.signOut();
              router.push("/sign-in");
            }}
          >
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
