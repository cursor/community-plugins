"use client";

type Props = {
  mcp_link: string | null;
  onInstall?: () => void;
};

export function CursorDeepLink({ mcp_link, onInstall }: Props) {
  if (!mcp_link) {
    return null;
  }

  return (
    <a
      href={mcp_link}
      target="_blank"
      rel="noreferrer"
      className="row-action"
      onClick={onInstall}
    >
      Add to Grok Build
    </a>
  );
}
