// The 6-digit access code of the tech rider: RIDER_CODE (CI secret) or resources/private/rider.code.
import { existsSync, readFileSync } from 'node:fs';

const CODE_FILE = 'resources/private/rider.code';

export function riderCode() {
  const code = process.env.RIDER_CODE?.trim() || (existsSync(CODE_FILE) && readFileSync(CODE_FILE, 'utf8').trim());
  if (!code || !/^\d{6}$/.test(code)) throw new Error(`rider: set RIDER_CODE or put a 6-digit code in ${CODE_FILE}`);
  return code;
}
