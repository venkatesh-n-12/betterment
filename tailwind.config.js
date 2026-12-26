/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        institutional: {
          bg: '#0B1120',
          surface: '#111827',
          elevated: '#161F31',
          border: '#1F2937',
          emerald: '#10B981',
          coral: '#EF4444',
          blue: '#3B82F6',
        },
      },
      boxShadow: {
        glass: '0 20px 50px -12px rgba(0, 0, 0, 0.5)',
        card: '0 1px 3px 0 rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255, 255, 255, 0.03)',
      },
    },
  },
  plugins: [],
};
