import js from "@eslint/js";
import tseslint from "typescript-eslint";

const COLOUR_FN = "\\b(rgba?|hsla?|oklch)\\(";
const HEX = "^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$";
const STYLE_PROP = "^(fontSize|color|backgroundColor|borderColor)$";
const MSG = "No raw colours or font sizes in screens: use theme classes or ui-tokens (TP-003 section 3).";

// Selectors for UI1c; exported so the test can check them against the allowlist.
export const colourSelectors = [
  `Literal[value=/${HEX}/]`,
  `Literal[value=/${COLOUR_FN}/i]`,
  `TemplateElement[value.raw=/${COLOUR_FN}/i]`,
  `Property[key.name=/${STYLE_PROP}/][value.type='Literal'][value.raw=/^[0-9.]+$/]`,
].map((selector) => ({ selector, message: MSG }));

export const screenFiles = ["apps/mobile/src/**/*.tsx"];
export const screenIgnores = ["apps/mobile/src/components/ui/**", "**/*.test.tsx"];

// Legacy files that still break the rule; shrinks to empty in UI2a-UI2d.
// scripts/colour-allowlist.test.mjs fails if a listed file has no violations left.
export const legacyColourAllowlist = [
  "apps/mobile/src/ProfileForm.tsx",
  "apps/mobile/src/app/(tabs)/log.tsx",
  "apps/mobile/src/app/checkin.tsx",
  "apps/mobile/src/app/health.tsx",
  "apps/mobile/src/app/progress.tsx",
  "apps/mobile/src/app/scan/[id].tsx",
  "apps/mobile/src/app/scan/index.tsx",
  "apps/mobile/src/app/session/[id].tsx",
  "apps/mobile/src/app/settings.tsx",
  "apps/mobile/src/coach/CoachScreen.tsx",
  "apps/mobile/src/export/ExportActions.tsx",
  "apps/mobile/src/learn/ChannelsScreen.tsx",
  "apps/mobile/src/learn/LearnScreen.tsx",
  "apps/mobile/src/log/Pain.tsx",
  "apps/mobile/src/log/Picker.tsx",
  "apps/mobile/src/log/Rest.tsx",
  "apps/mobile/src/log/Session.tsx",
  "apps/mobile/src/progress/Charts.tsx",
  "apps/mobile/src/progress/NutritionCard.tsx",
  "apps/mobile/src/run/RunDetail.tsx",
  "apps/mobile/src/run/Tracker.tsx",
  "apps/mobile/src/ui.tsx",
];

// D-23 guard (TP-005 1.4): limits live in knowledge records or settings, not in these folders. Plain numbers other than
// 0, 1 and -1 fail, and so do named numeric constants (no-magic-numbers allows `const X = 5`, so a selector adds that).
// Calendar and unit facts live in packages/core/src/units.ts, which is outside these folders.
export const magicNumberFolders = [
  "packages/core/src/validate/**/*.ts",
  "packages/core/src/compose/**/*.ts",
  "packages/core/src/plan/**/*.ts",
  "packages/core/src/safety/**/*.ts",
  "packages/core/src/pose/**/*.ts",
];
export const magicNumberIgnores = ["**/*.test.ts", "**/fixtures.ts"];
const NAMED_NUMBER = "VariableDeclarator > Literal[raw=/^(?![01]$)[0-9]/]";
export const magicNumberRules = {
  "no-magic-numbers": ["error", { ignore: [0, 1, -1], detectObjects: true, ignoreDefaultValues: false }],
  "no-restricted-syntax": [
    "error",
    { selector: NAMED_NUMBER, message: "No named numeric constants here: read the limit from a knowledge record or a setting (D-23), or use units.ts." },
  ],
};

// Legacy files that still hold plan numbers; they go when the composer (C22), adaptation (C23) and the pain model
// replace them. Do not add to this list.
export const legacyMagicNumberFiles = [
  "packages/core/src/plan/generate.ts",
  "packages/core/src/plan/adapt.ts",
  "packages/core/src/plan/history.ts", // hard set = RPE 7 or more: needs a record (C23)
  "packages/core/src/safety/pain-monitor.ts",
];

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", ".expo/**", "workers/**", ".claude/**"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: screenFiles,
    ignores: screenIgnores,
    rules: { "no-restricted-syntax": ["error", ...colourSelectors] },
  },
  {
    files: magicNumberFolders,
    ignores: [...magicNumberIgnores, ...legacyMagicNumberFiles],
    rules: magicNumberRules,
  },
  {
    // escape glob characters in route paths like (tabs) and [id]
    files: legacyColourAllowlist.map((p) => p.replace(/[()[\]]/g, "\\$&")),
    rules: { "no-restricted-syntax": "off" },
  },
);
