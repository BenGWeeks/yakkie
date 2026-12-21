import js from "@eslint/js";
import globals from "globals";
import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
import security from "eslint-plugin-security";

export default [
  {
    ignores: [
      "**/.next/**",
      "mobile/android/**",
      "mobile/ios/**",
      "**/dist/**",
      "**/out/**",
      "**/.expo/**",
      "**/next-env.d.ts",
      "**/coverage/**",
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended.map((config) => ({
    ...config,
    files: ["**/*.{ts,tsx}"],
  })),
  {
    files: ["**/*.tsx"],
    plugins: { "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  {
    files: ["mobile/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            'JSXElement[openingElement.name.name="View"] > JSXExpressionContainer > Literal[value=" "]',
          message:
            "Wrap text in Text. Use a layout gap for spacing inside View.",
        },
      ],
    },
  },
  {
    files: ["website/**/*.{js,ts,tsx}"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["tests/*.js", "**/*.mjs", "eslint.config.js"],
    languageOptions: { globals: globals.node },
  },
  {
    ...security.configs.recommended,
    rules: {
      ...security.configs.recommended.rules,
      "security/detect-object-injection": "off",
      "security/detect-eval-with-expression": "error",
      "security/detect-unsafe-regex": "error",
      "security/detect-bidi-characters": "error",
    },
  },
  // Test fixtures and output trees are selected dynamically.
  {
    files: ["tests/*.js"],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
];
