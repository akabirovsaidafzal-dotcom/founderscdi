import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Server Components render once per request, so reading the clock there is intentional.
    files: ["src/app/**/page.tsx", "src/components/attempt-report.tsx", "src/components/progress-view.tsx"],
    rules: { "react-hooks/purity": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".data/**",
    // the Remotion video package has its own toolchain
    "remotion/**",
  ]),
]);

export default eslintConfig;
