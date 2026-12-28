import { readFileSync } from "node:fs";

export default function (eleventyConfig) {
  eleventyConfig.addGlobalData("bootMark", () => readFileSync("assets/images/arkshift/mark.svg", "utf8"));
  eleventyConfig.addPassthroughCopy({ "assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "public/google96fbb76f00681fc4.html": "google96fbb76f00681fc4.html" });
  eleventyConfig.addPassthroughCopy({ "public/.nojekyll": ".nojekyll" });

  // Only prose uses emphasis. Prompts and clipboard text stay literal.
  eleventyConfig.addFilter("hudEmphasis", (text) => String(text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>"));

  eleventyConfig.addFilter("safeJson", (value, indent = 0) => {
    return JSON.stringify(value, null, indent).replace(/<\//g, "<\\/");
  });

  eleventyConfig.addFilter("sitemapEntries", (collectionAll = [], catalog) => {
    const siteUrl = catalog.site.url.replace(/\/+$/, "");
    const entries = new Map();

    const addEntry = (urlPath, lastmod = null) => {
      if (!urlPath) return;
      const normalizedPath = urlPath.startsWith("/") ? urlPath : `/${urlPath}`;
      const loc = `${siteUrl}${normalizedPath}`;
      if (!entries.has(loc)) {
        entries.set(loc, { loc, lastmod: lastmod || null });
      }
    };

    for (const item of collectionAll) {
      const url = item && item.url;
      const data = (item && item.data) || {};
      if (!url || data.permalink === false || data.canonical === false || data.sitemap === false) continue;
      if (typeof data.robots === "string" && data.robots.toLowerCase().includes("noindex")) continue;
      if (!url.endsWith("/") && !url.endsWith(".html")) continue;
      if (url === "/404.html") continue;
      addEntry(url, data.lastmod || null);
    }

    for (const node of catalog.nodes || []) {
      addEntry(node.permalink, node.lastmod || null);
    }

    return Array.from(entries.values());
  });

  const KNOWS_ABOUT = [
    "Video Production",
    "Post-Production Supervision",
    "Video Editing",
    "Color Grading",
    "Visual Effects (VFX)",
    "Key Visual Manipulation",
    "Photography",
    "Full-Stack Design",
    "AI Creative Direction",
    "Living Prompt & 3D Spatial Web"
  ];

  function resolveNodePreviewPath(node, catalog) {
    if (!node) return catalog.site.ogImage;
    if (node.video?.thumbnailUrl) return node.video.thumbnailUrl;
    if (node.posterImage) return node.posterImage;
    if (node.id === "blueprint-node" && Array.isArray(node.dossier?.examples)) {
      const living = node.dossier.examples[node.dossier.examples.length - 1];
      const geminiImg = living?.images?.gemini || living?.image;
      if (geminiImg) return geminiImg;
    }
    return catalog.site.ogImage;
  }

  function nodeSchema(node, catalog) {
    const siteUrl = catalog.site.url;
    const author = catalog.author;
    const pageUrl = `${siteUrl}${node.permalink}`;
    const webSiteRef = {
      "@type": "WebSite",
      "name": catalog.site.name,
      "url": `${siteUrl}/`
    };

    if (node.id === "genesis-node") {
      return {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        "url": pageUrl,
        "name": node.seoTitle || node.title,
        "description": node.seoDescription,
        "inLanguage": "vi",
        "image": catalog.site.ogImage,
        "isPartOf": webSiteRef,
        "mainEntity": {
          "@type": "Person",
          "name": author.name,
          "alternateName": author.alternateName,
          "birthDate": author.birthDateIso,
          "jobTitle": author.jobTitle,
          "description": node.seoDescription,
          "image": catalog.site.ogImage,
          "knowsAbout": KNOWS_ABOUT,
          "url": `${siteUrl}/`,
          "mainEntityOfPage": pageUrl,
          "email": `mailto:${author.email}`,
          "telephone": author.phoneE164,
          "sameAs": author.sameAs
        }
      };
    }

    if (node.video && node.video.exportVideoObject) {
      return {
        "@context": "https://schema.org",
        "@type": "VideoObject",
        "name": node.video.name,
        "description": node.video.description,
        "thumbnailUrl": node.video.thumbnailUrl,
        "uploadDate": node.video.uploadDate,
        "embedUrl": node.video.embedUrl,
        "inLanguage": "vi",
        "url": pageUrl,
        "sameAs": node.video.sourceUrl,
        "isPartOf": webSiteRef,
        "creator": {
          "@type": "Person",
          "name": author.name,
          "alternateName": author.alternateName,
          "url": `${siteUrl}/`
        }
      };
    }

    const workImage = new URL(resolveNodePreviewPath(node, catalog), siteUrl).href;

    if (node.id === "blueprint-node" && Array.isArray(node.dossier?.examples)) {
      return {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        "name": node.seoTitle || node.title,
        "description": node.seoDescription || node.greeting,
        "url": pageUrl,
        "image": workImage,
        "inLanguage": ["vi", "en"],
        "about": node.category,
        "temporalCoverage": node.year,
        "isPartOf": webSiteRef,
        "creator": {
          "@type": "Person",
          "name": author.name,
          "alternateName": author.alternateName,
          "url": `${siteUrl}/`
        },
        "hasPart": node.dossier.examples.map((ex) => ({
          "@type": "ImageObject",
          "name": `${node.dossier.heading} — ${ex.label} (Gemini 3:4)`,
          "description": ex.note.replace(/(\*{1,2})([^*]+)\1/g, "$2"),
          "contentUrl": new URL(ex.images?.gemini || ex.image, siteUrl).href,
          "width": 960,
          "height": 1280
        }))
      };
    }

    return {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      "name": node.title,
      "description": node.seoDescription || node.greeting,
      "url": pageUrl,
      "image": workImage,
      "inLanguage": "vi",
      "about": node.category,
      "temporalCoverage": node.year,
      "isPartOf": webSiteRef,
      "creator": {
        "@type": "Person",
        "name": author.name,
        "alternateName": author.alternateName,
        "url": `${siteUrl}/`
      }
    };
  }

  function homeSchema(catalog) {
    const siteUrl = catalog.site.url;
    const author = catalog.author;
    return [
      {
        "@context": "https://schema.org",
        "@type": "Person",
        "name": author.name,
        "alternateName": author.alternateName,
        "birthDate": author.birthDateIso,
        "jobTitle": author.jobTitle,
        "description": catalog.site.description,
        "image": catalog.site.ogImage,
        "knowsAbout": KNOWS_ABOUT,
        "url": `${siteUrl}/`,
        "mainEntityOfPage": `${siteUrl}/work/genesis-luong-bao-huy/`,
        "email": `mailto:${author.email}`,
        "telephone": author.phoneE164,
        "sameAs": author.sameAs
      },
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": catalog.site.title,
        "description": catalog.site.description,
        "inLanguage": "vi",
        "url": `${siteUrl}/`,
        "mainEntity": {
          "@type": "ItemList",
          "itemListElement": catalog.nodes.map((item, idx) => ({
            "@type": "ListItem",
            "position": idx + 1,
            "name": item.title,
            "url": `${siteUrl}${item.permalink}`
          }))
        }
      }
    ];
  }

  // Direct HTML and History API navigation share the same metadata.
  function portfolioHead(catalog, node) {
    const { site } = catalog;
    const image = resolveNodePreviewPath(node, catalog);
    return {
      title: node?.seoTitle || site.title,
      description: node?.seoDescription || site.description,
      type: !node ? "website" : node.id === "genesis-node" ? "profile"
        : node.video?.exportVideoObject ? "video.other" : "article",
      image: new URL(image, site.url).href,
      schema: node ? nodeSchema(node, catalog) : homeSchema(catalog)
    };
  }
  eleventyConfig.addFilter("portfolioHead", portfolioHead);
  eleventyConfig.addFilter("portfolioRoutes", (catalog) => Object.fromEntries(
    [null, ...catalog.nodes].map(node => [node?.permalink || "/", portfolioHead(catalog, node)])
  ));

  return {
    dir: {
      input: "content",
      includes: "../_includes",
      data: "../_data",
      output: "_site"
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk"
  };
}
