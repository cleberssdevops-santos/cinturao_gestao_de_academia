/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        kp: {
          red: 'rgb(var(--kp-brand-rgb, 230 57 23) / <alpha-value>)',
          'red-dark': 'rgb(var(--kp-brand-dark-rgb, 201 47 17) / <alpha-value>)',
          sidebar: 'rgb(var(--kp-sidebar-rgb, 10 10 10) / <alpha-value>)',
          'brand-on-sidebar':
            'rgb(var(--kp-brand-on-sidebar-rgb, 230 57 23) / <alpha-value>)',
          black: 'rgb(var(--kp-sidebar-rgb, 10 10 10) / <alpha-value>)',
          charcoal: '#141414',
          surface: '#1C1C1E',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(0, 0, 0, 0.06)',
      },
    },
  },
  plugins: [],
};
