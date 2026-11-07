import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: ['.next/**', '.next-cms-qa/**', 'out/**', 'build/**', 'next-env.d.ts'],
  },
  {
    files: [
      'app/(admin)/email-templates/page.tsx',
      'app/(admin)/storage/page.tsx',
      'app/(admin)/website-cms/site-chrome/page.tsx',
      'components/public-navbar.tsx',
    ],
    rules: {
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
];
