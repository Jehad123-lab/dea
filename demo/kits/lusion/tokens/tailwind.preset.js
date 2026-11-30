// Tailwind preset extracted by DEA. Use: presets: [require('./tailwind.preset.js')] (or import it in tailwind.config.js)
// It points at the CSS variables in tokens.css, so import tokens.css once in your app.
/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
      "colors": {
        "background": "var(--color-background)",
        "text": "var(--color-text)",
        "neutral-1": "var(--color-neutral-1)",
        "neutral-2": "var(--color-neutral-2)",
        "neutral-3": "var(--color-neutral-3)",
        "neutral-4": "var(--color-neutral-4)",
        "neutral-5": "var(--color-neutral-5)",
        "neutral-6": "var(--color-neutral-6)"
      },
      "fontFamily": {
        "primary": "var(--font-primary)"
      },
      "fontSize": {
        "12": "var(--text-12)",
        "13": "var(--text-13)",
        "14": "var(--text-14)",
        "18": "var(--text-18)",
        "26": "var(--text-26)",
        "36": "var(--text-36)",
        "38": "var(--text-38)",
        "49": "var(--text-49)",
        "50": "var(--text-50)"
      },
      "transitionDuration": {
        "400ms": "var(--duration-400ms)",
        "500ms": "var(--duration-500ms)",
        "300ms": "var(--duration-300ms)",
        "100ms": "var(--duration-100ms)",
        "200ms": "var(--duration-200ms)",
        "250ms": "var(--duration-250ms)",
        "3000ms": "var(--duration-3000ms)",
        "600ms": "var(--duration-600ms)"
      },
      "transitionTimingFunction": {
        "custom-1": "var(--ease-custom-1)",
        "custom-2": "var(--ease-custom-2)",
        "custom-3": "var(--ease-custom-3)",
        "custom-4": "var(--ease-custom-4)",
        "expo-out": "var(--ease-expo-out)",
        "custom-5": "var(--ease-custom-5)",
        "custom-6": "var(--ease-custom-6)"
      }
    },
  },
};
