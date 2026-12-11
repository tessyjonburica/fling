import { GithubLogo, XLogo } from "@phosphor-icons/react/dist/ssr";
import { MAKER_LINKS } from "@/lib/config";

const links = [
  { href: MAKER_LINKS.x, icon: XLogo, label: "Follow the maker on X" },
  { href: MAKER_LINKS.github, icon: GithubLogo, label: "The maker on GitHub" },
];

/** Two small icon links to the maker. Kept quiet on purpose. */
export function MakerLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Made by" className={`flex items-center gap-1 ${className}`}>
      {links.map(({ href, icon: Icon, label }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${label} (opens in a new tab)`}
          title={label}
          className="grid h-10 w-10 place-items-center rounded-full text-ink-soft/80 transition-colors hover:bg-paper-deep/60 hover:text-ink focus-visible:text-ink focus-visible:outline-2 focus-visible:outline-amber"
        >
          <Icon size={18} weight="bold" aria-hidden />
        </a>
      ))}
    </nav>
  );
}
