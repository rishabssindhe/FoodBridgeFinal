/**
 * FoodSetu design tokens.
 * Every existing page already uses Tailwind's green / gray / blue / red / yellow
 * classes. Instead of rewriting thousands of class names (and risking the logic),
 * we re-define what those names MEAN here, so the whole app picks up the new
 * identity: peepal-leaf green, marigold, river blue, chilli red, sage-grey neutrals.
 */
const peepal = {
  50: '#EEF6F1', 100: '#D7EADF', 200: '#B0D4BF', 300: '#80B89B', 400: '#51987A',
  500: '#2F7D59', 600: '#1F6547', 700: '#184F38', 800: '#133F2D', 900: '#0E2F22',
};
const sage = {
  50: '#F6F7F3', 100: '#ECEEE8', 200: '#DEE1D8', 300: '#C5CABF', 400: '#9AA194',
  500: '#6F776A', 600: '#555D51', 700: '#3D443A', 800: '#272D25', 900: '#171B16',
};
const marigold = {
  50: '#FFF8E5', 100: '#FEEDBA', 200: '#FCDD84', 300: '#F8C74A', 400: '#F2B21D',
  500: '#E39D08', 600: '#BD7C04', 700: '#8F5C07', 800: '#6B4509', 900: '#4A3009',
};
const saffron = {
  50: '#FFF3EA', 100: '#FFE1CB', 200: '#FDC39A', 300: '#F99E62', 400: '#F07B34',
  500: '#DF6015', 600: '#BC4A0E', 700: '#93390F', 800: '#702E11', 900: '#4B200D',
};
const river = {
  50: '#EEF4FA', 100: '#DCE8F4', 200: '#B7CFE6', 300: '#8AB0D6', 400: '#5C8FC3',
  500: '#3C73AC', 600: '#2D5C90', 700: '#254A75', 800: '#1D3B5C', 900: '#152B44',
};
const chilli = {
  50: '#FDF1EF', 100: '#FADDD8', 200: '#F2B9B0', 300: '#E8918A', 400: '#DB6A5E',
  500: '#C94C3C', 600: '#AE3B2D', 700: '#8D2F24', 800: '#6D251D', 900: '#4B1A15',
};
const plum = {
  50: '#F6F1F8', 100: '#EADFF0', 200: '#D5BFE0', 300: '#B996CA', 400: '#9A6DAF',
  500: '#7F4E95', 600: '#693E7C', 700: '#543263', 800: '#41284D', 900: '#2D1B36',
};

module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"Instrument Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        green: peepal,
        emerald: peepal,
        teal: peepal,
        gray: sage,
        slate: sage,
        zinc: sage,
        neutral: sage,
        yellow: marigold,
        amber: marigold,
        orange: saffron,
        blue: river,
        sky: river,
        indigo: river,
        red: chilli,
        rose: chilli,
        violet: plum,
        purple: plum,
        peepal,
        marigold,
        ink: '#171B16',
      },
      borderRadius: {
        lg: '10px',
        xl: '12px',
        '2xl': '16px',
        '3xl': '22px',
      },
      boxShadow: {
        sm: '0 1px 0 rgb(23 27 22 / 0.04)',
        md: '0 4px 14px -6px rgb(23 27 22 / 0.18)',
        lg: '0 14px 30px -14px rgb(23 27 22 / 0.28)',
        xl: '0 28px 60px -24px rgb(23 27 22 / 0.40)',
      },
    },
  },
  plugins: [],
};
