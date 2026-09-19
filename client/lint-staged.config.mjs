const dir = import.meta.dirname;
const prefix = `npm --prefix "${dir}"`;

export default {
  '*.{ts,tsx}': [
    `${prefix} run lint:staged --`,
    `${prefix} run format:staged --`,
  ],
  '*.{js,mjs,cjs,css,json,md,html}': [`${prefix} run format:staged --`],
};
