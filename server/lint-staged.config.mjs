const dir = import.meta.dirname;
const prefix = `npm --prefix "${dir}"`;

export default {
  '*.ts': [`${prefix} run lint:staged --`, `${prefix} run format:staged --`],
  '*.{js,mjs,cjs,css,json,md,html,yml,yaml}': [
    `${prefix} run format:staged --`,
  ],
};
