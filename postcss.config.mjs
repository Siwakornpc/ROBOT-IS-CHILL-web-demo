function isInsideHoverMedia(rule) {
  for (let parent = rule.parent; parent; parent = parent.parent) {
    if (
      parent.type === "atrule" &&
      parent.name === "media" &&
      /^\(\s*hover\s*:\s*(hover|none)\s*\)$/i.test(parent.params)
    ) {
      return true;
    }
  }

  return false;
}

const mobileActiveStyles = {
  postcssPlugin: "mobile-active-styles",
  Once(root) {
    const rules = [];
    root.walkRules((rule) => rules.push(rule));

    for (const rule of rules) {
      if (!rule.selector.includes(":hover") || isInsideHoverMedia(rule)) {
        continue;
      }

      const hoverRule = rule.clone();
      const activeRule = rule.clone({
        selector: rule.selector.replace(/:hover\b/g, ":active"),
      });
      rule.replaceWith(
        {
          type: "atrule",
          name: "media",
          params: "(hover: hover)",
          nodes: [hoverRule],
        },
        {
          type: "atrule",
          name: "media",
          params: "(hover: none)",
          nodes: [activeRule],
        },
      );
    }
  },
};

const config = {
  plugins: ["@tailwindcss/postcss", mobileActiveStyles],
};

export default config;
