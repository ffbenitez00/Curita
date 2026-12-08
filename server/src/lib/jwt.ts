import { SignJWT, jwtVerify } from 'jose';

export type TokenPayload = { sub: string };

export interface TokenService {
  sign(payload: TokenPayload): Promise<string>;
  verify(token: string): Promise<TokenPayload>;
}

const UNIT_FACTORS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

export function durationToSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) {
    throw new Error(`JWT_EXPIRES_IN inválido: "${value}".`);
  }
  const amount = Number(match[1]);
  const factor = UNIT_FACTORS[match[2]];
  return amount * factor;
}

export function createTokenService(input: {
  secret: string;
  expiresIn: string;
}): TokenService {
  const key = new TextEncoder().encode(input.secret);

  return {
    async sign({ sub }) {
      return new SignJWT({})
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(sub)
        .setIssuedAt()
        .setExpirationTime(input.expiresIn)
        .sign(key);
    },
    async verify(token) {
      const { payload } = await jwtVerify(token, key, {
        algorithms: ['HS256'],
      });
      if (typeof payload.sub !== 'string') {
        throw new Error('Token sin subject.');
      }
      return { sub: payload.sub };
    },
  };
}
