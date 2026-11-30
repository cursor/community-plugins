import Link from "next/link";
import { Lockup, ThemeToggle } from "./theme";

const COLUMNS: [string, [href: string, label: string][]][] = [
  [
    "Directory",
    [
      ["/", "Bots"],
      ["/?tab=apps", "Apps"],
      ["/submit", "Submit a bot"],
      ["/submit?kind=app", "Submit an app"],
      ["/my-bots", "Your submissions"],
      ["/whats-new", "What’s new"],
      ["/about", "About"],
    ],
  ],
  [
    "Grok Bot",
    [
      ["https://x.ai/bot", "Overview"],
      ["https://x.ai/bot/marketplace", "Marketplace"],
      ["https://x.ai/bot/guides", "Guides"],
      ["https://x.ai/bot/use-cases", "Use cases"],
    ],
  ],
  [
    "Community",
    [
      ["https://grok-build.directory", "grok-build.directory"],
      ["https://github.com/cursor/community-plugins", "GitHub"],
    ],
  ],
];

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <div>
            <Lockup className="logo" />
            <small>Community bots and apps for Grok Bot</small>
          </div>
          <ThemeToggle />
        </div>
        <div className="cols">
          {COLUMNS.map(([title, links]) => (
            <div key={title}>
              <h3>{title}</h3>
              <ul>
                {links.map(([href, label]) => (
                  <li key={label}>
                    {href.startsWith("http") ? (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {label}
                      </a>
                    ) : (
                      <Link href={href}>{label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
