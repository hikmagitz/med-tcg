"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount } from "@/lib/account";
import { useReady, useSave } from "@/lib/store";

const LINKS = [["/play/", "Play"], ["/packs/", "Packs"], ["/cards/", "Cards"], ["/decks/", "Decks"], ["/study/", "Study"], ["/rules/", "Rules"]];

export function Nav() {
  const path = usePathname();
  const save = useSave();
  const ready = useReady();
  const account = useAccount();
  const here = path.replace(/\/?$/, "/");
  return (
    <header className="nav">
      <Link href="/" className="brand">Grand Rounds</Link>
      <nav aria-label="Main">
        {LINKS.map(([href, name]) => (
          <Link key={href} href={href} aria-current={here === href ? "page" : undefined}>{name}</Link>
        ))}
      </nav>
      <span className="credits">{ready ? save.credits : "..."} credits</span>
      <Link href="/account/" className="who" aria-current={here === "/account/" ? "page" : undefined}>{account.status === "in" ? account.name : account.status === "guest" ? "Sign in" : "Account"}</Link>
    </header>
  );
}
