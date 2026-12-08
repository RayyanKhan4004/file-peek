import { useEffect, useState } from "react";

export function HtmlPreview({ text, path }: { text: string; path: string }) {
  const [preview, setPreview] = useState<{
    text: string;
    path: string;
    html: string;
  }>();

  useEffect(() => {
    const template = window.document.createElement("template");
    template.innerHTML = text;
    for (const node of template.content.querySelectorAll(
      "script, noscript, meta, base, link, iframe, frame, object, embed, template, animate, animateMotion, animateTransform, set",
    )) {
      node.remove();
    }
    for (const link of template.content.querySelectorAll("a, area")) {
      link.removeAttribute("href");
      link.removeAttributeNS("http://www.w3.org/1999/xlink", "href");
    }

    setPreview({
      text,
      path,
      html:
        '<!doctype html><meta charset="utf-8">' +
        "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'\">" +
        template.innerHTML,
    });
  }, [text, path]);

  return (
    <iframe
      className="explorer-document-preview"
      title={`HTML preview of ${path}`}
      sandbox=""
      referrerPolicy="no-referrer"
      srcDoc={
        preview?.text === text && preview.path === path ? preview.html : ""
      }
    />
  );
}
