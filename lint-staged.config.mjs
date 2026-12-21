export default {
  // A pattern with no slash matches the file name at any depth.
  "AGENTS.md": ["node scripts/check-next-agent-blocks.mjs"],
  "*.{js,mjs,cjs,ts,tsx,jsx}": [
    "eslint --fix --max-warnings 0 --no-warn-ignored",
  ],
  "*.{js,mjs,cjs,ts,tsx,jsx,json,md,yml,yaml}": (files) => {
    const filtered = files.filter((f) => !f.endsWith("pnpm-lock.yaml"));
    return filtered.length > 0
      ? [`prettier --write ${filtered.join(" ")}`]
      : [];
  },
};
