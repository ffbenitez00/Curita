export default {
  '*.{ts,tsx}': [
    'npm --prefix client run lint:staged --',
    'npm --prefix client run format:staged --',
  ],
  '*.{js,mjs,cjs,css,json,md,html}': [
    'npm --prefix client run format:staged --',
  ],
};
