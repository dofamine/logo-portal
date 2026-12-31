import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

export const PORTAL_PRIMARY_COLORS = {
  light: '#9d376d',
  dark: '#e5a1c9',
} as const;

export const LogoPortalPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#fcf2f8',
      100: '#f7e1ee',
      200: '#f1cee2',
      300: '#ebb7d5',
      400: PORTAL_PRIMARY_COLORS.dark,
      500: '#cf79ab',
      600: '#b84f89',
      700: PORTAL_PRIMARY_COLORS.light,
      800: '#7d2b57',
      900: '#622143',
      950: '#3e122a',
    },
    colorScheme: {
      dark: {
        primary: {
          color: '{primary.400}',
          contrastColor: '{zinc.950}',
          hoverColor: '{primary.300}',
          activeColor: '{primary.200}',
        },
        surface: {
          0: '#ffffff',
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e4e4e7',
          300: '#d4d4d8',
          400: '#a1a1aa',
          500: '#71717a',
          600: '#52525b',
          700: '#3f3f46',
          800: '#27272a',
          900: '#141416',
          950: '#09090b',
        },
        highlight: {
          background: 'color-mix(in srgb, {primary.400} 14%, transparent)',
          focusBackground: 'color-mix(in srgb, {primary.400} 22%, transparent)',
          color: '{primary.300}',
          focusColor: '{primary.200}',
        },
      },
      light: {
        primary: {
          color: '{primary.700}',
          contrastColor: '#ffffff',
          hoverColor: '{primary.800}',
          activeColor: '{primary.900}',
        },
        surface: {
          0: '#ffffff',
          50: '{zinc.50}',
          100: '{zinc.100}',
          200: '{zinc.200}',
          300: '{zinc.300}',
          400: '{zinc.400}',
          500: '{zinc.500}',
          600: '{zinc.600}',
          700: '{zinc.700}',
          800: '{zinc.800}',
          900: '{zinc.900}',
          950: '{zinc.950}',
        },
        highlight: {
          background: '{primary.100}',
          focusBackground: '{primary.200}',
          color: '{primary.800}',
          focusColor: '{primary.900}',
        },
      },
    },
  },
});
