import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Browser } from "@capacitor/browser";
import { isNative } from "../lib/native";

// web addresses: https://…, http://…, www.…, or our own live.bcilfoundation.org/…
const URL_RE = /((?:https?:\/\/|www\.)[^\s<]+|live\.bcilfoundation\.org[^\s<]*)/gi;
// short links that are really app pages
const SHORT: Record<string, string> = { "/fcb": "/register/fcb27-registration" };

function clean(raw: string) {
  // leave out punctuation that ends a sentence, e.g. "…/fcb." or "(…/fcb)"
  const m = raw.match(/^(.*?)([.,!?;:)\]'"]+)?$/);
  return { url: m?.[1] || raw, tail: m?.[2] || "" };
}

/** Turns web addresses inside plain text into links people can tap. */
export function useLinkify() {
  const nav = useNavigate();
  const open = (href: string) => {
    try {
      const u = new URL(href);
      if (u.hostname === "live.bcilfoundation.org" || u.hostname === location.hostname) {
        const path = SHORT[u.pathname.replace(/\/$/, "")] || u.pathname;
        nav(path + u.search + u.hash);
        return;
      }
    } catch { /* not a full address; open as is */ }
    if (isNative) Browser.open({ url: href });
    else window.open(href, "_blank", "noopener");
  };

  return (text: string | null | undefined, key = ""): ReactNode[] | string => {
    if (!text) return "";
    const parts = text.split(URL_RE);
    if (parts.length === 1) return text;
    return parts.map((part, i) => {
      if (i % 2 === 0) return part;
      const { url, tail } = clean(part);
      const href = /^https?:\/\//i.test(url) ? url : "https://" + url;
      return (
        <span key={key + i}>
          <a className="msglink" href={href} target="_blank" rel="noopener noreferrer"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(href); }}
            onPointerDown={(e) => e.stopPropagation()}>{url}</a>{tail}
        </span>
      );
    });
  };
}
