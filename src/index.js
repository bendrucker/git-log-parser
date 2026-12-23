import { parseStream } from './parse.js';
import * as fieldsModule from './fields.js';

const fields = fieldsModule.config;

export function parse(config, options) {
  return parseStream(config, options);
}

export { fields };
export default { parse, fields };
