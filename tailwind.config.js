/** @type {import('tailwindcss').Config} */
// Without the blue tint of the default gray, surfaces stay neutral in both themes.
const neutralGray = {
  50: '#fafafa',
  100: '#f3f3f5',
  200: '#e6e6ea',
  300: '#d0d0d6',
  400: '#9b9ba4',
  500: '#6b6b75',
  600: '#4b4b54',
  700: '#3a3a3f',
  800: '#242427',
  900: '#191919',
  950: '#111111',
}

module.exports = {
  darkMode: ['class'],
  content: ['./src/**/*.{js,jsx,ts,tsx}', './index.html'],
  theme: {
    extend: {
      colors: {
        primary: '#6366f1',
        gray: neutralGray,
        slate: neutralGray,
      },
      keyframes: {
        // Shows which row the user comes back to.
        rowBack: {
          '0%, 30%': { backgroundColor: 'rgb(156 163 175 / 0.2)' },
        },
        'accordion-down': {
          from: { height: 0 },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: 0 },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
      transitionDuration: {
        0: '0ms',
      },
      padding: {
        0.8: '0.2rem',
      },
      spacing: {
        // The edges of a phone, see `index.css`.
        gutter: 'var(--gutter)',
        column: 'var(--column)',
      },
      width: {
        3.5: '0.875rem',
        5.5: '1.375rem',
        15: '3.75rem',
        18: '4.5rem',
        70: '17.5rem',
        75: '18.75rem',
        84: '21rem',
        85: '21.25rem',
        100: '25rem',
        116: '29rem',
        150: '37.5rem',
        160: '40rem',
        200: '50rem',
      },
      height: {
        3.5: '0.875rem',
        5.5: '1.375rem',
        15: '3.75rem',
        18: '4.5rem',
        22: '5.5rem',
        112: '28rem',
        120: '30rem',
        152: '38rem',
      },
      borderWidth: {
        3: '3px',
      },
      screens: {
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1536px',
        dic3: '1100px',
        dic4: '1440px',
      },
    },
  },
  variants: {
    extend: {
      visibility: ['hover', 'group-hover'],
      textOpacity: ['dark'],
      backgroundOpacity: ['dark'],
    },
  },
  plugins: [
    // The site of a phone. `src/index.tsx` sets the class.
    ({ addVariant }) => {
      addVariant('phone', 'html.phone &')
      // A phone that lies on its side, see `useIsLow`.
      addVariant('low', '@media (orientation: landscape) and (max-height: 480px)')
      // Not even all of the lines above the keys fit at their usual size there.
      addVariant('tight', '@media (orientation: landscape) and (max-height: 339px)')
      // A page that is wider than a phone that is held upright.
      // The dialog for a donation on a computer. On a phone, it is always the narrow one.
      addVariant('big', '@media (min-width: 850px) { html:not(.phone) & }')
      addVariant('small', ['@media (max-width: 849.98px)', 'html.phone &'])
      addVariant('wide', '@media (min-width: 600px)')
    },
    require('@headlessui/tailwindcss'),
    require('@tailwindcss/forms'),
    require('tailwindcss-animate'),
  ],
}
