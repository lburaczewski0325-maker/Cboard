import { DexBuilder } from './dexAssembler.ts';
import { emitVaultCryptoTranslatorClasses } from './dex/dexCryptoAndVault.ts';
import { emitImeServiceClasses } from './dex/dexImeService.ts';
import { emitMainActivityClasses } from './dex/dexMainActivity.ts';
import { DEMO_PEER_SEEDS } from './crypto.ts';

export interface DexCompileOptions {
  serverUrl: string;
  version: string;
  defaultSavedKeysLines?: string;
}

function jwkPointToCey1(xB64Url: string, yB64Url: string): string {
  const x = Buffer.from(xB64Url, 'base64url');
  const y = Buffer.from(yB64Url, 'base64url');
  if (x.length !== 32 || y.length !== 32) {
    throw new Error('Invalid P-256 JWK coordinates');
  }
  const raw65 = Buffer.concat([Buffer.from([0x04]), x, y]);
  return `CEY1:${raw65.toString('base64url')}`;
}

export function buildDefaultSavedKeysLines(): string {
  return DEMO_PEER_SEEDS.map((seed) => {
    const pub = jwkPointToCey1(seed.privateKeyJwk.x!, seed.privateKeyJwk.y!);
    return `${seed.label}\t${pub}`;
  }).join('\n');
}

export function buildCeyboardDexProgram(opts: DexCompileOptions): Uint8Array {
  const cleanServerUrl = opts.serverUrl.replace(/\/+$/, '');
  const defaultSavedKeysLines = opts.defaultSavedKeysLines ?? buildDefaultSavedKeysLines();

  const dex = new DexBuilder();
  emitVaultCryptoTranslatorClasses(dex, {
    serverUrl: cleanServerUrl,
    version: opts.version,
    defaultSavedKeysLines,
  });
  emitImeServiceClasses(dex, {
    serverUrl: cleanServerUrl,
    version: opts.version,
  });
  emitMainActivityClasses(dex, {
    serverUrl: cleanServerUrl,
    version: opts.version,
  });

  return dex.build();
}
