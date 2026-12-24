import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Código QR de terceros, copiado sin cambios.
    "lib/vendor/**",
    // Portal La ruta y panel privado. Son páginas sueltas en JavaScript, con su propio paquete.
    "la-ruta/**",
    "panel/**",
  ]),
]);

export default eslintConfig;
