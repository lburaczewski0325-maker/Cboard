import type { DexBuilder } from '../dexAssembler.ts';

// Fixed 26-byte X.509 SubjectPublicKeyInfo ASN.1 header for uncompressed EC P-256 (secp256r1)
const P256_SPKI_HEADER = [
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01,
  0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
];

const OFFLINE_EN_ES_PAIRS: Array<[string, string]> = [
  ['hello', 'hola'],
  ['hi', 'hola'],
  ['hey', 'oye'],
  ['good', 'bueno'],
  ['morning', 'mañana'],
  ['night', 'noche'],
  ['how', 'cómo'],
  ['are', 'estás'],
  ['you', 'tú'],
  ['i', 'yo'],
  ['am', 'estoy'],
  ['we', 'nosotros'],
  ['meeting', 'reunión'],
  ['meet', 'encontrar'],
  ['today', 'hoy'],
  ['tomorrow', 'mañana'],
  ['tonight', 'esta noche'],
  ['please', 'por favor'],
  ['thanks', 'gracias'],
  ['thank', 'gracias'],
  ['yes', 'sí'],
  ['no', 'no'],
  ['ok', 'vale'],
  ['sorry', 'lo siento'],
  ['where', 'dónde'],
  ['when', 'cuándo'],
  ['what', 'qué'],
  ['who', 'quién'],
  ['why', 'por qué'],
  ['secret', 'secreto'],
  ['message', 'mensaje'],
  ['key', 'clave'],
  ['safe', 'seguro'],
  ['secure', 'seguro'],
  ['encrypted', 'cifrado'],
  ['encrypt', 'cifrar'],
  ['decrypt', 'descifrar'],
  ['send', 'enviar'],
  ['now', 'ahora'],
  ['later', 'luego'],
  ['soon', 'pronto'],
  ['home', 'casa'],
  ['work', 'trabajo'],
  ['friend', 'amigo'],
  ['love', 'amor'],
  ['bye', 'adiós'],
];

export function emitVaultCryptoTranslatorClasses(
  dex: DexBuilder,
  opts: { serverUrl: string; version: string; defaultSavedKeysLines: string }
) {
  // ==========================================================================
  // 1. CeyboardVault (SharedPreferences + Clipboard + DP + Drawable + Toast)
  // ==========================================================================
  const vault = dex.defineClass({
    descriptor: 'Lcom/ceyboard/ime/CeyboardVault;',
    superDescriptor: 'Ljava/lang/Object;',
    accessFlags: 0x0001,
  });

  // prefs(Context) -> SharedPreferences
  vault.addMethod({
    name: 'prefs',
    params: ['Landroid/content/Context;'],
    ret: 'Landroid/content/SharedPreferences;',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.constStr(a.v(0), 'ceyboard_vault');
      a.constInt(a.v(1), 0);
      a.invokeVirtual(
        [a.p(0), a.v(0), a.v(1)],
        'Landroid/content/Context;',
        'getSharedPreferences',
        ['Ljava/lang/String;', 'I'],
        'Landroid/content/SharedPreferences;'
      );
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // ensureDefaults(Context) -> void
  vault.addMethod({
    name: 'ensureDefaults',
    params: ['Landroid/content/Context;'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 4,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'prefs',
        ['Landroid/content/Context;'],
        'Landroid/content/SharedPreferences;'
      );
      a.moveResultObj(a.v(0));
      a.constStr(a.v(1), 'saved_keys');
      a.constNull(a.v(2));
      a.invokeInterface(
        [a.v(0), a.v(1), a.v(2)],
        'Landroid/content/SharedPreferences;',
        'getString',
        ['Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(2));
      a.ifNez(a.v(2), 'has_keys');

      a.invokeInterface(
        [a.v(0)],
        'Landroid/content/SharedPreferences;',
        'edit',
        [],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.moveResultObj(a.v(1));
      a.constStr(a.v(2), 'saved_keys');
      a.constStr(a.v(3), opts.defaultSavedKeysLines);
      a.invokeInterface(
        [a.v(1), a.v(2), a.v(3)],
        'Landroid/content/SharedPreferences$Editor;',
        'putString',
        ['Ljava/lang/String;', 'Ljava/lang/String;'],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.constStr(a.v(2), 'auto_clear');
      a.constInt(a.v(3), 1);
      a.invokeInterface(
        [a.v(1), a.v(2), a.v(3)],
        'Landroid/content/SharedPreferences$Editor;',
        'putBoolean',
        ['Ljava/lang/String;', 'Z'],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.constStr(a.v(2), 'number_row');
      a.constInt(a.v(3), 1);
      a.invokeInterface(
        [a.v(1), a.v(2), a.v(3)],
        'Landroid/content/SharedPreferences$Editor;',
        'putBoolean',
        ['Ljava/lang/String;', 'Z'],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.constStr(a.v(2), 'server_url');
      a.constStr(a.v(3), opts.serverUrl);
      a.invokeInterface(
        [a.v(1), a.v(2), a.v(3)],
        'Landroid/content/SharedPreferences$Editor;',
        'putString',
        ['Ljava/lang/String;', 'Ljava/lang/String;'],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.invokeInterface([a.v(1)], 'Landroid/content/SharedPreferences$Editor;', 'commit', [], 'Z');

      a.label('has_keys');
      a.retVoid();
    },
  });

  // getBool(Context, String key, boolean def) -> boolean
  vault.addMethod({
    name: 'getBool',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'],
    ret: 'Z',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'prefs',
        ['Landroid/content/Context;'],
        'Landroid/content/SharedPreferences;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0), a.p(1), a.p(2)],
        'Landroid/content/SharedPreferences;',
        'getBoolean',
        ['Ljava/lang/String;', 'Z'],
        'Z'
      );
      a.moveResult(a.v(0));
      a.ret(a.v(0));
    },
  });

  // setBool(Context, String key, boolean val) -> void
  vault.addMethod({
    name: 'setBool',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'prefs',
        ['Landroid/content/Context;'],
        'Landroid/content/SharedPreferences;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0)],
        'Landroid/content/SharedPreferences;',
        'edit',
        [],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0), a.p(1), a.p(2)],
        'Landroid/content/SharedPreferences$Editor;',
        'putBoolean',
        ['Ljava/lang/String;', 'Z'],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.invokeInterface([a.v(0)], 'Landroid/content/SharedPreferences$Editor;', 'apply', [], 'V');
      a.retVoid();
    },
  });

  // getInt(Context, String key, int def) -> int
  vault.addMethod({
    name: 'getInt',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;', 'I'],
    ret: 'I',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'prefs',
        ['Landroid/content/Context;'],
        'Landroid/content/SharedPreferences;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0), a.p(1), a.p(2)],
        'Landroid/content/SharedPreferences;',
        'getInt',
        ['Ljava/lang/String;', 'I'],
        'I'
      );
      a.moveResult(a.v(0));
      a.ret(a.v(0));
    },
  });

  // setInt(Context, String key, int val) -> void
  vault.addMethod({
    name: 'setInt',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;', 'I'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'prefs',
        ['Landroid/content/Context;'],
        'Landroid/content/SharedPreferences;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0)],
        'Landroid/content/SharedPreferences;',
        'edit',
        [],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0), a.p(1), a.p(2)],
        'Landroid/content/SharedPreferences$Editor;',
        'putInt',
        ['Ljava/lang/String;', 'I'],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.invokeInterface([a.v(0)], 'Landroid/content/SharedPreferences$Editor;', 'apply', [], 'V');
      a.retVoid();
    },
  });

  // getStr(Context, String key, String def) -> String
  vault.addMethod({
    name: 'getStr',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'prefs',
        ['Landroid/content/Context;'],
        'Landroid/content/SharedPreferences;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0), a.p(1), a.p(2)],
        'Landroid/content/SharedPreferences;',
        'getString',
        ['Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // setStr(Context, String key, String val) -> void
  vault.addMethod({
    name: 'setStr',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'prefs',
        ['Landroid/content/Context;'],
        'Landroid/content/SharedPreferences;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0)],
        'Landroid/content/SharedPreferences;',
        'edit',
        [],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.moveResultObj(a.v(0));
      a.invokeInterface(
        [a.v(0), a.p(1), a.p(2)],
        'Landroid/content/SharedPreferences$Editor;',
        'putString',
        ['Ljava/lang/String;', 'Ljava/lang/String;'],
        'Landroid/content/SharedPreferences$Editor;'
      );
      a.invokeInterface([a.v(0)], 'Landroid/content/SharedPreferences$Editor;', 'commit', [], 'Z');
      a.retVoid();
    },
  });

  // getSavedLines(Context) -> String[]
  vault.addMethod({
    name: 'getSavedLines',
    params: ['Landroid/content/Context;'],
    ret: '[Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 4,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'ensureDefaults',
        ['Landroid/content/Context;'],
        'V'
      );
      a.constStr(a.v(0), 'saved_keys');
      a.constStr(a.v(1), '');
      a.invokeStatic(
        [a.p(0), a.v(0), a.v(1)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'getStr',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'empty');
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(1));
      a.ifEqz(a.v(1), 'empty');
      a.constStr(a.v(2), '\n');
      a.invokeVirtual(
        [a.v(0), a.v(2)],
        'Ljava/lang/String;',
        'split',
        ['Ljava/lang/String;'],
        '[Ljava/lang/String;'
      );
      a.moveResultObj(a.v(3));
      a.retObj(a.v(3));

      a.label('empty');
      a.constInt(a.v(1), 0);
      a.newArray(a.v(2), a.v(1), '[Ljava/lang/String;');
      a.retObj(a.v(2));
    },
  });

  // getSelectedLinePart(Context, int partIndex) -> String (0=label, 1=pubKey, or null)
  vault.addMethod({
    name: 'getSelectedLinePart',
    params: ['Landroid/content/Context;', 'I'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 5,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'getSavedLines',
        ['Landroid/content/Context;'],
        '[Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.arrayLength(a.v(1), a.v(0));
      a.ifEqz(a.v(1), 'none');
      a.constStr(a.v(2), 'selected_key_idx');
      a.constInt(a.v(3), 0);
      a.invokeStatic(
        [a.p(0), a.v(2), a.v(3)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'getInt',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'I'],
        'I'
      );
      a.moveResult(a.v(2));
      a.ifLtz(a.v(2), 'clamp_zero');
      a.ifLt(a.v(2), a.v(1), 'idx_ok');
      a.label('clamp_zero');
      a.constInt(a.v(2), 0);
      a.label('idx_ok');
      a.agetObj(a.v(3), a.v(0), a.v(2));
      a.constStr(a.v(4), '\t');
      a.invokeVirtual(
        [a.v(3), a.v(4)],
        'Ljava/lang/String;',
        'split',
        ['Ljava/lang/String;'],
        '[Ljava/lang/String;'
      );
      a.moveResultObj(a.v(3));
      a.arrayLength(a.v(1), a.v(3));
      a.constInt(a.v(4), 2);
      a.ifLt(a.v(1), a.v(4), 'none');
      a.agetObj(a.v(0), a.v(3), a.p(1));
      a.retObj(a.v(0));
      a.label('none');
      a.constNull(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // addKeyEntry(Context, String label, String pubKey) -> boolean
  vault.addMethod({
    name: 'addKeyEntry',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'Z',
    accessFlags: 0x0009,
    locals: 6,
    build(a) {
      a.ifEqz(a.p(2), 'fail');
      a.invokeVirtual([a.p(2)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constStr(a.v(1), 'CEY1:');
      a.invokeVirtual(
        [a.v(0), a.v(1)],
        'Ljava/lang/String;',
        'startsWith',
        ['Ljava/lang/String;'],
        'Z'
      );
      a.moveResult(a.v(1));
      a.ifEqz(a.v(1), 'fail');
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(1));
      a.constInt(a.v(2), 70);
      a.ifLt(a.v(1), a.v(2), 'fail');

      a.ifEqz(a.p(1), 'default_label');
      a.invokeVirtual([a.p(1)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(1));
      a.invokeVirtual([a.v(1)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(2));
      a.ifNez(a.v(2), 'have_label');
      a.label('default_label');
      a.constStr(a.v(1), 'Contact');
      a.label('have_label');
      a.constStr(a.v(2), '\t');
      a.constStr(a.v(3), ' ');
      a.invokeVirtual(
        [a.v(1), a.v(2), a.v(3)],
        'Ljava/lang/String;',
        'replace',
        ['Ljava/lang/CharSequence;', 'Ljava/lang/CharSequence;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(1));
      a.constStr(a.v(2), '\n');
      a.invokeVirtual(
        [a.v(1), a.v(2), a.v(3)],
        'Ljava/lang/String;',
        'replace',
        ['Ljava/lang/CharSequence;', 'Ljava/lang/CharSequence;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(1));

      a.newInstance(a.v(2), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(2)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual(
        [a.v(2), a.v(1)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );
      a.constStr(a.v(3), '\t');
      a.invokeVirtual(
        [a.v(2), a.v(3)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );
      a.invokeVirtual(
        [a.v(2), a.v(0)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );

      a.constStr(a.v(3), 'saved_keys');
      a.constStr(a.v(4), '');
      a.invokeStatic(
        [a.p(0), a.v(3), a.v(4)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'getStr',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(4));
      a.invokeVirtual([a.v(4)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(5));
      a.ifEqz(a.v(5), 'no_existing');
      a.constStr(a.v(5), '\n');
      a.invokeVirtual(
        [a.v(2), a.v(5)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );
      a.invokeVirtual(
        [a.v(2), a.v(4)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );
      a.label('no_existing');
      a.invokeVirtual([a.v(2)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(2));
      a.constStr(a.v(3), 'saved_keys');
      a.invokeStatic(
        [a.p(0), a.v(3), a.v(2)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'setStr',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'V'
      );
      a.constInt(a.v(0), 1);
      a.ret(a.v(0));

      a.label('fail');
      a.constInt(a.v(0), 0);
      a.ret(a.v(0));
    },
  });

  // deleteKeyAt(Context, int idx) -> void
  vault.addMethod({
    name: 'deleteKeyAt',
    params: ['Landroid/content/Context;', 'I'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 6,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'getSavedLines',
        ['Landroid/content/Context;'],
        '[Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.arrayLength(a.v(1), a.v(0));
      a.newInstance(a.v(2), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(2)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constInt(a.v(3), 0);
      a.label('loop');
      a.ifGe(a.v(3), a.v(1), 'done');
      a.ifEq(a.v(3), a.p(1), 'next');
      a.invokeVirtual([a.v(2)], 'Ljava/lang/StringBuilder;', 'length', [], 'I');
      a.moveResult(a.v(4));
      a.ifEqz(a.v(4), 'no_nl');
      a.constStr(a.v(4), '\n');
      a.invokeVirtual(
        [a.v(2), a.v(4)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );
      a.label('no_nl');
      a.agetObj(a.v(5), a.v(0), a.v(3));
      a.invokeVirtual(
        [a.v(2), a.v(5)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );
      a.label('next');
      a.addIntLit8(a.v(3), a.v(3), 1);
      a.goto('loop');

      a.label('done');
      a.invokeVirtual([a.v(2)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(2));
      a.constStr(a.v(3), 'saved_keys');
      a.invokeStatic(
        [a.p(0), a.v(3), a.v(2)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'setStr',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'V'
      );
      a.constStr(a.v(3), 'selected_key_idx');
      a.constInt(a.v(4), 0);
      a.invokeStatic(
        [a.p(0), a.v(3), a.v(4)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'setInt',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'I'],
        'V'
      );
      a.retVoid();
    },
  });

  // readClipboardText(Context) -> String
  vault.addMethod({
    name: 'readClipboardText',
    params: ['Landroid/content/Context;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 4,
    build(a) {
      a.tryCatch('try_start', 'try_end', 'catch_err', 'Ljava/lang/Throwable;');
      a.label('try_start');
      a.constStr(a.v(0), 'clipboard');
      a.invokeVirtual(
        [a.p(0), a.v(0)],
        'Landroid/content/Context;',
        'getSystemService',
        ['Ljava/lang/String;'],
        'Ljava/lang/Object;'
      );
      a.moveResultObj(a.v(0));
      a.checkCast(a.v(0), 'Landroid/content/ClipboardManager;');
      a.ifEqz(a.v(0), 'empty');
      a.invokeVirtual([a.v(0)], 'Landroid/content/ClipboardManager;', 'hasPrimaryClip', [], 'Z');
      a.moveResult(a.v(1));
      a.ifEqz(a.v(1), 'empty');
      a.invokeVirtual(
        [a.v(0)],
        'Landroid/content/ClipboardManager;',
        'getPrimaryClip',
        [],
        'Landroid/content/ClipData;'
      );
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'empty');
      a.invokeVirtual([a.v(0)], 'Landroid/content/ClipData;', 'getItemCount', [], 'I');
      a.moveResult(a.v(1));
      a.ifLez(a.v(1), 'empty');
      a.constInt(a.v(1), 0);
      a.invokeVirtual(
        [a.v(0), a.v(1)],
        'Landroid/content/ClipData;',
        'getItemAt',
        ['I'],
        'Landroid/content/ClipData$Item;'
      );
      a.moveResultObj(a.v(0));
      a.invokeVirtual(
        [a.v(0), a.p(0)],
        'Landroid/content/ClipData$Item;',
        'coerceToText',
        ['Landroid/content/Context;'],
        'Ljava/lang/CharSequence;'
      );
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'empty');
      a.invokeInterface([a.v(0)], 'Ljava/lang/CharSequence;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
      a.label('try_end');

      a.label('catch_err');
      a.moveException(a.v(0));
      a.label('empty');
      a.constStr(a.v(0), '');
      a.retObj(a.v(0));
    },
  });

  // clearClipboard(Context) -> void
  vault.addMethod({
    name: 'clearClipboard',
    params: ['Landroid/content/Context;'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 4,
    build(a) {
      a.tryCatch('try_start', 'try_end', 'catch_err', 'Ljava/lang/Throwable;');
      a.label('try_start');
      a.constStr(a.v(0), 'clipboard');
      a.invokeVirtual(
        [a.p(0), a.v(0)],
        'Landroid/content/Context;',
        'getSystemService',
        ['Ljava/lang/String;'],
        'Ljava/lang/Object;'
      );
      a.moveResultObj(a.v(0));
      a.checkCast(a.v(0), 'Landroid/content/ClipboardManager;');
      a.ifEqz(a.v(0), 'done');
      a.sget(a.v(1), 'Landroid/os/Build$VERSION;', 'SDK_INT', 'I');
      a.constInt(a.v(2), 28);
      a.ifLt(a.v(1), a.v(2), 'legacy_clear');
      a.invokeVirtual([a.v(0)], 'Landroid/content/ClipboardManager;', 'clearPrimaryClip', [], 'V');
      a.goto('done');
      a.label('legacy_clear');
      a.constStr(a.v(1), '');
      a.constStr(a.v(2), '');
      a.invokeStatic(
        [a.v(1), a.v(2)],
        'Landroid/content/ClipData;',
        'newPlainText',
        ['Ljava/lang/CharSequence;', 'Ljava/lang/CharSequence;'],
        'Landroid/content/ClipData;'
      );
      a.moveResultObj(a.v(1));
      a.invokeVirtual(
        [a.v(0), a.v(1)],
        'Landroid/content/ClipboardManager;',
        'setPrimaryClip',
        ['Landroid/content/ClipData;'],
        'V'
      );
      a.label('try_end');
      a.goto('done');
      a.label('catch_err');
      a.moveException(a.v(0));
      a.label('done');
      a.retVoid();
    },
  });

  // setClipboardText(Context, String text) -> void
  vault.addMethod({
    name: 'setClipboardText',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 3,
    build(a) {
      a.tryCatch('try_start', 'try_end', 'catch_err', 'Ljava/lang/Throwable;');
      a.label('try_start');
      a.constStr(a.v(0), 'clipboard');
      a.invokeVirtual(
        [a.p(0), a.v(0)],
        'Landroid/content/Context;',
        'getSystemService',
        ['Ljava/lang/String;'],
        'Ljava/lang/Object;'
      );
      a.moveResultObj(a.v(0));
      a.checkCast(a.v(0), 'Landroid/content/ClipboardManager;');
      a.ifEqz(a.v(0), 'done');
      a.constStr(a.v(1), 'Ceyboard');
      a.invokeStatic(
        [a.v(1), a.p(1)],
        'Landroid/content/ClipData;',
        'newPlainText',
        ['Ljava/lang/CharSequence;', 'Ljava/lang/CharSequence;'],
        'Landroid/content/ClipData;'
      );
      a.moveResultObj(a.v(1));
      a.invokeVirtual(
        [a.v(0), a.v(1)],
        'Landroid/content/ClipboardManager;',
        'setPrimaryClip',
        ['Landroid/content/ClipData;'],
        'V'
      );
      a.label('try_end');
      a.goto('done');
      a.label('catch_err');
      a.moveException(a.v(0));
      a.label('done');
      a.retVoid();
    },
  });

  // dp(Context, int dpVal) -> int
  vault.addMethod({
    name: 'dp',
    params: ['Landroid/content/Context;', 'I'],
    ret: 'I',
    accessFlags: 0x0009,
    locals: 3,
    build(a) {
      a.invokeVirtual(
        [a.p(0)],
        'Landroid/content/Context;',
        'getResources',
        [],
        'Landroid/content/res/Resources;'
      );
      a.moveResultObj(a.v(0));
      a.invokeVirtual(
        [a.v(0)],
        'Landroid/content/res/Resources;',
        'getDisplayMetrics',
        [],
        'Landroid/util/DisplayMetrics;'
      );
      a.moveResultObj(a.v(0));
      a.iget(a.v(0), a.v(0), 'Landroid/util/DisplayMetrics;', 'density', 'F');
      a.intToFloat(a.v(1), a.p(1));
      a.mulFloat(a.v(0), a.v(0), a.v(1));
      a.constFloat(a.v(1), 0.5);
      a.addFloat(a.v(0), a.v(0), a.v(1));
      a.floatToInt(a.v(0), a.v(0));
      a.constInt(a.v(1), 1);
      a.ifGe(a.v(0), a.v(1), 'ok');
      a.move(a.v(0), a.v(1));
      a.label('ok');
      a.ret(a.v(0));
    },
  });

  // pillBg(int fillColor, int radiusPx, int strokeWidthPx, int strokeColor) -> GradientDrawable
  vault.addMethod({
    name: 'pillBg',
    params: ['I', 'I', 'I', 'I'],
    ret: 'Landroid/graphics/drawable/GradientDrawable;',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.newInstance(a.v(0), 'Landroid/graphics/drawable/GradientDrawable;');
      a.invokeDirect([a.v(0)], 'Landroid/graphics/drawable/GradientDrawable;', '<init>', [], 'V');
      a.invokeVirtual(
        [a.v(0), a.p(0)],
        'Landroid/graphics/drawable/GradientDrawable;',
        'setColor',
        ['I'],
        'V'
      );
      a.intToFloat(a.v(1), a.p(1));
      a.invokeVirtual(
        [a.v(0), a.v(1)],
        'Landroid/graphics/drawable/GradientDrawable;',
        'setCornerRadius',
        ['F'],
        'V'
      );
      a.ifLez(a.p(2), 'no_stroke');
      a.invokeVirtual(
        [a.v(0), a.p(2), a.p(3)],
        'Landroid/graphics/drawable/GradientDrawable;',
        'setStroke',
        ['I', 'I'],
        'V'
      );
      a.label('no_stroke');
      a.retObj(a.v(0));
    },
  });

  // toast(Context, String) -> void
  vault.addMethod({
    name: 'toast',
    params: ['Landroid/content/Context;', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.constInt(a.v(0), 0);
      a.invokeStatic(
        [a.p(0), a.p(1), a.v(0)],
        'Landroid/widget/Toast;',
        'makeText',
        ['Landroid/content/Context;', 'Ljava/lang/CharSequence;', 'I'],
        'Landroid/widget/Toast;'
      );
      a.moveResultObj(a.v(0));
      a.invokeVirtual([a.v(0)], 'Landroid/widget/Toast;', 'show', [], 'V');
      a.retVoid();
    },
  });

  // ==========================================================================
  // 2. CeyboardCrypto (ECDH P-256 + SHA-256 + AES-GCM matching crypto.ts)
  // ==========================================================================
  const cryptoCls = dex.defineClass({
    descriptor: 'Lcom/ceyboard/ime/CeyboardCrypto;',
    superDescriptor: 'Ljava/lang/Object;',
    accessFlags: 0x0001,
  });

  // toB64Url(byte[]) -> String
  cryptoCls.addMethod({
    name: 'toB64Url',
    params: ['[B'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.constInt(a.v(0), 11); // URL_SAFE | NO_PADDING | NO_WRAP
      a.invokeStatic(
        [a.p(0), a.v(0)],
        'Landroid/util/Base64;',
        'encodeToString',
        ['[B', 'I'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // fromB64Url(String) -> byte[]
  cryptoCls.addMethod({
    name: 'fromB64Url',
    params: ['Ljava/lang/String;'],
    ret: '[B',
    accessFlags: 0x0009,
    locals: 2,
    build(a) {
      a.constInt(a.v(0), 11);
      a.invokeStatic(
        [a.p(0), a.v(0)],
        'Landroid/util/Base64;',
        'decode',
        ['Ljava/lang/String;', 'I'],
        '[B'
      );
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // fingerprint(String pubKey) -> String ("XXXX-YYYY")
  cryptoCls.addMethod({
    name: 'fingerprint',
    params: ['Ljava/lang/String;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 7,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.constStr(a.v(0), 'SHA-256');
      a.invokeStatic(
        [a.v(0)],
        'Ljava/security/MessageDigest;',
        'getInstance',
        ['Ljava/lang/String;'],
        'Ljava/security/MessageDigest;'
      );
      a.moveResultObj(a.v(0));
      a.invokeVirtual([a.p(0)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(1));
      a.constStr(a.v(2), 'UTF-8');
      a.invokeVirtual(
        [a.v(1), a.v(2)],
        'Ljava/lang/String;',
        'getBytes',
        ['Ljava/lang/String;'],
        '[B'
      );
      a.moveResultObj(a.v(1));
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/security/MessageDigest;', 'digest', ['[B'], '[B');
      a.moveResultObj(a.v(0)); // 32 bytes

      a.constStr(a.v(1), '0123456789ABCDEF');
      a.newInstance(a.v(2), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(2)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');

      a.constInt(a.v(3), 0); // i = 0..3
      a.label('loop');
      a.constInt(a.v(4), 4);
      a.ifGe(a.v(3), a.v(4), 'done_loop');
      a.constInt(a.v(4), 2);
      a.ifNe(a.v(3), a.v(4), 'no_dash');
      a.constInt(a.v(4), 45); // '-'
      a.invokeVirtual(
        [a.v(2), a.v(4)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['C'],
        'Ljava/lang/StringBuilder;'
      );
      a.label('no_dash');
      a.agetByte(a.v(4), a.v(0), a.v(3));
      a.constInt(a.v(5), 0xff);
      a.andInt(a.v(4), a.v(4), a.v(5)); // unsigned 0..255
      a.ushrIntLit8(a.v(5), a.v(4), 4);
      a.invokeVirtual([a.v(1), a.v(5)], 'Ljava/lang/String;', 'charAt', ['I'], 'C');
      a.moveResult(a.v(5));
      a.invokeVirtual(
        [a.v(2), a.v(5)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['C'],
        'Ljava/lang/StringBuilder;'
      );
      a.andIntLit8(a.v(5), a.v(4), 0x0f);
      a.invokeVirtual([a.v(1), a.v(5)], 'Ljava/lang/String;', 'charAt', ['I'], 'C');
      a.moveResult(a.v(5));
      a.invokeVirtual(
        [a.v(2), a.v(5)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['C'],
        'Ljava/lang/StringBuilder;'
      );
      a.addIntLit8(a.v(3), a.v(3), 1);
      a.goto('loop');

      a.label('done_loop');
      a.invokeVirtual([a.v(2)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
      a.label('try_e');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.constStr(a.v(0), '0000-0000');
      a.retObj(a.v(0));
    },
  });

  // toUnsigned32(BigInteger val, byte[] out, int offset) -> void
  cryptoCls.addMethod({
    name: 'toUnsigned32',
    params: ['Ljava/math/BigInteger;', '[B', 'I'],
    ret: 'V',
    accessFlags: 0x0009,
    locals: 7,
    build(a) {
      a.invokeVirtual([a.p(0)], 'Ljava/math/BigInteger;', 'toByteArray', [], '[B');
      a.moveResultObj(a.v(0)); // src
      a.arrayLength(a.v(1), a.v(0)); // srcLen
      a.constInt(a.v(2), 0); // srcStart
      a.move(a.v(3), a.v(1)); // copyLen
      a.constInt(a.v(4), 32);
      a.ifLe(a.v(1), a.v(4), 'fit');
      a.subInt(a.v(2), a.v(1), a.v(4));
      a.constInt(a.v(3), 32);
      a.label('fit');
      a.subInt(a.v(5), a.v(4), a.v(3)); // pad = 32 - copyLen
      a.addInt(a.v(5), a.p(2), a.v(5)); // dstPos = offset + pad
      // System.arraycopy(src, srcStart, out, dstPos, copyLen) => 5 regs!
      a.invokeStatic(
        [a.v(0), a.v(2), a.p(1), a.v(5), a.v(3)],
        'Ljava/lang/System;',
        'arraycopy',
        ['Ljava/lang/Object;', 'I', 'Ljava/lang/Object;', 'I', 'I'],
        'V'
      );
      a.retVoid();
    },
  });

  // ecPubToRaw65(PublicKey) -> byte[]
  cryptoCls.addMethod({
    name: 'ecPubToRaw65',
    params: ['Ljava/security/PublicKey;'],
    ret: '[B',
    accessFlags: 0x0009,
    locals: 5,
    build(a) {
      a.checkCast(a.p(0), 'Ljava/security/interfaces/ECPublicKey;');
      a.invokeInterface(
        [a.p(0)],
        'Ljava/security/interfaces/ECPublicKey;',
        'getW',
        [],
        'Ljava/security/spec/ECPoint;'
      );
      a.moveResultObj(a.v(0)); // point
      a.constInt(a.v(1), 65);
      a.newArray(a.v(1), a.v(1), '[B');
      a.constInt(a.v(2), 0);
      a.constInt(a.v(3), 4);
      a.aputByte(a.v(3), a.v(1), a.v(2)); // out[0] = 0x04

      a.invokeVirtual(
        [a.v(0)],
        'Ljava/security/spec/ECPoint;',
        'getAffineX',
        [],
        'Ljava/math/BigInteger;'
      );
      a.moveResultObj(a.v(2));
      a.constInt(a.v(3), 1);
      a.invokeStatic(
        [a.v(2), a.v(1), a.v(3)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'toUnsigned32',
        ['Ljava/math/BigInteger;', '[B', 'I'],
        'V'
      );

      a.invokeVirtual(
        [a.v(0)],
        'Ljava/security/spec/ECPoint;',
        'getAffineY',
        [],
        'Ljava/math/BigInteger;'
      );
      a.moveResultObj(a.v(2));
      a.constInt(a.v(3), 33);
      a.invokeStatic(
        [a.v(2), a.v(1), a.v(3)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'toUnsigned32',
        ['Ljava/math/BigInteger;', '[B', 'I'],
        'V'
      );
      a.retObj(a.v(1));
    },
  });

  // ceyToPublicKey(String pubCey) -> PublicKey
  cryptoCls.addMethod({
    name: 'ceyToPublicKey',
    params: ['Ljava/lang/String;'],
    ret: 'Ljava/security/PublicKey;',
    accessFlags: 0x0009,
    locals: 7,
    build(a) {
      a.invokeVirtual([a.p(0)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constInt(a.v(1), 5); // "CEY1:".length()
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/lang/String;', 'substring', ['I'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.invokeStatic(
        [a.v(0)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'fromB64Url',
        ['Ljava/lang/String;'],
        '[B'
      );
      a.moveResultObj(a.v(0)); // raw65
      a.arrayLength(a.v(1), a.v(0));
      a.constInt(a.v(2), 65);
      a.ifNe(a.v(1), a.v(2), 'invalid');
      a.constInt(a.v(1), 0);
      a.agetByte(a.v(2), a.v(0), a.v(1));
      a.constInt(a.v(3), 4);
      a.ifNe(a.v(2), a.v(3), 'invalid');

      a.constInt(a.v(1), 91); // 26 + 65
      a.newArray(a.v(1), a.v(1), '[B');
      for (let i = 0; i < P256_SPKI_HEADER.length; i++) {
        a.constInt(a.v(2), i);
        a.constInt(a.v(3), P256_SPKI_HEADER[i]);
        a.aputByte(a.v(3), a.v(1), a.v(2));
      }
      a.constInt(a.v(2), 0);
      a.constInt(a.v(3), 26);
      a.constInt(a.v(4), 65);
      a.invokeStatic(
        [a.v(0), a.v(2), a.v(1), a.v(3), a.v(4)],
        'Ljava/lang/System;',
        'arraycopy',
        ['Ljava/lang/Object;', 'I', 'Ljava/lang/Object;', 'I', 'I'],
        'V'
      );
      a.newInstance(a.v(2), 'Ljava/security/spec/X509EncodedKeySpec;');
      a.invokeDirect([a.v(2), a.v(1)], 'Ljava/security/spec/X509EncodedKeySpec;', '<init>', ['[B'], 'V');
      a.constStr(a.v(3), 'EC');
      a.invokeStatic(
        [a.v(3)],
        'Ljava/security/KeyFactory;',
        'getInstance',
        ['Ljava/lang/String;'],
        'Ljava/security/KeyFactory;'
      );
      a.moveResultObj(a.v(3));
      a.invokeVirtual(
        [a.v(3), a.v(2)],
        'Ljava/security/KeyFactory;',
        'generatePublic',
        ['Ljava/security/spec/KeySpec;'],
        'Ljava/security/PublicKey;'
      );
      a.moveResultObj(a.v(3));
      a.retObj(a.v(3));

      a.label('invalid');
      a.newInstance(a.v(0), 'Ljava/lang/IllegalArgumentException;');
      a.constStr(a.v(1), 'Invalid CEY1 key');
      a.invokeDirect(
        [a.v(0), a.v(1)],
        'Ljava/lang/IllegalArgumentException;',
        '<init>',
        ['Ljava/lang/String;'],
        'V'
      );
      a.throwReg(a.v(0));
    },
  });

  // rotateMyKey(Context) -> String (returns new public CEY1 string)
  cryptoCls.addMethod({
    name: 'rotateMyKey',
    params: ['Landroid/content/Context;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 5,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.constStr(a.v(0), 'EC');
      a.invokeStatic(
        [a.v(0)],
        'Ljava/security/KeyPairGenerator;',
        'getInstance',
        ['Ljava/lang/String;'],
        'Ljava/security/KeyPairGenerator;'
      );
      a.moveResultObj(a.v(0));
      a.newInstance(a.v(1), 'Ljava/security/spec/ECGenParameterSpec;');
      a.constStr(a.v(2), 'secp256r1');
      a.invokeDirect(
        [a.v(1), a.v(2)],
        'Ljava/security/spec/ECGenParameterSpec;',
        '<init>',
        ['Ljava/lang/String;'],
        'V'
      );
      a.invokeVirtual(
        [a.v(0), a.v(1)],
        'Ljava/security/KeyPairGenerator;',
        'initialize',
        ['Ljava/security/spec/AlgorithmParameterSpec;'],
        'V'
      );
      a.invokeVirtual([a.v(0)], 'Ljava/security/KeyPairGenerator;', 'generateKeyPair', [], 'Ljava/security/KeyPair;');
      a.moveResultObj(a.v(0)); // kp

      a.invokeVirtual([a.v(0)], 'Ljava/security/KeyPair;', 'getPrivate', [], 'Ljava/security/PrivateKey;');
      a.moveResultObj(a.v(1));
      a.invokeInterface([a.v(1)], 'Ljava/security/Key;', 'getEncoded', [], '[B');
      a.moveResultObj(a.v(1));
      a.invokeStatic(
        [a.v(1)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'toB64Url',
        ['[B'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(1)); // privB64

      a.invokeVirtual([a.v(0)], 'Ljava/security/KeyPair;', 'getPublic', [], 'Ljava/security/PublicKey;');
      a.moveResultObj(a.v(2));
      a.invokeStatic(
        [a.v(2)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'ecPubToRaw65',
        ['Ljava/security/PublicKey;'],
        '[B'
      );
      a.moveResultObj(a.v(2));
      a.invokeStatic(
        [a.v(2)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'toB64Url',
        ['[B'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(2));

      a.newInstance(a.v(3), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(3)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(4), 'CEY1:');
      a.invokeVirtual(
        [a.v(3), a.v(4)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );
      a.invokeVirtual(
        [a.v(3), a.v(2)],
        'Ljava/lang/StringBuilder;',
        'append',
        ['Ljava/lang/String;'],
        'Ljava/lang/StringBuilder;'
      );
      a.invokeVirtual([a.v(3)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(2)); // CEY1:...

      a.constStr(a.v(3), 'my_priv_b64');
      a.invokeStatic(
        [a.p(0), a.v(3), a.v(1)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'setStr',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'V'
      );
      a.constStr(a.v(3), 'my_pub_cey');
      a.invokeStatic(
        [a.p(0), a.v(3), a.v(2)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'setStr',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'V'
      );
      a.retObj(a.v(2));
      a.label('try_e');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.constStr(a.v(0), '');
      a.retObj(a.v(0));
    },
  });

  // getMyPublicKey(Context) -> String
  cryptoCls.addMethod({
    name: 'getMyPublicKey',
    params: ['Landroid/content/Context;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 3,
    build(a) {
      a.constStr(a.v(0), 'my_pub_cey');
      a.constStr(a.v(1), '');
      a.invokeStatic(
        [a.p(0), a.v(0), a.v(1)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'getStr',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(1));
      a.constInt(a.v(2), 70);
      a.ifLt(a.v(1), a.v(2), 'gen');
      a.retObj(a.v(0));
      a.label('gen');
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'rotateMyKey',
        ['Landroid/content/Context;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // getMyPrivateKey(Context) -> PrivateKey
  cryptoCls.addMethod({
    name: 'getMyPrivateKey',
    params: ['Landroid/content/Context;'],
    ret: 'Ljava/security/PrivateKey;',
    accessFlags: 0x0009,
    locals: 3,
    build(a) {
      a.invokeStatic(
        [a.p(0)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'getMyPublicKey',
        ['Landroid/content/Context;'],
        'Ljava/lang/String;'
      );
      a.constStr(a.v(0), 'my_priv_b64');
      a.constStr(a.v(1), '');
      a.invokeStatic(
        [a.p(0), a.v(0), a.v(1)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'getStr',
        ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.invokeStatic(
        [a.v(0)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'fromB64Url',
        ['Ljava/lang/String;'],
        '[B'
      );
      a.moveResultObj(a.v(0));
      a.newInstance(a.v(1), 'Ljava/security/spec/PKCS8EncodedKeySpec;');
      a.invokeDirect(
        [a.v(1), a.v(0)],
        'Ljava/security/spec/PKCS8EncodedKeySpec;',
        '<init>',
        ['[B'],
        'V'
      );
      a.constStr(a.v(2), 'EC');
      a.invokeStatic(
        [a.v(2)],
        'Ljava/security/KeyFactory;',
        'getInstance',
        ['Ljava/lang/String;'],
        'Ljava/security/KeyFactory;'
      );
      a.moveResultObj(a.v(2));
      a.invokeVirtual(
        [a.v(2), a.v(1)],
        'Ljava/security/KeyFactory;',
        'generatePrivate',
        ['Ljava/security/spec/KeySpec;'],
        'Ljava/security/PrivateKey;'
      );
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // deriveAesKey(PrivateKey, String peerCey) -> SecretKeySpec
  cryptoCls.addMethod({
    name: 'deriveAesKey',
    params: ['Ljava/security/PrivateKey;', 'Ljava/lang/String;'],
    ret: 'Ljavax/crypto/spec/SecretKeySpec;',
    accessFlags: 0x0009,
    locals: 5,
    build(a) {
      a.invokeStatic(
        [a.p(1)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'ceyToPublicKey',
        ['Ljava/lang/String;'],
        'Ljava/security/PublicKey;'
      );
      a.moveResultObj(a.v(0)); // peerPub
      a.constStr(a.v(1), 'ECDH');
      a.invokeStatic(
        [a.v(1)],
        'Ljavax/crypto/KeyAgreement;',
        'getInstance',
        ['Ljava/lang/String;'],
        'Ljavax/crypto/KeyAgreement;'
      );
      a.moveResultObj(a.v(1)); // ka
      a.invokeVirtual([a.v(1), a.p(0)], 'Ljavax/crypto/KeyAgreement;', 'init', ['Ljava/security/Key;'], 'V');
      a.constInt(a.v(2), 1);
      a.invokeVirtual(
        [a.v(1), a.v(0), a.v(2)],
        'Ljavax/crypto/KeyAgreement;',
        'doPhase',
        ['Ljava/security/Key;', 'Z'],
        'Ljava/security/Key;'
      );
      a.invokeVirtual([a.v(1)], 'Ljavax/crypto/KeyAgreement;', 'generateSecret', [], '[B');
      a.moveResultObj(a.v(0)); // sharedBytes

      a.constStr(a.v(1), 'SHA-256');
      a.invokeStatic(
        [a.v(1)],
        'Ljava/security/MessageDigest;',
        'getInstance',
        ['Ljava/lang/String;'],
        'Ljava/security/MessageDigest;'
      );
      a.moveResultObj(a.v(1)); // md
      a.invokeVirtual([a.v(1), a.v(0)], 'Ljava/security/MessageDigest;', 'update', ['[B'], 'V');
      a.constStr(a.v(2), 'Ceyboard-E2E-v1');
      a.constStr(a.v(3), 'UTF-8');
      a.invokeVirtual(
        [a.v(2), a.v(3)],
        'Ljava/lang/String;',
        'getBytes',
        ['Ljava/lang/String;'],
        '[B'
      );
      a.moveResultObj(a.v(2));
      a.invokeVirtual([a.v(1), a.v(2)], 'Ljava/security/MessageDigest;', 'digest', ['[B'], '[B');
      a.moveResultObj(a.v(0)); // aesKeyBytes

      a.newInstance(a.v(1), 'Ljavax/crypto/spec/SecretKeySpec;');
      a.constStr(a.v(2), 'AES');
      a.invokeDirect(
        [a.v(1), a.v(0), a.v(2)],
        'Ljavax/crypto/spec/SecretKeySpec;',
        '<init>',
        ['[B', 'Ljava/lang/String;'],
        'V'
      );
      a.retObj(a.v(1));
    },
  });

  // encrypt(String plaintext, Context ctx, String peerCey) -> String
  cryptoCls.addMethod({
    name: 'encrypt',
    params: ['Ljava/lang/String;', 'Landroid/content/Context;', 'Ljava/lang/String;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 7,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.invokeStatic(
        [a.p(1)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'getMyPrivateKey',
        ['Landroid/content/Context;'],
        'Ljava/security/PrivateKey;'
      );
      a.moveResultObj(a.v(0));
      a.invokeStatic(
        [a.p(1)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'getMyPublicKey',
        ['Landroid/content/Context;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(1));
      a.invokeStatic(
        [a.v(1)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'fingerprint',
        ['Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(1)); // fp

      a.invokeStatic(
        [a.v(0), a.p(2)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'deriveAesKey',
        ['Ljava/security/PrivateKey;', 'Ljava/lang/String;'],
        'Ljavax/crypto/spec/SecretKeySpec;'
      );
      a.moveResultObj(a.v(0)); // secretKey

      a.constInt(a.v(2), 12);
      a.newArray(a.v(2), a.v(2), '[B'); // iv
      a.newInstance(a.v(3), 'Ljava/security/SecureRandom;');
      a.invokeDirect([a.v(3)], 'Ljava/security/SecureRandom;', '<init>', [], 'V');
      a.invokeVirtual([a.v(3), a.v(2)], 'Ljava/security/SecureRandom;', 'nextBytes', ['[B'], 'V');

      a.constStr(a.v(3), 'AES/GCM/NoPadding');
      a.invokeStatic(
        [a.v(3)],
        'Ljavax/crypto/Cipher;',
        'getInstance',
        ['Ljava/lang/String;'],
        'Ljavax/crypto/Cipher;'
      );
      a.moveResultObj(a.v(3)); // cipher
      a.newInstance(a.v(4), 'Ljavax/crypto/spec/GCMParameterSpec;');
      a.constInt(a.v(5), 128);
      a.invokeDirect(
        [a.v(4), a.v(5), a.v(2)],
        'Ljavax/crypto/spec/GCMParameterSpec;',
        '<init>',
        ['I', '[B'],
        'V'
      );
      a.constInt(a.v(5), 1); // ENCRYPT_MODE
      a.invokeVirtual(
        [a.v(3), a.v(5), a.v(0), a.v(4)],
        'Ljavax/crypto/Cipher;',
        'init',
        ['I', 'Ljava/security/Key;', 'Ljava/security/spec/AlgorithmParameterSpec;'],
        'V'
      );

      a.constStr(a.v(4), 'UTF-8');
      a.invokeVirtual(
        [a.p(0), a.v(4)],
        'Ljava/lang/String;',
        'getBytes',
        ['Ljava/lang/String;'],
        '[B'
      );
      a.moveResultObj(a.v(4));
      a.invokeVirtual([a.v(3), a.v(4)], 'Ljavax/crypto/Cipher;', 'doFinal', ['[B'], '[B');
      a.moveResultObj(a.v(3)); // ctBytes

      a.invokeStatic([a.v(2)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'toB64Url', ['[B'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(2)); // ivB64
      a.invokeStatic([a.v(3)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'toB64Url', ['[B'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3)); // ctB64

      a.newInstance(a.v(4), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(4)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(5), 'CEY_MSG[v1:');
      a.invokeVirtual([a.v(4), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4), a.v(1)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(5), ':');
      a.invokeVirtual([a.v(4), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4), a.v(2)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4), a.v(3)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(5), ']');
      a.invokeVirtual([a.v(4), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
      a.label('try_e');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.constStr(a.v(0), '');
      a.retObj(a.v(0));
    },
  });

  // decryptWithKey(String cipherMsg, PrivateKey myPriv, String peerCey) -> String (or null)
  cryptoCls.addMethod({
    name: 'decryptWithKey',
    params: ['Ljava/lang/String;', 'Ljava/security/PrivateKey;', 'Ljava/lang/String;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 7,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.invokeVirtual([a.p(0)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constStr(a.v(1), 'CEY_MSG[v1:');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/lang/String;', 'startsWith', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(1));
      a.ifEqz(a.v(1), 'fail');
      a.constStr(a.v(1), ']');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/lang/String;', 'endsWith', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(1));
      a.ifEqz(a.v(1), 'fail');

      a.constInt(a.v(1), 11); // "CEY_MSG[v1:".length()
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(2));
      a.addIntLit8(a.v(2), a.v(2), -1);
      a.invokeVirtual([a.v(0), a.v(1), a.v(2)], 'Ljava/lang/String;', 'substring', ['I', 'I'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constStr(a.v(1), ':');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/lang/String;', 'split', ['Ljava/lang/String;'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.arrayLength(a.v(1), a.v(0));
      a.constInt(a.v(2), 3);
      a.ifNe(a.v(1), a.v(2), 'fail');

      a.constInt(a.v(1), 1);
      a.agetObj(a.v(1), a.v(0), a.v(1)); // ivB64
      a.constInt(a.v(2), 2);
      a.agetObj(a.v(2), a.v(0), a.v(2)); // ctB64
      a.invokeStatic([a.v(1)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'fromB64Url', ['Ljava/lang/String;'], '[B');
      a.moveResultObj(a.v(1)); // iv
      a.invokeStatic([a.v(2)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'fromB64Url', ['Ljava/lang/String;'], '[B');
      a.moveResultObj(a.v(2)); // ct

      a.invokeStatic(
        [a.p(1), a.p(2)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'deriveAesKey',
        ['Ljava/security/PrivateKey;', 'Ljava/lang/String;'],
        'Ljavax/crypto/spec/SecretKeySpec;'
      );
      a.moveResultObj(a.v(0));

      a.constStr(a.v(3), 'AES/GCM/NoPadding');
      a.invokeStatic([a.v(3)], 'Ljavax/crypto/Cipher;', 'getInstance', ['Ljava/lang/String;'], 'Ljavax/crypto/Cipher;');
      a.moveResultObj(a.v(3));
      a.newInstance(a.v(4), 'Ljavax/crypto/spec/GCMParameterSpec;');
      a.constInt(a.v(5), 128);
      a.invokeDirect([a.v(4), a.v(5), a.v(1)], 'Ljavax/crypto/spec/GCMParameterSpec;', '<init>', ['I', '[B'], 'V');
      a.constInt(a.v(5), 2); // DECRYPT_MODE
      a.invokeVirtual(
        [a.v(3), a.v(5), a.v(0), a.v(4)],
        'Ljavax/crypto/Cipher;',
        'init',
        ['I', 'Ljava/security/Key;', 'Ljava/security/spec/AlgorithmParameterSpec;'],
        'V'
      );
      a.invokeVirtual([a.v(3), a.v(2)], 'Ljavax/crypto/Cipher;', 'doFinal', ['[B'], '[B');
      a.moveResultObj(a.v(0));
      a.newInstance(a.v(1), 'Ljava/lang/String;');
      a.constStr(a.v(2), 'UTF-8');
      a.invokeDirect([a.v(1), a.v(0), a.v(2)], 'Ljava/lang/String;', '<init>', ['[B', 'Ljava/lang/String;'], 'V');
      a.retObj(a.v(1));
      a.label('try_e');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.label('fail');
      a.constNull(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // decryptFromVault(String cipherMsg, Context ctx) -> String ("LABEL\tPLAINTEXT", or null)
  cryptoCls.addMethod({
    name: 'decryptFromVault',
    params: ['Ljava/lang/String;', 'Landroid/content/Context;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 8,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.invokeStatic(
        [a.p(1)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'getMyPrivateKey',
        ['Landroid/content/Context;'],
        'Ljava/security/PrivateKey;'
      );
      a.moveResultObj(a.v(0)); // myPriv
      a.invokeStatic(
        [a.p(1)],
        'Lcom/ceyboard/ime/CeyboardVault;',
        'getSavedLines',
        ['Landroid/content/Context;'],
        '[Ljava/lang/String;'
      );
      a.moveResultObj(a.v(1)); // lines
      a.arrayLength(a.v(2), a.v(1));
      a.constInt(a.v(3), 0); // i = 0

      a.label('loop');
      a.ifGe(a.v(3), a.v(2), 'try_self');
      a.agetObj(a.v(4), a.v(1), a.v(3));
      a.constStr(a.v(5), '\t');
      a.invokeVirtual([a.v(4), a.v(5)], 'Ljava/lang/String;', 'split', ['Ljava/lang/String;'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(4));
      a.arrayLength(a.v(5), a.v(4));
      a.constInt(a.v(6), 2);
      a.ifLt(a.v(5), a.v(6), 'next');

      a.constInt(a.v(5), 0);
      a.agetObj(a.v(5), a.v(4), a.v(5)); // label
      a.constInt(a.v(6), 1);
      a.agetObj(a.v(6), a.v(4), a.v(6)); // pubKey
      a.invokeStatic(
        [a.p(0), a.v(0), a.v(6)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'decryptWithKey',
        ['Ljava/lang/String;', 'Ljava/security/PrivateKey;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(6));
      a.ifEqz(a.v(6), 'next');

      a.newInstance(a.v(7), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(7)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual([a.v(7), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(4), '\t');
      a.invokeVirtual([a.v(7), a.v(4)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(7), a.v(6)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(7)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));

      a.label('next');
      a.addIntLit8(a.v(3), a.v(3), 1);
      a.goto('loop');

      a.label('try_self');
      a.invokeStatic(
        [a.p(1)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'getMyPublicKey',
        ['Landroid/content/Context;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(4));
      a.invokeStatic(
        [a.p(0), a.v(0), a.v(4)],
        'Lcom/ceyboard/ime/CeyboardCrypto;',
        'decryptWithKey',
        ['Ljava/lang/String;', 'Ljava/security/PrivateKey;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(5));
      a.ifEqz(a.v(5), 'fail');
      a.newInstance(a.v(7), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(7)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(4), 'My Key (Self)\t');
      a.invokeVirtual([a.v(7), a.v(4)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(7), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(7)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
      a.label('try_e');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.label('fail');
      a.constNull(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // ==========================================================================
  // 3. CeyboardTranslator (HTTP /api/translate + offline dict + /api/apk/check-update)
  // ==========================================================================
  const translator = dex.defineClass({
    descriptor: 'Lcom/ceyboard/ime/CeyboardTranslator;',
    superDescriptor: 'Ljava/lang/Object;',
    accessFlags: 0x0001,
  });

  // offlineTranslate(String text, String srcLang, String dstLang) -> String
  translator.addMethod({
    name: 'offlineTranslate',
    params: ['Ljava/lang/String;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 9,
    build(a) {
      a.constStr(a.v(0), ' ');
      a.invokeVirtual([a.p(0), a.v(0)], 'Ljava/lang/String;', 'split', ['Ljava/lang/String;'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(0)); // words
      a.newInstance(a.v(1), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(1)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(2), 'es');
      a.invokeVirtual([a.p(1), a.v(2)], 'Ljava/lang/String;', 'equals', ['Ljava/lang/Object;'], 'Z');
      a.moveResult(a.v(2)); // isEsToEn

      a.arrayLength(a.v(3), a.v(0));
      a.constInt(a.v(4), 0); // i = 0
      a.label('word_loop');
      a.ifGe(a.v(4), a.v(3), 'done_words');
      a.ifEqz(a.v(4), 'no_sp');
      a.constStr(a.v(5), ' ');
      a.invokeVirtual([a.v(1), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.label('no_sp');

      a.agetObj(a.v(5), a.v(0), a.v(4)); // word
      a.invokeVirtual([a.v(5)], 'Ljava/lang/String;', 'toLowerCase', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(6)); // lowerWord
      a.constStr(a.v(7), '[^a-zA-ZáéíóúñÁÉÍÓÚÑ]');
      a.constStr(a.v(8), '');
      a.invokeVirtual([a.v(6), a.v(7), a.v(8)], 'Ljava/lang/String;', 'replaceAll', ['Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(6)); // stripped

      for (let k = 0; k < OFFLINE_EN_ES_PAIRS.length; k++) {
        const [en, es] = OFFLINE_EN_ES_PAIRS[k];
        const nextLbl = `chk_${k + 1}`;
        a.ifNez(a.v(2), `rev_${k}`);
        // EN -> ES
        a.constStr(a.v(7), en);
        a.invokeVirtual([a.v(6), a.v(7)], 'Ljava/lang/String;', 'equals', ['Ljava/lang/Object;'], 'Z');
        a.moveResult(a.v(7));
        a.ifEqz(a.v(7), nextLbl);
        a.constStr(a.v(5), es);
        a.goto('append_word');

        a.label(`rev_${k}`);
        a.constStr(a.v(7), es);
        a.invokeVirtual([a.v(6), a.v(7)], 'Ljava/lang/String;', 'equals', ['Ljava/lang/Object;'], 'Z');
        a.moveResult(a.v(7));
        a.ifEqz(a.v(7), nextLbl);
        a.constStr(a.v(5), en);
        a.goto('append_word');
        a.label(nextLbl);
      }

      a.label('append_word');
      a.invokeVirtual([a.v(1), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.addIntLit8(a.v(4), a.v(4), 1);
      a.goto('word_loop');

      a.label('done_words');
      a.invokeVirtual([a.v(1)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // readStream(InputStream) -> String
  translator.addMethod({
    name: 'readStream',
    params: ['Ljava/io/InputStream;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 4,
    build(a) {
      a.newInstance(a.v(0), 'Ljava/io/ByteArrayOutputStream;');
      a.invokeDirect([a.v(0)], 'Ljava/io/ByteArrayOutputStream;', '<init>', [], 'V');
      a.constInt(a.v(1), 1024);
      a.newArray(a.v(1), a.v(1), '[B');
      a.label('read_loop');
      a.invokeVirtual([a.p(0), a.v(1)], 'Ljava/io/InputStream;', 'read', ['[B'], 'I');
      a.moveResult(a.v(2));
      a.ifLez(a.v(2), 'done');
      a.constInt(a.v(3), 0);
      a.invokeVirtual([a.v(0), a.v(1), a.v(3), a.v(2)], 'Ljava/io/ByteArrayOutputStream;', 'write', ['[B', 'I', 'I'], 'V');
      a.goto('read_loop');
      a.label('done');
      a.invokeVirtual([a.v(0)], 'Ljava/io/ByteArrayOutputStream;', 'toByteArray', [], '[B');
      a.moveResultObj(a.v(0));
      a.newInstance(a.v(1), 'Ljava/lang/String;');
      a.constStr(a.v(2), 'UTF-8');
      a.invokeDirect([a.v(1), a.v(0), a.v(2)], 'Ljava/lang/String;', '<init>', ['[B', 'Ljava/lang/String;'], 'V');
      a.retObj(a.v(1));
    },
  });

  // translate(String text, String srcLang, String dstLang, String serverUrl) -> String
  translator.addMethod({
    name: 'translate',
    params: ['Ljava/lang/String;', 'Ljava/lang/String;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 6,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.newInstance(a.v(0), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(0)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual([a.v(0), a.p(3)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(1), '/api/translate');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(0)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));

      a.newInstance(a.v(1), 'Ljava/net/URL;');
      a.invokeDirect([a.v(1), a.v(0)], 'Ljava/net/URL;', '<init>', ['Ljava/lang/String;'], 'V');
      a.invokeVirtual([a.v(1)], 'Ljava/net/URL;', 'openConnection', [], 'Ljava/net/URLConnection;');
      a.moveResultObj(a.v(0));
      a.checkCast(a.v(0), 'Ljava/net/HttpURLConnection;');

      a.constStr(a.v(1), 'POST');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/net/HttpURLConnection;', 'setRequestMethod', ['Ljava/lang/String;'], 'V');
      a.constInt(a.v(1), 4500);
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/net/HttpURLConnection;', 'setConnectTimeout', ['I'], 'V');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/net/HttpURLConnection;', 'setReadTimeout', ['I'], 'V');
      a.constInt(a.v(1), 1);
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/net/HttpURLConnection;', 'setDoOutput', ['Z'], 'V');
      a.constStr(a.v(1), 'Content-Type');
      a.constStr(a.v(2), 'application/json');
      a.invokeVirtual([a.v(0), a.v(1), a.v(2)], 'Ljava/net/HttpURLConnection;', 'setRequestProperty', ['Ljava/lang/String;', 'Ljava/lang/String;'], 'V');

      a.newInstance(a.v(1), 'Lorg/json/JSONObject;');
      a.invokeDirect([a.v(1)], 'Lorg/json/JSONObject;', '<init>', [], 'V');
      a.constStr(a.v(2), 'text');
      a.invokeVirtual([a.v(1), a.v(2), a.p(0)], 'Lorg/json/JSONObject;', 'put', ['Ljava/lang/String;', 'Ljava/lang/Object;'], 'Lorg/json/JSONObject;');
      a.constStr(a.v(2), 'sourceLang');
      a.invokeVirtual([a.v(1), a.v(2), a.p(1)], 'Lorg/json/JSONObject;', 'put', ['Ljava/lang/String;', 'Ljava/lang/Object;'], 'Lorg/json/JSONObject;');
      a.constStr(a.v(2), 'targetLang');
      a.invokeVirtual([a.v(1), a.v(2), a.p(2)], 'Lorg/json/JSONObject;', 'put', ['Ljava/lang/String;', 'Ljava/lang/Object;'], 'Lorg/json/JSONObject;');
      a.invokeVirtual([a.v(1)], 'Lorg/json/JSONObject;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(1));
      a.constStr(a.v(2), 'UTF-8');
      a.invokeVirtual([a.v(1), a.v(2)], 'Ljava/lang/String;', 'getBytes', ['Ljava/lang/String;'], '[B');
      a.moveResultObj(a.v(1));

      a.invokeVirtual([a.v(0)], 'Ljava/net/HttpURLConnection;', 'getOutputStream', [], 'Ljava/io/OutputStream;');
      a.moveResultObj(a.v(2));
      a.invokeVirtual([a.v(2), a.v(1)], 'Ljava/io/OutputStream;', 'write', ['[B'], 'V');
      a.invokeVirtual([a.v(2)], 'Ljava/io/OutputStream;', 'flush', [], 'V');
      a.invokeVirtual([a.v(2)], 'Ljava/io/OutputStream;', 'close', [], 'V');

      a.invokeVirtual([a.v(0)], 'Ljava/net/HttpURLConnection;', 'getResponseCode', [], 'I');
      a.moveResult(a.v(1));
      a.constInt(a.v(2), 200);
      a.ifNe(a.v(1), a.v(2), 'fallback');

      a.invokeVirtual([a.v(0)], 'Ljava/net/HttpURLConnection;', 'getInputStream', [], 'Ljava/io/InputStream;');
      a.moveResultObj(a.v(1));
      a.invokeStatic([a.v(1)], 'Lcom/ceyboard/ime/CeyboardTranslator;', 'readStream', ['Ljava/io/InputStream;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(2));
      a.invokeVirtual([a.v(1)], 'Ljava/io/InputStream;', 'close', [], 'V');
      a.invokeVirtual([a.v(0)], 'Ljava/net/HttpURLConnection;', 'disconnect', [], 'V');

      a.newInstance(a.v(3), 'Lorg/json/JSONObject;');
      a.invokeDirect([a.v(3), a.v(2)], 'Lorg/json/JSONObject;', '<init>', ['Ljava/lang/String;'], 'V');
      a.constStr(a.v(4), 'translatedText');
      a.constStr(a.v(5), '');
      a.invokeVirtual([a.v(3), a.v(4), a.v(5)], 'Lorg/json/JSONObject;', 'optString', ['Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3));
      a.invokeVirtual([a.v(3)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(4));
      a.ifEqz(a.v(4), 'fallback');
      a.retObj(a.v(3));

      a.label('fallback');
      a.invokeVirtual([a.v(0)], 'Ljava/net/HttpURLConnection;', 'disconnect', [], 'V');
      a.label('try_e');
      a.goto('do_offline');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.label('do_offline');
      a.invokeStatic(
        [a.p(0), a.p(1), a.p(2)],
        'Lcom/ceyboard/ime/CeyboardTranslator;',
        'offlineTranslate',
        ['Ljava/lang/String;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
    },
  });

  // checkUpdate(String currentVer, String serverUrl) -> String ("UPDATE:ver:url" | "LATEST:ver" | "ERR:msg")
  translator.addMethod({
    name: 'checkUpdate',
    params: ['Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'Ljava/lang/String;',
    accessFlags: 0x0009,
    locals: 5,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.newInstance(a.v(0), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(0)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual([a.v(0), a.p(1)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(1), '/api/apk/check-update?channel=stable&currentVersion=');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(0), a.p(0)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(0)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));

      a.newInstance(a.v(1), 'Ljava/net/URL;');
      a.invokeDirect([a.v(1), a.v(0)], 'Ljava/net/URL;', '<init>', ['Ljava/lang/String;'], 'V');
      a.invokeVirtual([a.v(1)], 'Ljava/net/URL;', 'openConnection', [], 'Ljava/net/URLConnection;');
      a.moveResultObj(a.v(0));
      a.checkCast(a.v(0), 'Ljava/net/HttpURLConnection;');
      a.constInt(a.v(1), 5000);
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/net/HttpURLConnection;', 'setConnectTimeout', ['I'], 'V');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/net/HttpURLConnection;', 'setReadTimeout', ['I'], 'V');
      a.invokeVirtual([a.v(0)], 'Ljava/net/HttpURLConnection;', 'getInputStream', [], 'Ljava/io/InputStream;');
      a.moveResultObj(a.v(1));
      a.invokeStatic([a.v(1)], 'Lcom/ceyboard/ime/CeyboardTranslator;', 'readStream', ['Ljava/io/InputStream;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(2));
      a.invokeVirtual([a.v(1)], 'Ljava/io/InputStream;', 'close', [], 'V');
      a.invokeVirtual([a.v(0)], 'Ljava/net/HttpURLConnection;', 'disconnect', [], 'V');

      a.newInstance(a.v(0), 'Lorg/json/JSONObject;');
      a.invokeDirect([a.v(0), a.v(2)], 'Lorg/json/JSONObject;', '<init>', ['Ljava/lang/String;'], 'V');
      a.constStr(a.v(1), 'hasUpdate');
      a.invokeVirtual([a.v(0), a.v(1)], 'Lorg/json/JSONObject;', 'optBoolean', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(1));
      a.constStr(a.v(2), 'latest');
      a.invokeVirtual([a.v(0), a.v(2)], 'Lorg/json/JSONObject;', 'optJSONObject', ['Ljava/lang/String;'], 'Lorg/json/JSONObject;');
      a.moveResultObj(a.v(0));
      a.constStr(a.v(2), 'version');
      a.invokeVirtual([a.v(0), a.v(2), a.p(0)], 'Lorg/json/JSONObject;', 'optString', ['Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(2));

      a.ifEqz(a.v(1), 'is_latest');
      a.constStr(a.v(3), 'downloadUrl');
      a.constStr(a.v(4), '/api/apk/download?channel=stable');
      a.invokeVirtual([a.v(0), a.v(3), a.v(4)], 'Lorg/json/JSONObject;', 'optString', ['Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3));

      a.newInstance(a.v(0), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(0)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(4), 'UPDATE:');
      a.invokeVirtual([a.v(0), a.v(4)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(0), a.v(2)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(4), ':');
      a.invokeVirtual([a.v(0), a.v(4)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(0), a.v(3)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(0)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));

      a.label('is_latest');
      a.newInstance(a.v(0), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(0)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(4), 'LATEST:');
      a.invokeVirtual([a.v(0), a.v(4)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(0), a.v(2)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(0)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.retObj(a.v(0));
      a.label('try_e');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.constStr(a.v(0), 'ERR:Offline');
      a.retObj(a.v(0));
    },
  });
}
