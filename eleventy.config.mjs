export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ "assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "public/google96fbb76f00681fc4.html": "google96fbb76f00681fc4.html" });
  eleventyConfig.addPassthroughCopy({ "public/.nojekyll": ".nojekyll" });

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

  function nodeSchema(node, catalog) {
    const siteUrl = catalog.site.url;
    const author = catalog.author;
    const pageUrl = `${siteUrl}${node.permalink}`;
    const knowsAbout = [
      "Video Production",
      "Post-Production Supervision",
      "Video Editing",
      "Color Grading",
      "Visual Effects (VFX)",
      "Key Visual Manipulation",
      "Photography",
      "Full-Stack Design"
    ];

    if (node.id === "genesis-node") {
      return {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        "url": pageUrl,
        "name": node.seoTitle || node.title,
        "description": node.seoDescription,
        "image": catalog.site.ogImage,
        "mainEntity": {
          "@type": "Person",
          "name": author.name,
          "alternateName": author.alternateName,
          "birthDate": author.birthDateIso,
          "jobTitle": author.jobTitle,
          "description": node.seoDescription,
          "image": catalog.site.ogImage,
          "knowsAbout": knowsAbout,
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
        "url": pageUrl,
        "sameAs": node.video.sourceUrl,
        "creator": {
          "@type": "Person",
          "name": author.name,
          "alternateName": author.alternateName,
          "url": `${siteUrl}/`
        }
      };
    }

    const workImage = node.posterImage
      ? `${siteUrl}${node.posterImage}`
      : catalog.site.ogImage;

    return {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      "name": node.title,
      "description": node.seoDescription || node.greeting,
      "url": pageUrl,
      "image": workImage,
      "about": node.category,
      "temporalCoverage": node.year,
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
        "knowsAbout": [
          "Video Production",
          "Post-Production Supervision",
          "Video Editing",
          "Color Grading",
          "Visual Effects (VFX)",
          "Key Visual Manipulation",
          "Photography",
          "Full-Stack Design"
        ],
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
    const image = node?.video?.thumbnailUrl || node?.posterImage || site.ogImage;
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
