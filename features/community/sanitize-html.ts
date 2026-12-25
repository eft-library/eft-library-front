import sanitizeHtml from "sanitize-html";

export function sanitizeCommunityHtml(html: string) {
  return sanitizeHtml(html, {
    allowedSchemesByTag: { img: [...sanitizeHtml.defaults.allowedSchemes, "data"] },
    transformTags: {
      img(tagName, attribs) {
        const src = attribs.src?.trim();
        if (src && /^data:/i.test(src.replace(/[\x00-\x20]/g, "").replace(/<!--.*?-->/g, "")) &&
            !/^data:image\/(?:png|jpeg|gif|webp|avif);base64,[a-z0-9+/]+={0,2}$/i.test(src)) {
          delete attribs.src;
        }
        return { tagName, attribs };
      },
    },
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "mark", "s", "iframe"],
    allowedAttributes: {
      // No class: site styles could turn a post into a full-screen cover.
      "*": ["style"],
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      iframe: ["src", "title", "width", "height", "frameborder", "allow", "allowfullscreen"],
      td: ["colspan", "rowspan", "colwidth"],
      th: ["colspan", "rowspan", "colwidth"],
    },
    allowedStyles: {
      "*": {
        color: [/^(?:#[\da-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i],
        "background-color": [/^(?:#[\da-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]+)$/i],
        "text-align": [/^(?:left|center|right|justify)$/],
        width: [/^\d+(?:\.\d+)?(?:px|%)$/],
        height: [/^\d+(?:\.\d+)?(?:px|%)$/],
      },
    },
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "chzzk.naver.com"],
    allowIframeRelativeUrls: false,
  });
}
