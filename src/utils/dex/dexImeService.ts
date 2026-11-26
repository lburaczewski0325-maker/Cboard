import type { DexBuilder } from '../dexAssembler.ts';

// Style & Weight Packing: packed = style * 100 + weightTenths
// Styles:
// 0 = Normal keycap (46dp, 6dp radius, 18sp)
// 1 = Function keycap (46dp, 6dp radius, 14sp bold)
// 2 = Accent Blue Pill Enter/Action (46dp, 22dp radius, 15sp bold)
// 3 = Toolbar chip (34dp, 17dp radius, 12sp bold)
// 4 = Active / Green / Selected chip (34dp, 17dp radius, 12sp bold, white text)
// 5 = Red Active Mic chip (34dp, 17dp radius, 12sp bold, white text)
// 6 = Emoji keycap (46dp, 8dp radius, 21sp)
const pack = (style: number, weight: number) => style * 100 + Math.round(weight * 10);

const COL_LIGHT_BG = 0xffeceff1 | 0;
const COL_DARK_BG = 0xff1b1c1e | 0;
const COL_LIGHT_KEY = 0xffffffff | 0;
const COL_DARK_KEY = 0xff2c2e33 | 0;
const COL_LIGHT_FN = 0xffd3dce6 | 0;
const COL_DARK_FN = 0xff3b3e45 | 0;
const COL_LIGHT_TEXT = 0xff0f172a | 0;
const COL_DARK_TEXT = 0xfff4f4f5 | 0;
const COL_BLUE = 0xff0b57d0 | 0;
const COL_GREEN = 0xff047857 | 0;
const COL_RED = 0xffdc2626 | 0;
const COL_BANNER_LIGHT = 0xffdbeafe | 0;
const COL_BANNER_DARK = 0xff1e3a5f | 0;
const COL_STATUS_LIGHT = 0xffe2e8f0 | 0;
const COL_STATUS_DARK = 0xff27272a | 0;
const COL_WHITE = 0xffffffff | 0;

export function emitImeServiceClasses(
  dex: DexBuilder,
  opts: { serverUrl: string; version: string }
) {
  const SVC = 'Lcom/ceyboard/ime/CeyboardInputMethodService;';
  const ACT_LISTENER = 'Lcom/ceyboard/ime/ImeActionListener;';
  const TR_RUN = 'Lcom/ceyboard/ime/ImeTranslateRunnable;';
  const TR_APPLY = 'Lcom/ceyboard/ime/ImeTranslateApplyRunnable;';
  const UPD_RUN = 'Lcom/ceyboard/ime/ImeUpdateRunnable;';
  const UPD_APPLY = 'Lcom/ceyboard/ime/ImeUpdateApplyRunnable;';

  // ==========================================================================
  // 1. ImeActionListener (implements View$OnClickListener)
  // ==========================================================================
  const listenerCls = dex.defineClass({
    descriptor: ACT_LISTENER,
    superDescriptor: 'Ljava/lang/Object;',
    interfaces: ['Landroid/view/View$OnClickListener;'],
    accessFlags: 0x0001,
  });
  listenerCls.addField('svc', SVC, 0x0002);
  listenerCls.addField('op', 'I', 0x0002);
  listenerCls.addField('arg', 'Ljava/lang/String;', 0x0002);

  listenerCls.addMethod({
    name: '<init>',
    params: [SVC, 'I', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 0,
    build(a) {
      a.invokeDirect([a.p(0)], 'Ljava/lang/Object;', '<init>', [], 'V');
      a.iputObj(a.p(1), a.p(0), ACT_LISTENER, 'svc', SVC);
      a.iput(a.p(2), a.p(0), ACT_LISTENER, 'op', 'I');
      a.iputObj(a.p(3), a.p(0), ACT_LISTENER, 'arg', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  listenerCls.addMethod({
    name: 'onClick',
    params: ['Landroid/view/View;'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 3,
    build(a) {
      a.igetObj(a.v(0), a.p(0), ACT_LISTENER, 'svc', SVC);
      a.iget(a.v(1), a.p(0), ACT_LISTENER, 'op', 'I');
      a.igetObj(a.v(2), a.p(0), ACT_LISTENER, 'arg', 'Ljava/lang/String;');
      a.invokeVirtual([a.v(0), a.v(1), a.v(2)], SVC, 'dispatchAction', ['I', 'Ljava/lang/String;'], 'V');
      a.retVoid();
    },
  });

  // ==========================================================================
  // 2. ImeTranslateApplyRunnable (runs on Main Looper)
  // ==========================================================================
  const trApplyCls = dex.defineClass({
    descriptor: TR_APPLY,
    superDescriptor: 'Ljava/lang/Object;',
    interfaces: ['Ljava/lang/Runnable;'],
    accessFlags: 0x0001,
  });
  trApplyCls.addField('svc', SVC, 0x0002);
  trApplyCls.addField('origLen', 'I', 0x0002);
  trApplyCls.addField('translated', 'Ljava/lang/String;', 0x0002);
  trApplyCls.addField('dirLabel', 'Ljava/lang/String;', 0x0002);

  trApplyCls.addMethod({
    name: '<init>',
    params: [SVC, 'I', 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 0,
    build(a) {
      a.invokeDirect([a.p(0)], 'Ljava/lang/Object;', '<init>', [], 'V');
      a.iputObj(a.p(1), a.p(0), TR_APPLY, 'svc', SVC);
      a.iput(a.p(2), a.p(0), TR_APPLY, 'origLen', 'I');
      a.iputObj(a.p(3), a.p(0), TR_APPLY, 'translated', 'Ljava/lang/String;');
      a.iputObj(a.p(4), a.p(0), TR_APPLY, 'dirLabel', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  trApplyCls.addMethod({
    name: 'run',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 4,
    build(a) {
      a.igetObj(a.v(0), a.p(0), TR_APPLY, 'svc', SVC);
      a.iget(a.v(1), a.p(0), TR_APPLY, 'origLen', 'I');
      a.igetObj(a.v(2), a.p(0), TR_APPLY, 'translated', 'Ljava/lang/String;');
      a.igetObj(a.v(3), a.p(0), TR_APPLY, 'dirLabel', 'Ljava/lang/String;');
      a.invokeVirtual(
        [a.v(0), a.v(1), a.v(2), a.v(3)],
        SVC,
        'applyTranslation',
        ['I', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'V'
      );
      a.retVoid();
    },
  });

  // ==========================================================================
  // 3. ImeTranslateRunnable (background Thread)
  // ==========================================================================
  const trRunCls = dex.defineClass({
    descriptor: TR_RUN,
    superDescriptor: 'Ljava/lang/Object;',
    interfaces: ['Ljava/lang/Runnable;'],
    accessFlags: 0x0001,
  });
  trRunCls.addField('svc', SVC, 0x0002);
  trRunCls.addField('text', 'Ljava/lang/String;', 0x0002);
  trRunCls.addField('src', 'Ljava/lang/String;', 0x0002);
  trRunCls.addField('dst', 'Ljava/lang/String;', 0x0002);
  trRunCls.addField('serverUrl', 'Ljava/lang/String;', 0x0002);

  trRunCls.addMethod({
    name: '<init>',
    params: [SVC, 'Ljava/lang/String;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 0,
    build(a) {
      a.invokeDirect([a.p(0)], 'Ljava/lang/Object;', '<init>', [], 'V');
      a.iputObj(a.p(1), a.p(0), TR_RUN, 'svc', SVC);
      a.iputObj(a.p(2), a.p(0), TR_RUN, 'text', 'Ljava/lang/String;');
      a.iputObj(a.p(3), a.p(0), TR_RUN, 'src', 'Ljava/lang/String;');
      a.iputObj(a.p(4), a.p(0), TR_RUN, 'dst', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  trRunCls.addMethod({
    name: 'setServerUrl',
    params: ['Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 0,
    build(a) {
      a.iputObj(a.p(1), a.p(0), TR_RUN, 'serverUrl', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  trRunCls.addMethod({
    name: 'run',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 6,
    build(a) {
      a.igetObj(a.v(0), a.p(0), TR_RUN, 'text', 'Ljava/lang/String;');
      a.igetObj(a.v(1), a.p(0), TR_RUN, 'src', 'Ljava/lang/String;');
      a.igetObj(a.v(2), a.p(0), TR_RUN, 'dst', 'Ljava/lang/String;');
      a.igetObj(a.v(3), a.p(0), TR_RUN, 'serverUrl', 'Ljava/lang/String;');
      a.invokeStatic(
        [a.v(0), a.v(1), a.v(2), a.v(3)],
        'Lcom/ceyboard/ime/CeyboardTranslator;',
        'translate',
        ['Ljava/lang/String;', 'Ljava/lang/String;', 'Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(3)); // translated

      a.newInstance(a.v(4), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(4)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual([a.v(1)], 'Ljava/lang/String;', 'toUpperCase', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(5));
      a.invokeVirtual([a.v(4), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(5), ' → ');
      a.invokeVirtual([a.v(4), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(2)], 'Ljava/lang/String;', 'toUpperCase', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(5));
      a.invokeVirtual([a.v(4), a.v(5)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(4)); // dirLabel

      a.igetObj(a.v(1), a.p(0), TR_RUN, 'svc', SVC);
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(2)); // origLen

      a.newInstance(a.v(0), TR_APPLY);
      a.invokeDirect([a.v(0), a.v(1), a.v(2), a.v(3), a.v(4)], TR_APPLY, '<init>', [SVC, 'I', 'Ljava/lang/String;', 'Ljava/lang/String;'], 'V');

      a.invokeStatic([], 'Landroid/os/Looper;', 'getMainLooper', [], 'Landroid/os/Looper;');
      a.moveResultObj(a.v(1));
      a.newInstance(a.v(2), 'Landroid/os/Handler;');
      a.invokeDirect([a.v(2), a.v(1)], 'Landroid/os/Handler;', '<init>', ['Landroid/os/Looper;'], 'V');
      a.invokeVirtual([a.v(2), a.v(0)], 'Landroid/os/Handler;', 'post', ['Ljava/lang/Runnable;'], 'Z');
      a.retVoid();
    },
  });

  // ==========================================================================
  // 3b. ImeUpdateApplyRunnable & ImeUpdateRunnable (one-tap keyboard update)
  // ==========================================================================
  const imeUpdApplyCls = dex.defineClass({
    descriptor: UPD_APPLY,
    superDescriptor: 'Ljava/lang/Object;',
    interfaces: ['Ljava/lang/Runnable;'],
    accessFlags: 0x0001,
  });
  imeUpdApplyCls.addField('svc', SVC, 0x0002);
  imeUpdApplyCls.addField('result', 'Ljava/lang/String;', 0x0002);

  imeUpdApplyCls.addMethod({
    name: '<init>',
    params: [SVC, 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 0,
    build(a) {
      a.invokeDirect([a.p(0)], 'Ljava/lang/Object;', '<init>', [], 'V');
      a.iputObj(a.p(1), a.p(0), UPD_APPLY, 'svc', SVC);
      a.iputObj(a.p(2), a.p(0), UPD_APPLY, 'result', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  imeUpdApplyCls.addMethod({
    name: 'run',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 2,
    build(a) {
      a.igetObj(a.v(0), a.p(0), UPD_APPLY, 'svc', SVC);
      a.igetObj(a.v(1), a.p(0), UPD_APPLY, 'result', 'Ljava/lang/String;');
      a.invokeVirtual([a.v(0), a.v(1)], SVC, 'applyImeUpdateResult', ['Ljava/lang/String;'], 'V');
      a.retVoid();
    },
  });

  const imeUpdRunCls = dex.defineClass({
    descriptor: UPD_RUN,
    superDescriptor: 'Ljava/lang/Object;',
    interfaces: ['Ljava/lang/Runnable;'],
    accessFlags: 0x0001,
  });
  imeUpdRunCls.addField('svc', SVC, 0x0002);
  imeUpdRunCls.addField('curVer', 'Ljava/lang/String;', 0x0002);
  imeUpdRunCls.addField('serverUrl', 'Ljava/lang/String;', 0x0002);

  imeUpdRunCls.addMethod({
    name: '<init>',
    params: [SVC, 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 0,
    build(a) {
      a.invokeDirect([a.p(0)], 'Ljava/lang/Object;', '<init>', [], 'V');
      a.iputObj(a.p(1), a.p(0), UPD_RUN, 'svc', SVC);
      a.iputObj(a.p(2), a.p(0), UPD_RUN, 'curVer', 'Ljava/lang/String;');
      a.iputObj(a.p(3), a.p(0), UPD_RUN, 'serverUrl', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  imeUpdRunCls.addMethod({
    name: 'run',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 3,
    build(a) {
      a.igetObj(a.v(0), a.p(0), UPD_RUN, 'curVer', 'Ljava/lang/String;');
      a.igetObj(a.v(1), a.p(0), UPD_RUN, 'serverUrl', 'Ljava/lang/String;');
      a.invokeStatic(
        [a.v(0), a.v(1)],
        'Lcom/ceyboard/ime/CeyboardTranslator;',
        'checkUpdate',
        ['Ljava/lang/String;', 'Ljava/lang/String;'],
        'Ljava/lang/String;'
      );
      a.moveResultObj(a.v(0));
      a.igetObj(a.v(1), a.p(0), UPD_RUN, 'svc', SVC);
      a.newInstance(a.v(2), UPD_APPLY);
      a.invokeDirect([a.v(2), a.v(1), a.v(0)], UPD_APPLY, '<init>', [SVC, 'Ljava/lang/String;'], 'V');
      a.invokeStatic([], 'Landroid/os/Looper;', 'getMainLooper', [], 'Landroid/os/Looper;');
      a.moveResultObj(a.v(0));
      a.newInstance(a.v(1), 'Landroid/os/Handler;');
      a.invokeDirect([a.v(1), a.v(0)], 'Landroid/os/Handler;', '<init>', ['Landroid/os/Looper;'], 'V');
      a.invokeVirtual([a.v(1), a.v(2)], 'Landroid/os/Handler;', 'post', ['Ljava/lang/Runnable;'], 'Z');
      a.retVoid();
    },
  });

  // ==========================================================================
  // 4. CeyboardInputMethodService (extends InputMethodService implements RecognitionListener)
  // ==========================================================================
  const svc = dex.defineClass({
    descriptor: SVC,
    superDescriptor: 'Landroid/inputmethodservice/InputMethodService;',
    interfaces: ['Landroid/speech/RecognitionListener;'],
    accessFlags: 0x0001,
  });

  svc.addField('root', 'Landroid/widget/LinearLayout;', 0x0002);
  svc.addField('curRow', 'Landroid/widget/LinearLayout;', 0x0002);
  svc.addField('mode', 'I', 0x0002);
  svc.addField('shiftState', 'I', 0x0002);
  svc.addField('esTarget', 'Z', 0x0002);
  svc.addField('listening', 'Z', 0x0002);
  svc.addField('statusMsg', 'Ljava/lang/String;', 0x0002);
  svc.addField('decryptedText', 'Ljava/lang/String;', 0x0002);
  svc.addField('decryptedSender', 'Ljava/lang/String;', 0x0002);
  svc.addField('recognizer', 'Landroid/speech/SpeechRecognizer;', 0x0002);

  // <init>()
  svc.addMethod({
    name: '<init>',
    params: [],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 1,
    build(a) {
      a.invokeDirect([a.p(0)], 'Landroid/inputmethodservice/InputMethodService;', '<init>', [], 'V');
      a.constStr(a.v(0), '');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.iputObj(a.v(0), a.p(0), SVC, 'decryptedText', 'Ljava/lang/String;');
      a.iputObj(a.v(0), a.p(0), SVC, 'decryptedSender', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  // onCreate()
  svc.addMethod({
    name: 'onCreate',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 0,
    build(a) {
      a.invokeSuper([a.p(0)], 'Landroid/inputmethodservice/InputMethodService;', 'onCreate', [], 'V');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'ensureDefaults', ['Landroid/content/Context;'], 'V');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'getMyPublicKey', ['Landroid/content/Context;'], 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  // onDestroy()
  svc.addMethod({
    name: 'onDestroy',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 1,
    build(a) {
      a.igetObj(a.v(0), a.p(0), SVC, 'recognizer', 'Landroid/speech/SpeechRecognizer;');
      a.ifEqz(a.v(0), 'no_rec');
      a.invokeVirtual([a.v(0)], 'Landroid/speech/SpeechRecognizer;', 'destroy', [], 'V');
      a.label('no_rec');
      a.invokeSuper([a.p(0)], 'Landroid/inputmethodservice/InputMethodService;', 'onDestroy', [], 'V');
      a.retVoid();
    },
  });

  // onCreateInputView() -> View
  svc.addMethod({
    name: 'onCreateInputView',
    params: [],
    ret: 'Landroid/view/View;',
    accessFlags: 0x0001,
    locals: 2,
    build(a) {
      a.newInstance(a.v(0), 'Landroid/widget/LinearLayout;');
      a.invokeDirect([a.v(0), a.p(0)], 'Landroid/widget/LinearLayout;', '<init>', ['Landroid/content/Context;'], 'V');
      a.constInt(a.v(1), 1); // VERTICAL
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/LinearLayout;', 'setOrientation', ['I'], 'V');
      a.iputObj(a.v(0), a.p(0), SVC, 'root', 'Landroid/widget/LinearLayout;');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retObj(a.v(0));
    },
  });

  // onStartInputView(EditorInfo, boolean)
  svc.addMethod({
    name: 'onStartInputView',
    params: ['Landroid/view/inputmethod/EditorInfo;', 'Z'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 1,
    build(a) {
      a.invokeSuper(
        [a.p(0), a.p(1), a.p(2)],
        'Landroid/inputmethodservice/InputMethodService;',
        'onStartInputView',
        ['Landroid/view/inputmethod/EditorInfo;', 'Z'],
        'V'
      );
      a.constInt(a.v(0), 0);
      a.iput(a.v(0), a.p(0), SVC, 'mode', 'I');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();
    },
  });

  // RecognitionListener methods
  const noopVoid = (name: string, params: string[]) => {
    svc.addMethod({
      name,
      params,
      ret: 'V',
      accessFlags: 0x0001,
      locals: 0,
      build(a) {
        a.retVoid();
      },
    });
  };
  noopVoid('onReadyForSpeech', ['Landroid/os/Bundle;']);
  noopVoid('onBeginningOfSpeech', []);
  noopVoid('onRmsChanged', ['F']);
  noopVoid('onBufferReceived', ['[B']);
  noopVoid('onEndOfSpeech', []);
  noopVoid('onPartialResults', ['Landroid/os/Bundle;']);
  noopVoid('onEvent', ['I', 'Landroid/os/Bundle;']);

  svc.addMethod({
    name: 'onError',
    params: ['I'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 2,
    build(a) {
      a.constInt(a.v(0), 0);
      a.iputBool(a.v(0), a.p(0), SVC, 'listening', 'Z');
      a.constStr(a.v(1), '🎤 Voice input needs Microphone permission (open Ceyboard app to allow)');
      a.iputObj(a.v(1), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();
    },
  });

  svc.addMethod({
    name: 'onResults',
    params: ['Landroid/os/Bundle;'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 4,
    build(a) {
      a.constInt(a.v(0), 0);
      a.iputBool(a.v(0), a.p(0), SVC, 'listening', 'Z');
      a.ifEqz(a.p(1), 'done');
      a.constStr(a.v(0), 'results_recognition');
      a.invokeVirtual([a.p(1), a.v(0)], 'Landroid/os/Bundle;', 'getStringArrayList', ['Ljava/lang/String;'], 'Ljava/util/ArrayList;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'done');
      a.invokeVirtual([a.v(0)], 'Ljava/util/ArrayList;', 'size', [], 'I');
      a.moveResult(a.v(1));
      a.ifLez(a.v(1), 'done');
      a.constInt(a.v(1), 0);
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/util/ArrayList;', 'get', ['I'], 'Ljava/lang/Object;');
      a.moveResultObj(a.v(0));
      a.checkCast(a.v(0), 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], SVC, 'getCurrentInputConnection', [], 'Landroid/view/inputmethod/InputConnection;');
      a.moveResultObj(a.v(1));
      a.ifEqz(a.v(1), 'done');
      a.newInstance(a.v(2), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(2)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual([a.v(2), a.v(0)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(3), ' ');
      a.invokeVirtual([a.v(2), a.v(3)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(2)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constInt(a.v(2), 1);
      a.invokeInterface([a.v(1), a.v(0), a.v(2)], 'Landroid/view/inputmethod/InputConnection;', 'commitText', ['Ljava/lang/CharSequence;', 'I'], 'Z');
      a.constStr(a.v(0), '🎤 Voice text added');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.label('done');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();
    },
  });

  // startRow(int padV) -> void (creates curRow and adds to root)
  svc.addMethod({
    name: 'startRow',
    params: ['I'],
    ret: 'V',
    accessFlags: 0x0002,
    locals: 5,
    build(a) {
      a.newInstance(a.v(0), 'Landroid/widget/LinearLayout;');
      a.invokeDirect([a.v(0), a.p(0)], 'Landroid/widget/LinearLayout;', '<init>', ['Landroid/content/Context;'], 'V');
      a.constInt(a.v(1), 0); // HORIZONTAL
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/LinearLayout;', 'setOrientation', ['I'], 'V');
      a.constInt(a.v(1), 16); // CENTER_VERTICAL
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/LinearLayout;', 'setGravity', ['I'], 'V');
      a.constInt(a.v(1), 3);
      a.invokeStatic([a.p(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(1)); // padH
      a.invokeStatic([a.p(0), a.p(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(2)); // padV
      a.invokeVirtual([a.v(0), a.v(1), a.v(2), a.v(1), a.v(2)], 'Landroid/view/View;', 'setPadding', ['I', 'I', 'I', 'I'], 'V');

      a.newInstance(a.v(1), 'Landroid/widget/LinearLayout$LayoutParams;');
      a.constInt(a.v(2), -1);
      a.constInt(a.v(3), -2);
      a.invokeDirect([a.v(1), a.v(2), a.v(3)], 'Landroid/widget/LinearLayout$LayoutParams;', '<init>', ['I', 'I'], 'V');
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/view/View;', 'setLayoutParams', ['Landroid/view/ViewGroup$LayoutParams;'], 'V');

      a.iputObj(a.v(0), a.p(0), SVC, 'curRow', 'Landroid/widget/LinearLayout;');
      a.igetObj(a.v(1), a.p(0), SVC, 'root', 'Landroid/widget/LinearLayout;');
      a.invokeVirtual([a.v(1), a.v(0)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');
      a.retVoid();
    },
  });

  // k(String label, int op, String arg, int packedStyleWeight) -> void
  // Adds styled Gboard keycap to this.curRow (all invokes strictly <= 5 regs!)
  svc.addMethod({
    name: 'k',
    params: ['Ljava/lang/String;', 'I', 'Ljava/lang/String;', 'I'],
    ret: 'V',
    accessFlags: 0x0002,
    locals: 9,
    build(a) {
      // darkMode check -> v(0)
      a.constStr(a.v(1), 'dark_mode');
      a.constInt(a.v(2), 0);
      a.invokeStatic([a.p(0), a.v(1), a.v(2)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(0));

      // style = packed / 100 -> v(1), weightTenths = packed % 100 -> v(2)
      a.divIntLit8(a.v(1), a.p(4), 100);
      a.remIntLit8(a.v(2), a.p(4), 100);

      // Compute bg -> v(3), txtColor -> v(4), hDp -> v(5), rDp -> v(6), sp -> v(7)
      // Defaults (style 0: alpha key)
      a.ifNez(a.v(0), 's0_dark');
      a.constInt(a.v(3), COL_LIGHT_KEY);
      a.constInt(a.v(4), COL_LIGHT_TEXT);
      a.goto('s0_done');
      a.label('s0_dark');
      a.constInt(a.v(3), COL_DARK_KEY);
      a.constInt(a.v(4), COL_DARK_TEXT);
      a.label('s0_done');
      a.constInt(a.v(5), 45);
      a.constInt(a.v(6), 7);
      a.constFloat(a.v(7), 18.0);

      // Check style == 1 (fn key)
      a.constInt(a.v(8), 1);
      a.ifNe(a.v(1), a.v(8), 'chk_s2');
      a.ifNez(a.v(0), 's1_dark');
      a.constInt(a.v(3), COL_LIGHT_FN);
      a.goto('s1_done');
      a.label('s1_dark');
      a.constInt(a.v(3), COL_DARK_FN);
      a.label('s1_done');
      a.constFloat(a.v(7), 14.0);
      a.goto('build_tv');

      // style == 2 (Enter / blue pill)
      a.label('chk_s2');
      a.constInt(a.v(8), 2);
      a.ifNe(a.v(1), a.v(8), 'chk_s3');
      a.constInt(a.v(3), COL_BLUE);
      a.constInt(a.v(4), COL_WHITE);
      a.constInt(a.v(6), 22);
      a.constFloat(a.v(7), 16.0);
      a.goto('build_tv');

      // style == 3 (toolbar chip)
      a.label('chk_s3');
      a.constInt(a.v(8), 3);
      a.ifNe(a.v(1), a.v(8), 'chk_s4');
      a.constInt(a.v(5), 34);
      a.constInt(a.v(6), 17);
      a.constFloat(a.v(7), 12.0);
      a.goto('build_tv');

      // style == 4 (active chip: blue/green)
      a.label('chk_s4');
      a.constInt(a.v(8), 4);
      a.ifNe(a.v(1), a.v(8), 'chk_s5');
      a.constInt(a.v(3), COL_BLUE);
      a.constInt(a.v(4), COL_WHITE);
      a.constInt(a.v(5), 34);
      a.constInt(a.v(6), 17);
      a.constFloat(a.v(7), 12.0);
      a.goto('build_tv');

      // style == 5 (red active mic chip)
      a.label('chk_s5');
      a.constInt(a.v(8), 5);
      a.ifNe(a.v(1), a.v(8), 'chk_s6');
      a.constInt(a.v(3), COL_RED);
      a.constInt(a.v(4), COL_WHITE);
      a.constInt(a.v(5), 34);
      a.constInt(a.v(6), 17);
      a.constFloat(a.v(7), 12.0);
      a.goto('build_tv');

      // style == 6 (emoji key)
      a.label('chk_s6');
      a.constInt(a.v(8), 6);
      a.ifNe(a.v(1), a.v(8), 'build_tv');
      a.constFloat(a.v(7), 21.0);

      a.label('build_tv');
      // Create TextView
      a.newInstance(a.v(0), 'Landroid/widget/TextView;');
      a.invokeDirect([a.v(0), a.p(0)], 'Landroid/widget/TextView;', '<init>', ['Landroid/content/Context;'], 'V');
      a.invokeVirtual([a.v(0), a.p(1)], 'Landroid/widget/TextView;', 'setText', ['Ljava/lang/CharSequence;'], 'V');
      a.invokeVirtual([a.v(0), a.v(4)], 'Landroid/widget/TextView;', 'setTextColor', ['I'], 'V');
      a.invokeVirtual([a.v(0), a.v(7)], 'Landroid/widget/TextView;', 'setTextSize', ['F'], 'V');
      a.constInt(a.v(4), 17); // Gravity.CENTER
      a.invokeVirtual([a.v(0), a.v(4)], 'Landroid/widget/TextView;', 'setGravity', ['I'], 'V');
      a.constInt(a.v(4), 1);
      a.invokeVirtual([a.v(0), a.v(4)], 'Landroid/widget/TextView;', 'setSingleLine', ['Z'], 'V');

      // Padding for toolbar chips (horizontal padding when weight == 0)
      a.ifNez(a.v(2), 'no_chip_pad');
      a.constInt(a.v(4), 10);
      a.invokeStatic([a.p(0), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(4));
      a.constInt(a.v(7), 0);
      a.invokeVirtual([a.v(0), a.v(4), a.v(7), a.v(4), a.v(7)], 'Landroid/view/View;', 'setPadding', ['I', 'I', 'I', 'I'], 'V');
      a.label('no_chip_pad');

      // Background pillBg(fillColor, dp(rDp), 0, 0)
      a.invokeStatic([a.p(0), a.v(6)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(6));
      a.constInt(a.v(4), 0);
      a.invokeStatic([a.v(3), a.v(6), a.v(4), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'pillBg', ['I', 'I', 'I', 'I'], 'Landroid/graphics/drawable/GradientDrawable;');
      a.moveResultObj(a.v(3));
      a.invokeVirtual([a.v(0), a.v(3)], 'Landroid/view/View;', 'setBackground', ['Landroid/graphics/drawable/Drawable;'], 'V');

      // LayoutParams: if weightTenths == 0 -> WRAP_CONTENT; else width=0, weight=weightTenths/10.0f
      a.invokeStatic([a.p(0), a.v(5)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(5)); // hPx
      a.ifEqz(a.v(2), 'wrap_lp');
      a.newInstance(a.v(3), 'Landroid/widget/LinearLayout$LayoutParams;');
      a.constInt(a.v(4), 0);
      a.intToFloat(a.v(2), a.v(2));
      a.constFloat(a.v(6), 0.1);
      a.mulFloat(a.v(2), a.v(2), a.v(6));
      a.invokeDirect([a.v(3), a.v(4), a.v(5), a.v(2)], 'Landroid/widget/LinearLayout$LayoutParams;', '<init>', ['I', 'I', 'F'], 'V');
      a.goto('lp_margins');

      a.label('wrap_lp');
      a.newInstance(a.v(3), 'Landroid/widget/LinearLayout$LayoutParams;');
      a.constInt(a.v(4), -2);
      a.invokeDirect([a.v(3), a.v(4), a.v(5)], 'Landroid/widget/LinearLayout$LayoutParams;', '<init>', ['I', 'I'], 'V');

      a.label('lp_margins');
      a.constInt(a.v(4), 2);
      a.invokeStatic([a.p(0), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(4));
      a.invokeVirtual([a.v(3), a.v(4), a.v(4), a.v(4), a.v(4)], 'Landroid/widget/LinearLayout$LayoutParams;', 'setMargins', ['I', 'I', 'I', 'I'], 'V');
      a.invokeVirtual([a.v(0), a.v(3)], 'Landroid/view/View;', 'setLayoutParams', ['Landroid/view/ViewGroup$LayoutParams;'], 'V');

      // OnClickListener
      a.newInstance(a.v(3), ACT_LISTENER);
      a.invokeDirect([a.v(3), a.p(0), a.p(2), a.p(3)], ACT_LISTENER, '<init>', [SVC, 'I', 'Ljava/lang/String;'], 'V');
      a.invokeVirtual([a.v(0), a.v(3)], 'Landroid/view/View;', 'setOnClickListener', ['Landroid/view/View$OnClickListener;'], 'V');

      a.igetObj(a.v(3), a.p(0), SVC, 'curRow', 'Landroid/widget/LinearLayout;');
      a.invokeVirtual([a.v(3), a.v(0)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');
      a.retVoid();
    },
  });

  // Helper method builders for letter/symbol keys
  const emitLetterKey = (
    a: any,
    lower: string,
    upper: string,
    isShiftOnReg: number,
    weight = 1.0
  ) => {
    const lblNext = `kl_${lower}_${a.words.length}`;
    const lblUpper = `ku_${lower}_${a.words.length}`;
    a.ifNez(isShiftOnReg, lblUpper);
    a.constStr(a.v(2), lower);
    a.goto(lblNext);
    a.label(lblUpper);
    a.constStr(a.v(2), upper);
    a.label(lblNext);
    a.constInt(a.v(3), 1);
    a.constInt(a.v(4), pack(0, weight));
    a.invokeVirtual([a.p(0), a.v(2), a.v(3), a.v(2), a.v(4)], SVC, 'k', ['Ljava/lang/String;', 'I', 'Ljava/lang/String;', 'I'], 'V');
  };

  const emitKey = (
    a: any,
    label: string,
    op: number,
    arg: string,
    style: number,
    weight: number
  ) => {
    a.constStr(a.v(2), label);
    a.constInt(a.v(3), op);
    a.constStr(a.v(4), arg);
    a.constInt(a.v(5), pack(style, weight));
    a.invokeVirtual([a.p(0), a.v(2), a.v(3), a.v(4), a.v(5)], SVC, 'k', ['Ljava/lang/String;', 'I', 'Ljava/lang/String;', 'I'], 'V');
  };

  // rebuildView() -> renders complete Gboard UI: banner + toolbar + keys strip + optional num row + rows
  svc.addMethod({
    name: 'rebuildView',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 9,
    build(a) {
      a.igetObj(a.v(0), a.p(0), SVC, 'root', 'Landroid/widget/LinearLayout;');
      a.ifEqz(a.v(0), 'done');
      a.invokeVirtual([a.v(0)], 'Landroid/view/ViewGroup;', 'removeAllViews', [], 'V');

      // darkMode -> v(1)
      a.constStr(a.v(2), 'dark_mode');
      a.constInt(a.v(3), 0);
      a.invokeStatic([a.p(0), a.v(2), a.v(3)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(1));

      a.ifNez(a.v(1), 'bg_dark');
      a.constInt(a.v(2), COL_LIGHT_BG);
      a.goto('bg_set');
      a.label('bg_dark');
      a.constInt(a.v(2), COL_DARK_BG);
      a.label('bg_set');
      a.invokeVirtual([a.v(0), a.v(2)], 'Landroid/view/View;', 'setBackgroundColor', ['I'], 'V');
      a.constInt(a.v(2), 4);
      a.invokeStatic([a.p(0), a.v(2)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(2));
      a.invokeVirtual([a.v(0), a.v(2), a.v(2), a.v(2), a.v(2)], 'Landroid/view/View;', 'setPadding', ['I', 'I', 'I', 'I'], 'V');

      // ---- A. Decrypted Banner OR Status Banner ----
      a.igetObj(a.v(2), a.p(0), SVC, 'decryptedText', 'Ljava/lang/String;');
      a.invokeVirtual([a.v(2)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(3));
      a.ifEqz(a.v(3), 'check_status');

      // Decrypted preview row
      a.constInt(a.v(3), 4);
      a.invokeVirtual([a.p(0), a.v(3)], SVC, 'startRow', ['I'], 'V');
      a.igetObj(a.v(3), a.p(0), SVC, 'curRow', 'Landroid/widget/LinearLayout;');
      a.ifNez(a.v(1), 'ban_dark');
      a.constInt(a.v(4), COL_BANNER_LIGHT);
      a.constInt(a.v(5), COL_LIGHT_TEXT);
      a.goto('ban_col');
      a.label('ban_dark');
      a.constInt(a.v(4), COL_BANNER_DARK);
      a.constInt(a.v(5), COL_WHITE);
      a.label('ban_col');
      a.constInt(a.v(6), 10);
      a.invokeStatic([a.p(0), a.v(6)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(6));
      a.constInt(a.v(7), 0);
      a.invokeStatic([a.v(4), a.v(6), a.v(7), a.v(7)], 'Lcom/ceyboard/ime/CeyboardVault;', 'pillBg', ['I', 'I', 'I', 'I'], 'Landroid/graphics/drawable/GradientDrawable;');
      a.moveResultObj(a.v(4));
      a.invokeVirtual([a.v(3), a.v(4)], 'Landroid/view/View;', 'setBackground', ['Landroid/graphics/drawable/Drawable;'], 'V');

      a.newInstance(a.v(4), 'Landroid/widget/TextView;');
      a.invokeDirect([a.v(4), a.p(0)], 'Landroid/widget/TextView;', '<init>', ['Landroid/content/Context;'], 'V');
      a.newInstance(a.v(6), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(6)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(7), '🔓 ');
      a.invokeVirtual([a.v(6), a.v(7)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.igetObj(a.v(7), a.p(0), SVC, 'decryptedSender', 'Ljava/lang/String;');
      a.invokeVirtual([a.v(6), a.v(7)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(7), ': ');
      a.invokeVirtual([a.v(6), a.v(7)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(6), a.v(2)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(6)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(6));
      a.invokeVirtual([a.v(4), a.v(6)], 'Landroid/widget/TextView;', 'setText', ['Ljava/lang/CharSequence;'], 'V');
      a.invokeVirtual([a.v(4), a.v(5)], 'Landroid/widget/TextView;', 'setTextColor', ['I'], 'V');
      a.constFloat(a.v(5), 13.0);
      a.invokeVirtual([a.v(4), a.v(5)], 'Landroid/widget/TextView;', 'setTextSize', ['F'], 'V');
      a.newInstance(a.v(5), 'Landroid/widget/LinearLayout$LayoutParams;');
      a.constInt(a.v(6), 0);
      a.constInt(a.v(7), -2);
      a.constFloat(a.v(8), 1.0);
      a.invokeDirect([a.v(5), a.v(6), a.v(7), a.v(8)], 'Landroid/widget/LinearLayout$LayoutParams;', '<init>', ['I', 'I', 'F'], 'V');
      a.invokeVirtual([a.v(4), a.v(5)], 'Landroid/view/View;', 'setLayoutParams', ['Landroid/view/ViewGroup$LayoutParams;'], 'V');
      a.invokeVirtual([a.v(3), a.v(4)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');
      emitKey(a, 'Insert', 13, '', 4, 0);
      emitKey(a, '✕', 14, '', 3, 0);
      a.goto('toolbar');

      a.label('check_status');
      a.igetObj(a.v(2), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.invokeVirtual([a.v(2)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(3));
      a.ifEqz(a.v(3), 'toolbar');

      a.constInt(a.v(3), 3);
      a.invokeVirtual([a.p(0), a.v(3)], SVC, 'startRow', ['I'], 'V');
      a.igetObj(a.v(3), a.p(0), SVC, 'curRow', 'Landroid/widget/LinearLayout;');
      a.ifNez(a.v(1), 'st_dark');
      a.constInt(a.v(4), COL_STATUS_LIGHT);
      a.constInt(a.v(5), COL_LIGHT_TEXT);
      a.goto('st_col');
      a.label('st_dark');
      a.constInt(a.v(4), COL_STATUS_DARK);
      a.constInt(a.v(5), COL_DARK_TEXT);
      a.label('st_col');
      a.constInt(a.v(6), 8);
      a.invokeStatic([a.p(0), a.v(6)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(6));
      a.constInt(a.v(7), 0);
      a.invokeStatic([a.v(4), a.v(6), a.v(7), a.v(7)], 'Lcom/ceyboard/ime/CeyboardVault;', 'pillBg', ['I', 'I', 'I', 'I'], 'Landroid/graphics/drawable/GradientDrawable;');
      a.moveResultObj(a.v(4));
      a.invokeVirtual([a.v(3), a.v(4)], 'Landroid/view/View;', 'setBackground', ['Landroid/graphics/drawable/Drawable;'], 'V');
      a.newInstance(a.v(4), 'Landroid/widget/TextView;');
      a.invokeDirect([a.v(4), a.p(0)], 'Landroid/widget/TextView;', '<init>', ['Landroid/content/Context;'], 'V');
      a.invokeVirtual([a.v(4), a.v(2)], 'Landroid/widget/TextView;', 'setText', ['Ljava/lang/CharSequence;'], 'V');
      a.invokeVirtual([a.v(4), a.v(5)], 'Landroid/widget/TextView;', 'setTextColor', ['I'], 'V');
      a.constFloat(a.v(5), 12.0);
      a.invokeVirtual([a.v(4), a.v(5)], 'Landroid/widget/TextView;', 'setTextSize', ['F'], 'V');
      a.newInstance(a.v(5), 'Landroid/widget/LinearLayout$LayoutParams;');
      a.constInt(a.v(6), 0);
      a.constInt(a.v(7), -2);
      a.constFloat(a.v(8), 1.0);
      a.invokeDirect([a.v(5), a.v(6), a.v(7), a.v(8)], 'Landroid/widget/LinearLayout$LayoutParams;', '<init>', ['I', 'I', 'F'], 'V');
      a.invokeVirtual([a.v(4), a.v(5)], 'Landroid/view/View;', 'setLayoutParams', ['Landroid/view/ViewGroup$LayoutParams;'], 'V');
      a.invokeVirtual([a.v(3), a.v(4)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');
      emitKey(a, '✕', 14, '', 3, 0);

      // ---- B. Top Toolbar ----
      a.label('toolbar');
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      // Emoji toggle (mode 3 <-> 0)
      a.iget(a.v(2), a.p(0), SVC, 'mode', 'I');
      a.constInt(a.v(3), 3);
      a.ifEq(a.v(2), a.v(3), 'tb_abc');
      emitKey(a, '😊', 5, '3', 3, 0.9);
      a.goto('tb_trans');
      a.label('tb_abc');
      emitKey(a, 'ABC', 5, '0', 4, 0.9);

      // Translate button (shows EN→ES or ES→EN)
      a.label('tb_trans');
      a.igetBool(a.v(2), a.p(0), SVC, 'esTarget', 'Z');
      a.ifNez(a.v(2), 'tb_es');
      emitKey(a, 'EN→ES', 9, '', 3, 1.3);
      a.goto('tb_dir');
      a.label('tb_es');
      emitKey(a, 'ES→EN', 9, '', 4, 1.3);
      a.label('tb_dir');
      emitKey(a, '⇄', 16, '', 3, 0.6);

      // Lock & Unlock
      emitKey(a, '🔒Lock', 7, '', 4, 1.3);
      emitKey(a, '🔓Unlock', 8, '', 3, 1.4);
      // Keys / Settings
      emitKey(a, '🔑', 12, '', 3, 0.7);
      // One-tap Auto-Update
      emitKey(a, '⬆', 17, '', 3, 0.7);
      // Theme toggle
      a.ifNez(a.v(1), 'tb_sun');
      emitKey(a, '🌙', 11, '', 3, 0.7);
      a.goto('tb_mic');
      a.label('tb_sun');
      emitKey(a, '☀', 11, '', 3, 0.7);

      // Mic button
      a.label('tb_mic');
      a.igetBool(a.v(2), a.p(0), SVC, 'listening', 'Z');
      a.ifNez(a.v(2), 'tb_mic_on');
      emitKey(a, '🎤', 10, '', 3, 0.8);
      a.goto('keys_strip');
      a.label('tb_mic_on');
      emitKey(a, '🎙', 10, '', 5, 0.8);

      // ---- C. Saved Keys Horizontal Strip ----
      a.label('keys_strip');
      a.newInstance(a.v(2), 'Landroid/widget/HorizontalScrollView;');
      a.invokeDirect([a.v(2), a.p(0)], 'Landroid/widget/HorizontalScrollView;', '<init>', ['Landroid/content/Context;'], 'V');
      a.constInt(a.v(3), 0);
      a.invokeVirtual([a.v(2), a.v(3)], 'Landroid/widget/HorizontalScrollView;', 'setHorizontalScrollBarEnabled', ['Z'], 'V');
      a.newInstance(a.v(3), 'Landroid/widget/LinearLayout;');
      a.invokeDirect([a.v(3), a.p(0)], 'Landroid/widget/LinearLayout;', '<init>', ['Landroid/content/Context;'], 'V');
      a.constInt(a.v(4), 0);
      a.invokeVirtual([a.v(3), a.v(4)], 'Landroid/widget/LinearLayout;', 'setOrientation', ['I'], 'V');
      a.iputObj(a.v(3), a.p(0), SVC, 'curRow', 'Landroid/widget/LinearLayout;');
      a.invokeVirtual([a.v(2), a.v(3)], 'Landroid/widget/HorizontalScrollView;', 'addView', ['Landroid/view/View;'], 'V');
      a.invokeVirtual([a.v(0), a.v(2)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');

      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getSavedLines', ['Landroid/content/Context;'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(2)); // lines
      a.constStr(a.v(3), 'selected_key_idx');
      a.constInt(a.v(4), 0);
      a.invokeStatic([a.p(0), a.v(3), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getInt', ['Landroid/content/Context;', 'Ljava/lang/String;', 'I'], 'I');
      a.moveResult(a.v(3)); // selIdx
      a.arrayLength(a.v(4), a.v(2));
      a.constInt(a.v(5), 0); // i = 0
      a.label('chip_loop');
      a.ifGe(a.v(5), a.v(4), 'after_chips');
      a.agetObj(a.v(6), a.v(2), a.v(5));
      a.constStr(a.v(7), '\t');
      a.invokeVirtual([a.v(6), a.v(7)], 'Ljava/lang/String;', 'split', ['Ljava/lang/String;'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(6));
      a.constInt(a.v(7), 0);
      a.agetObj(a.v(6), a.v(6), a.v(7)); // label
      a.invokeStatic([a.v(5)], 'Ljava/lang/Integer;', 'toString', ['I'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(7)); // arg = String.valueOf(i)
      a.ifEq(a.v(5), a.v(3), 'chip_sel');
      a.constInt(a.v(8), pack(3, 0));
      a.goto('chip_add');
      a.label('chip_sel');
      a.constInt(a.v(8), pack(4, 0));
      a.label('chip_add');
      a.constInt(a.v(1), 15);
      // Save darkMode back after chip loop (note we temporarily used v(1) above — let's avoid touching v(1)!).
      // Actually we don't even need v(1) after this if we use a.constInt(a.v(1))? No, keep v(1) untouched! Wait — let's use register v(6) or pass literals via a small trick? No, v(6) is label, v(7) is arg, v(8) is packed; where to put op=15? Put op=15 in v(1)? No, we have 9 locals (v0..v8). After chip_loop we don't need v(1) because k() reads darkMode itself!
      a.invokeVirtual([a.p(0), a.v(6), a.v(1), a.v(7), a.v(8)], SVC, 'k', ['Ljava/lang/String;', 'I', 'Ljava/lang/String;', 'I'], 'V');
      a.addIntLit8(a.v(5), a.v(5), 1);
      a.goto('chip_loop');

      a.label('after_chips');
      a.ifNez(a.v(4), 'check_num_row');
      emitKey(a, '+ Add Key in Ceyboard App', 12, '', 3, 0);

      // ---- D. Mode Dispatch ----
      a.label('check_num_row');
      a.iget(a.v(0), a.p(0), SVC, 'mode', 'I');
      a.constInt(a.v(1), 1);
      a.ifEq(a.v(0), a.v(1), 'mode_sym1');
      a.constInt(a.v(1), 2);
      a.ifEq(a.v(0), a.v(1), 'mode_sym2');
      a.constInt(a.v(1), 3);
      a.ifEq(a.v(0), a.v(1), 'mode_emoji');

      // ---- MODE 0: QWERTY ----
      a.constStr(a.v(2), 'number_row');
      a.constInt(a.v(3), 1);
      a.invokeStatic([a.p(0), a.v(2), a.v(3)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(2));
      a.ifEqz(a.v(2), 'qwerty_r1');

      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
        emitKey(a, d, 1, d, 0, 1.0);
      }

      a.label('qwerty_r1');
      a.iget(a.v(1), a.p(0), SVC, 'shiftState', 'I'); // shiftState > 0 => uppercase
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      for (const ch of ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p']) {
        emitLetterKey(a, ch, ch.toUpperCase(), a.v(1), 1.0);
      }

      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      // Subtle half-key spacer effect via slightly wider A and L or 9 keys centered
      for (const ch of ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l']) {
        emitLetterKey(a, ch, ch.toUpperCase(), a.v(1), ch === 'a' || ch === 'l' ? 1.2 : 1.0);
      }

      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      a.ifEqz(a.v(1), 'sh_off');
      const lblShiftDone = 'sh_done';
      a.constInt(a.v(2), 2);
      a.ifEq(a.v(1), a.v(2), 'sh_caps');
      emitKey(a, '⇧', 2, '', 4, 1.5);
      a.goto(lblShiftDone);
      a.label('sh_caps');
      emitKey(a, '⇪', 2, '', 4, 1.5);
      a.goto(lblShiftDone);
      a.label('sh_off');
      emitKey(a, '⇧', 2, '', 1, 1.5);
      a.label(lblShiftDone);
      for (const ch of ['z', 'x', 'c', 'v', 'b', 'n', 'm']) {
        emitLetterKey(a, ch, ch.toUpperCase(), a.v(1), 1.0);
      }
      emitKey(a, '⌫', 3, '', 1, 1.5);

      // Bottom row QWERTY
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      emitKey(a, '?123', 5, '1', 1, 1.4);
      emitKey(a, ',', 1, ',', 1, 0.9);
      emitKey(a, '🌐', 6, '', 1, 1.0);
      a.igetBool(a.v(2), a.p(0), SVC, 'esTarget', 'Z');
      a.ifNez(a.v(2), 'sp_es');
      emitKey(a, 'Ceyboard · EN', 1, ' ', 0, 4.0);
      a.goto('sp_done');
      a.label('sp_es');
      emitKey(a, 'Ceyboard · ES', 1, ' ', 0, 4.0);
      a.label('sp_done');
      emitKey(a, '.', 1, '.', 1, 0.9);
      emitKey(a, '↵', 4, '', 2, 1.5);
      a.goto('done');

      // ---- MODE 1: ?123 ----
      a.label('mode_sym1');
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
        emitKey(a, d, 1, d, 0, 1.0);
      }
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      for (const s of ['@', '#', '$', '_', '&', '-', '+', '(', ')', '/']) {
        emitKey(a, s, 1, s, 0, 1.0);
      }
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      emitKey(a, '=<', 5, '2', 1, 1.5);
      for (const s of ['*', '"', "'", ':', ';', '!', '?']) {
        emitKey(a, s, 1, s, 0, 1.0);
      }
      emitKey(a, '⌫', 3, '', 1, 1.5);
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      emitKey(a, 'ABC', 5, '0', 1, 1.4);
      emitKey(a, ',', 1, ',', 1, 0.9);
      emitKey(a, '🌐', 6, '', 1, 1.0);
      emitKey(a, 'Ceyboard', 1, ' ', 0, 4.0);
      emitKey(a, '.', 1, '.', 1, 0.9);
      emitKey(a, '↵', 4, '', 2, 1.5);
      a.goto('done');

      // ---- MODE 2: =< ----
      a.label('mode_sym2');
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      for (const s of ['~', '`', '|', '•', '√', 'π', '÷', '×', '§', 'Δ']) {
        emitKey(a, s, 1, s, 0, 1.0);
      }
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      for (const s of ['£', '€', '$', '¢', '^', '°', '=', '{', '}', '\\']) {
        emitKey(a, s, 1, s, 0, 1.0);
      }
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      emitKey(a, '?123', 5, '1', 1, 1.5);
      for (const s of ['©', '®', '™', '✓', '[', ']', '<', '>']) {
        emitKey(a, s, 1, s, 0, 0.9);
      }
      emitKey(a, '⌫', 3, '', 1, 1.5);
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      emitKey(a, 'ABC', 5, '0', 1, 1.4);
      emitKey(a, ',', 1, ',', 1, 0.9);
      emitKey(a, '🌐', 6, '', 1, 1.0);
      emitKey(a, 'Ceyboard', 1, ' ', 0, 4.0);
      emitKey(a, '.', 1, '.', 1, 0.9);
      emitKey(a, '↵', 4, '', 2, 1.5);
      a.goto('done');

      // ---- MODE 3: Emoji ----
      a.label('mode_emoji');
      const emojiRows = [
        ['😀', '😂', '😍', '🥰', '😘', '😭', '🤔'],
        ['🔥', '👍', '❤️', '🙌', '🎉', '✨', '👀'],
        ['🔒', '🔓', '🔑', '💬', '🌍', '✅', '🛡️'],
      ];
      for (const row of emojiRows) {
        a.constInt(a.v(2), 2);
        a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
        for (const em of row) {
          emitKey(a, em, 1, em, 6, 1.0);
        }
      }
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.p(0), a.v(2)], SVC, 'startRow', ['I'], 'V');
      emitKey(a, 'ABC', 5, '0', 1, 2.0);
      emitKey(a, 'Space', 1, ' ', 0, 4.0);
      emitKey(a, '⌫', 3, '', 1, 2.0);
      emitKey(a, '↵', 4, '', 2, 1.5);

      a.label('done');
      a.retVoid();
    },
  });

  // dispatchAction(int op, String arg) -> void
  svc.addMethod({
    name: 'dispatchAction',
    params: ['I', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 6,
    build(a) {
      a.constInt(a.v(0), 1);
      a.ifEq(a.p(1), a.v(0), 'op_type');
      a.constInt(a.v(0), 2);
      a.ifEq(a.p(1), a.v(0), 'op_shift');
      a.constInt(a.v(0), 3);
      a.ifEq(a.p(1), a.v(0), 'op_bs');
      a.constInt(a.v(0), 4);
      a.ifEq(a.p(1), a.v(0), 'op_enter');
      a.constInt(a.v(0), 5);
      a.ifEq(a.p(1), a.v(0), 'op_mode');
      a.constInt(a.v(0), 6);
      a.ifEq(a.p(1), a.v(0), 'op_switch');
      a.constInt(a.v(0), 7);
      a.ifEq(a.p(1), a.v(0), 'op_lock');
      a.constInt(a.v(0), 8);
      a.ifEq(a.p(1), a.v(0), 'op_unlock');
      a.constInt(a.v(0), 9);
      a.ifEq(a.p(1), a.v(0), 'op_translate');
      a.constInt(a.v(0), 10);
      a.ifEq(a.p(1), a.v(0), 'op_voice');
      a.constInt(a.v(0), 11);
      a.ifEq(a.p(1), a.v(0), 'op_dark');
      a.constInt(a.v(0), 12);
      a.ifEq(a.p(1), a.v(0), 'op_settings');
      a.constInt(a.v(0), 13);
      a.ifEq(a.p(1), a.v(0), 'op_insert_dec');
      a.constInt(a.v(0), 14);
      a.ifEq(a.p(1), a.v(0), 'op_dismiss');
      a.constInt(a.v(0), 15);
      a.ifEq(a.p(1), a.v(0), 'op_sel_key');
      a.constInt(a.v(0), 16);
      a.ifEq(a.p(1), a.v(0), 'op_flip_lang');
      a.constInt(a.v(0), 17);
      a.ifEq(a.p(1), a.v(0), 'op_auto_update');
      a.retVoid();

      // 1: Type text + auto-uncap if shiftState == 1
      a.label('op_type');
      a.invokeVirtual([a.p(0)], SVC, 'getCurrentInputConnection', [], 'Landroid/view/inputmethod/InputConnection;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'done');
      a.constInt(a.v(1), 1);
      a.invokeInterface([a.v(0), a.p(2), a.v(1)], 'Landroid/view/inputmethod/InputConnection;', 'commitText', ['Ljava/lang/CharSequence;', 'I'], 'Z');
      a.iget(a.v(0), a.p(0), SVC, 'shiftState', 'I');
      a.ifNe(a.v(0), a.v(1), 'done');
      a.constInt(a.v(0), 0);
      a.iput(a.v(0), a.p(0), SVC, 'shiftState', 'I');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();

      // 2: Shift cycle 0 -> 1 -> 2 -> 0
      a.label('op_shift');
      a.iget(a.v(0), a.p(0), SVC, 'shiftState', 'I');
      a.addIntLit8(a.v(0), a.v(0), 1);
      a.remIntLit8(a.v(0), a.v(0), 3);
      a.iput(a.v(0), a.p(0), SVC, 'shiftState', 'I');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();

      // 3: Backspace (deletes surrogate pairs cleanly!)
      a.label('op_bs');
      a.invokeVirtual([a.p(0)], SVC, 'getCurrentInputConnection', [], 'Landroid/view/inputmethod/InputConnection;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'done');
      a.constInt(a.v(1), 2);
      a.constInt(a.v(2), 0);
      a.invokeInterface([a.v(0), a.v(1), a.v(2)], 'Landroid/view/inputmethod/InputConnection;', 'getTextBeforeCursor', ['I', 'I'], 'Ljava/lang/CharSequence;');
      a.moveResultObj(a.v(1));
      a.constInt(a.v(2), 1);
      a.ifEqz(a.v(1), 'bs_del');
      a.invokeInterface([a.v(1)], 'Ljava/lang/CharSequence;', 'length', [], 'I');
      a.moveResult(a.v(3));
      a.constInt(a.v(4), 2);
      a.ifLt(a.v(3), a.v(4), 'bs_del');
      a.invokeInterface([a.v(1)], 'Ljava/lang/CharSequence;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(1));
      a.constInt(a.v(3), 0);
      a.invokeVirtual([a.v(1), a.v(3)], 'Ljava/lang/String;', 'charAt', ['I'], 'C');
      a.moveResult(a.v(3));
      a.invokeStatic([a.v(3)], 'Ljava/lang/Character;', 'isHighSurrogate', ['C'], 'Z');
      a.moveResult(a.v(3));
      a.ifEqz(a.v(3), 'bs_del');
      a.constInt(a.v(2), 2);
      a.label('bs_del');
      a.constInt(a.v(3), 0);
      a.invokeInterface([a.v(0), a.v(2), a.v(3)], 'Landroid/view/inputmethod/InputConnection;', 'deleteSurroundingText', ['I', 'I'], 'Z');
      a.retVoid();

      // 4: Enter / Send
      a.label('op_enter');
      a.constInt(a.v(0), 1);
      a.invokeVirtual([a.p(0), a.v(0)], SVC, 'sendDefaultEditorAction', ['Z'], 'Z');
      a.moveResult(a.v(0));
      a.ifNez(a.v(0), 'done');
      a.invokeVirtual([a.p(0)], SVC, 'getCurrentInputConnection', [], 'Landroid/view/inputmethod/InputConnection;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'done');
      a.constStr(a.v(1), '\n');
      a.constInt(a.v(2), 1);
      a.invokeInterface([a.v(0), a.v(1), a.v(2)], 'Landroid/view/inputmethod/InputConnection;', 'commitText', ['Ljava/lang/CharSequence;', 'I'], 'Z');
      a.retVoid();

      // 5: Switch keyboard mode (0/1/2/3)
      a.label('op_mode');
      a.invokeStatic([a.p(2)], 'Ljava/lang/Integer;', 'parseInt', ['Ljava/lang/String;'], 'I');
      a.moveResult(a.v(0));
      a.iput(a.v(0), a.p(0), SVC, 'mode', 'I');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();

      // 6: Switch Android IME picker
      a.label('op_switch');
      a.constStr(a.v(0), 'input_method');
      a.invokeVirtual([a.p(0), a.v(0)], 'Landroid/content/Context;', 'getSystemService', ['Ljava/lang/String;'], 'Ljava/lang/Object;');
      a.moveResultObj(a.v(0));
      a.checkCast(a.v(0), 'Landroid/view/inputmethod/InputMethodManager;');
      a.ifEqz(a.v(0), 'done');
      a.invokeVirtual([a.v(0)], 'Landroid/view/inputmethod/InputMethodManager;', 'showInputMethodPicker', [], 'V');
      a.retVoid();

      // 7: Lock (encrypt)
      a.label('op_lock');
      a.invokeVirtual([a.p(0)], SVC, 'actionLock', [], 'V');
      a.retVoid();

      // 8: Unlock (decrypt copied ciphertext + auto-wipe clipboard)
      a.label('op_unlock');
      a.invokeVirtual([a.p(0)], SVC, 'actionUnlock', [], 'V');
      a.retVoid();

      // 9: Translate active field
      a.label('op_translate');
      a.invokeVirtual([a.p(0)], SVC, 'actionTranslate', [], 'V');
      a.retVoid();

      // 10: Voice-to-Text
      a.label('op_voice');
      a.invokeVirtual([a.p(0)], SVC, 'actionVoice', [], 'V');
      a.retVoid();

      // 11: Toggle Dark Mode
      a.label('op_dark');
      a.constStr(a.v(0), 'dark_mode');
      a.constInt(a.v(1), 0);
      a.invokeStatic([a.p(0), a.v(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(1));
      a.constInt(a.v(2), 1);
      a.xorInt(a.v(1), a.v(1), a.v(2));
      a.invokeStatic([a.p(0), a.v(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'setBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'V');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();

      // 12: Open MainActivity (Keys & Settings)
      a.label('op_settings');
      a.newInstance(a.v(0), 'Landroid/content/Intent;');
      a.constClass(a.v(1), 'Lcom/ceyboard/ime/MainActivity;');
      a.invokeDirect([a.v(0), a.p(0), a.v(1)], 'Landroid/content/Intent;', '<init>', ['Landroid/content/Context;', 'Ljava/lang/Class;'], 'V');
      a.constInt(a.v(1), 0x10000000); // FLAG_ACTIVITY_NEW_TASK
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/content/Intent;', 'addFlags', ['I'], 'Landroid/content/Intent;');
      a.invokeVirtual([a.p(0), a.v(0)], 'Landroid/content/Context;', 'startActivity', ['Landroid/content/Intent;'], 'V');
      a.retVoid();

      // 13: Insert Decrypted Text
      a.label('op_insert_dec');
      a.invokeVirtual([a.p(0)], SVC, 'getCurrentInputConnection', [], 'Landroid/view/inputmethod/InputConnection;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'done');
      a.igetObj(a.v(1), a.p(0), SVC, 'decryptedText', 'Ljava/lang/String;');
      a.constInt(a.v(2), 1);
      a.invokeInterface([a.v(0), a.v(1), a.v(2)], 'Landroid/view/inputmethod/InputConnection;', 'commitText', ['Ljava/lang/CharSequence;', 'I'], 'Z');
      a.constStr(a.v(0), '');
      a.iputObj(a.v(0), a.p(0), SVC, 'decryptedText', 'Ljava/lang/String;');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();

      // 14: Dismiss banner
      a.label('op_dismiss');
      a.constStr(a.v(0), '');
      a.iputObj(a.v(0), a.p(0), SVC, 'decryptedText', 'Ljava/lang/String;');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();

      // 15: Select Key Index
      a.label('op_sel_key');
      a.invokeStatic([a.p(2)], 'Ljava/lang/Integer;', 'parseInt', ['Ljava/lang/String;'], 'I');
      a.moveResult(a.v(0));
      a.constStr(a.v(1), 'selected_key_idx');
      a.invokeStatic([a.p(0), a.v(1), a.v(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'setInt', ['Landroid/content/Context;', 'Ljava/lang/String;', 'I'], 'V');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();

      // 16: Flip translation direction EN<->ES
      a.label('op_flip_lang');
      a.igetBool(a.v(0), a.p(0), SVC, 'esTarget', 'Z');
      a.constInt(a.v(1), 1);
      a.xorInt(a.v(0), a.v(0), a.v(1));
      a.iputBool(a.v(0), a.p(0), SVC, 'esTarget', 'Z');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();

      // 17: One-tap Auto-Update inside keyboard
      a.label('op_auto_update');
      a.invokeVirtual([a.p(0)], SVC, 'actionAutoUpdate', [], 'V');
      a.label('done');
      a.retVoid();
    },
  });

  // actionLock() -> void
  svc.addMethod({
    name: 'actionLock',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 7,
    build(a) {
      a.invokeVirtual([a.p(0)], SVC, 'getCurrentInputConnection', [], 'Landroid/view/inputmethod/InputConnection;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'no_ic');
      a.constInt(a.v(1), 4000);
      a.constInt(a.v(2), 0);
      a.invokeInterface([a.v(0), a.v(1), a.v(2)], 'Landroid/view/inputmethod/InputConnection;', 'getTextBeforeCursor', ['I', 'I'], 'Ljava/lang/CharSequence;');
      a.moveResultObj(a.v(1));
      a.ifEqz(a.v(1), 'empty_msg');
      a.invokeInterface([a.v(1)], 'Ljava/lang/CharSequence;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(1));
      a.invokeVirtual([a.v(1)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(2)); // rawLen
      a.invokeVirtual([a.v(1)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3)); // trimmed
      a.invokeVirtual([a.v(3)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(4));
      a.ifEqz(a.v(4), 'empty_msg');

      a.constStr(a.v(4), 'CEY_MSG[v1:');
      a.invokeVirtual([a.v(3), a.v(4)], 'Ljava/lang/String;', 'startsWith', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(4));
      a.ifNez(a.v(4), 'already_enc');

      a.constInt(a.v(4), 1);
      a.invokeStatic([a.p(0), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getSelectedLinePart', ['Landroid/content/Context;', 'I'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(4)); // peerPub
      a.ifEqz(a.v(4), 'no_key');

      a.invokeStatic([a.v(3), a.p(0), a.v(4)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'encrypt', ['Ljava/lang/String;', 'Landroid/content/Context;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3)); // cipher
      a.invokeVirtual([a.v(3)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(4));
      a.ifEqz(a.v(4), 'enc_fail');

      a.constInt(a.v(4), 0);
      a.invokeInterface([a.v(0), a.v(2), a.v(4)], 'Landroid/view/inputmethod/InputConnection;', 'deleteSurroundingText', ['I', 'I'], 'Z');
      a.constInt(a.v(4), 1);
      a.invokeInterface([a.v(0), a.v(3), a.v(4)], 'Landroid/view/inputmethod/InputConnection;', 'commitText', ['Ljava/lang/CharSequence;', 'I'], 'Z');

      // Auto-clear clipboard if enabled
      a.constStr(a.v(4), 'auto_clear');
      a.constInt(a.v(5), 1);
      a.invokeStatic([a.p(0), a.v(4), a.v(5)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(4));
      a.ifEqz(a.v(4), 'skip_wipe');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'clearClipboard', ['Landroid/content/Context;'], 'V');
      a.label('skip_wipe');

      a.constInt(a.v(4), 0);
      a.invokeStatic([a.p(0), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getSelectedLinePart', ['Landroid/content/Context;', 'I'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(4));
      a.newInstance(a.v(5), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(5)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(6), '🔒 Encrypted for ');
      a.invokeVirtual([a.v(5), a.v(6)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(5), a.v(4)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(6), ' · Clipboard cleared');
      a.invokeVirtual([a.v(5), a.v(6)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(5)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(4));
      a.iputObj(a.v(4), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.constStr(a.v(4), '');
      a.iputObj(a.v(4), a.p(0), SVC, 'decryptedText', 'Ljava/lang/String;');
      a.goto('refresh');

      a.label('no_ic');
      a.constStr(a.v(1), 'Tap any message box first');
      a.iputObj(a.v(1), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh');
      a.label('empty_msg');
      a.constStr(a.v(1), 'Type a message first before tapping 🔒 Lock');
      a.iputObj(a.v(1), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh');
      a.label('already_enc');
      a.constStr(a.v(1), 'Message is already encrypted');
      a.iputObj(a.v(1), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh');
      a.label('no_key');
      a.constStr(a.v(1), 'Add a recipient key in 🔑 Keys first');
      a.iputObj(a.v(1), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh');
      a.label('enc_fail');
      a.constStr(a.v(1), 'Encryption failed — check recipient key');
      a.iputObj(a.v(1), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.label('refresh');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();
    },
  });

  // actionUnlock() -> void (strict copy-first + auto-wipe clipboard)
  svc.addMethod({
    name: 'actionUnlock',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 5,
    build(a) {
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'readClipboardText', ['Landroid/content/Context;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(1));
      a.ifEqz(a.v(1), 'copy_first');

      a.constStr(a.v(1), 'CEY_MSG[v1:');
      a.invokeVirtual([a.v(0), a.v(1)], 'Ljava/lang/String;', 'startsWith', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(1));
      a.ifEqz(a.v(1), 'not_cey');

      a.invokeStatic([a.v(0), a.p(0)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'decryptFromVault', ['Ljava/lang/String;', 'Landroid/content/Context;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'no_match');

      a.constStr(a.v(1), '\t');
      a.constInt(a.v(2), 2);
      a.invokeVirtual([a.v(0), a.v(1), a.v(2)], 'Ljava/lang/String;', 'split', ['Ljava/lang/String;', 'I'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constInt(a.v(1), 0);
      a.agetObj(a.v(1), a.v(0), a.v(1)); // senderLabel
      a.constInt(a.v(2), 1);
      a.agetObj(a.v(2), a.v(0), a.v(2)); // plaintext

      // Always auto-clear clipboard after successful decryption when auto_clear enabled
      a.constStr(a.v(3), 'auto_clear');
      a.constInt(a.v(4), 1);
      a.invokeStatic([a.p(0), a.v(3), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(3));
      a.ifEqz(a.v(3), 'skip_wipe');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'clearClipboard', ['Landroid/content/Context;'], 'V');
      a.label('skip_wipe');

      a.iputObj(a.v(1), a.p(0), SVC, 'decryptedSender', 'Ljava/lang/String;');
      a.iputObj(a.v(2), a.p(0), SVC, 'decryptedText', 'Ljava/lang/String;');
      a.constStr(a.v(3), '🔓 Decrypted & clipboard auto-cleared');
      a.iputObj(a.v(3), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh');

      a.label('copy_first');
      a.constStr(a.v(0), '📋 Copy a CEY_MSG[...] message first, then tap 🔓 Unlock');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh');

      a.label('not_cey');
      a.constStr(a.v(0), '📋 Clipboard text is not a CEY_MSG[...] encrypted payload');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh');

      a.label('no_match');
      a.constStr(a.v(0), '❌ No matching key in your vault. Add sender key in 🔑 Keys');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');

      a.label('refresh');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();
    },
  });

  // actionTranslate() -> void
  svc.addMethod({
    name: 'actionTranslate',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 6,
    build(a) {
      a.invokeVirtual([a.p(0)], SVC, 'getCurrentInputConnection', [], 'Landroid/view/inputmethod/InputConnection;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'empty');
      a.constInt(a.v(1), 4000);
      a.constInt(a.v(2), 0);
      a.invokeInterface([a.v(0), a.v(1), a.v(2)], 'Landroid/view/inputmethod/InputConnection;', 'getTextBeforeCursor', ['I', 'I'], 'Ljava/lang/CharSequence;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'empty');
      a.invokeInterface([a.v(0)], 'Ljava/lang/CharSequence;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.invokeVirtual([a.v(0)], 'Ljava/lang/String;', 'trim', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(1));
      a.invokeVirtual([a.v(1)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(1));
      a.ifEqz(a.v(1), 'empty');

      a.igetBool(a.v(1), a.p(0), SVC, 'esTarget', 'Z');
      a.ifNez(a.v(1), 'es_en');
      a.constStr(a.v(1), 'en');
      a.constStr(a.v(2), 'es');
      a.goto('start_tr');
      a.label('es_en');
      a.constStr(a.v(1), 'es');
      a.constStr(a.v(2), 'en');

      a.label('start_tr');
      a.constStr(a.v(3), '🌐 Translating...');
      a.iputObj(a.v(3), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');

      a.constStr(a.v(3), 'server_url');
      a.constStr(a.v(4), opts.serverUrl);
      a.invokeStatic([a.p(0), a.v(3), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getStr', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3));

      a.newInstance(a.v(4), TR_RUN);
      a.invokeDirect([a.v(4), a.p(0), a.v(0), a.v(1), a.v(2)], TR_RUN, '<init>', [SVC, 'Ljava/lang/String;', 'Ljava/lang/String;', 'Ljava/lang/String;'], 'V');
      a.invokeVirtual([a.v(4), a.v(3)], TR_RUN, 'setServerUrl', ['Ljava/lang/String;'], 'V');
      a.newInstance(a.v(5), 'Ljava/lang/Thread;');
      a.invokeDirect([a.v(5), a.v(4)], 'Ljava/lang/Thread;', '<init>', ['Ljava/lang/Runnable;'], 'V');
      a.invokeVirtual([a.v(5)], 'Ljava/lang/Thread;', 'start', [], 'V');
      a.retVoid();

      a.label('empty');
      a.constStr(a.v(0), 'Type message first to translate EN ↔ ES');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();
    },
  });

  // applyTranslation(int origLen, String translated, String dirLabel) -> void
  svc.addMethod({
    name: 'applyTranslation',
    params: ['I', 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 4,
    build(a) {
      a.invokeVirtual([a.p(0)], SVC, 'getCurrentInputConnection', [], 'Landroid/view/inputmethod/InputConnection;');
      a.moveResultObj(a.v(0));
      a.ifEqz(a.v(0), 'done');
      a.constInt(a.v(1), 0);
      a.invokeInterface([a.v(0), a.p(1), a.v(1)], 'Landroid/view/inputmethod/InputConnection;', 'deleteSurroundingText', ['I', 'I'], 'Z');
      a.constInt(a.v(1), 1);
      a.invokeInterface([a.v(0), a.p(2), a.v(1)], 'Landroid/view/inputmethod/InputConnection;', 'commitText', ['Ljava/lang/CharSequence;', 'I'], 'Z');
      a.newInstance(a.v(1), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(1)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(2), '🌐 Translated ');
      a.invokeVirtual([a.v(1), a.v(2)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(1), a.p(3)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(1)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(1));
      a.iputObj(a.v(1), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.label('done');
      a.retVoid();
    },
  });

  // actionVoice() -> void
  svc.addMethod({
    name: 'actionVoice',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 4,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.igetBool(a.v(0), a.p(0), SVC, 'listening', 'Z');
      a.ifEqz(a.v(0), 'start_listen');

      // Stop listening
      a.constInt(a.v(0), 0);
      a.iputBool(a.v(0), a.p(0), SVC, 'listening', 'Z');
      a.igetObj(a.v(0), a.p(0), SVC, 'recognizer', 'Landroid/speech/SpeechRecognizer;');
      a.ifEqz(a.v(0), 'refresh');
      a.invokeVirtual([a.v(0)], 'Landroid/speech/SpeechRecognizer;', 'stopListening', [], 'V');
      a.goto('refresh');

      a.label('start_listen');
      a.constStr(a.v(0), 'android.permission.RECORD_AUDIO');
      a.invokeVirtual([a.p(0), a.v(0)], 'Landroid/content/Context;', 'checkSelfPermission', ['Ljava/lang/String;'], 'I');
      a.moveResult(a.v(0));
      a.ifNez(a.v(0), 'need_perm');

      a.invokeStatic([a.p(0)], 'Landroid/speech/SpeechRecognizer;', 'isRecognitionAvailable', ['Landroid/content/Context;'], 'Z');
      a.moveResult(a.v(0));
      a.ifEqz(a.v(0), 'no_speech');

      a.igetObj(a.v(0), a.p(0), SVC, 'recognizer', 'Landroid/speech/SpeechRecognizer;');
      a.ifNez(a.v(0), 'have_rec');
      a.invokeStatic([a.p(0)], 'Landroid/speech/SpeechRecognizer;', 'createSpeechRecognizer', ['Landroid/content/Context;'], 'Landroid/speech/SpeechRecognizer;');
      a.moveResultObj(a.v(0));
      a.invokeVirtual([a.v(0), a.p(0)], 'Landroid/speech/SpeechRecognizer;', 'setRecognitionListener', ['Landroid/speech/RecognitionListener;'], 'V');
      a.iputObj(a.v(0), a.p(0), SVC, 'recognizer', 'Landroid/speech/SpeechRecognizer;');

      a.label('have_rec');
      a.newInstance(a.v(1), 'Landroid/content/Intent;');
      a.constStr(a.v(2), 'android.speech.action.RECOGNIZE_SPEECH');
      a.invokeDirect([a.v(1), a.v(2)], 'Landroid/content/Intent;', '<init>', ['Ljava/lang/String;'], 'V');
      a.constStr(a.v(2), 'android.speech.extra.LANGUAGE_MODEL');
      a.constStr(a.v(3), 'free_form');
      a.invokeVirtual([a.v(1), a.v(2), a.v(3)], 'Landroid/content/Intent;', 'putExtra', ['Ljava/lang/String;', 'Ljava/lang/String;'], 'Landroid/content/Intent;');
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/speech/SpeechRecognizer;', 'startListening', ['Landroid/content/Intent;'], 'V');
      a.constInt(a.v(0), 1);
      a.iputBool(a.v(0), a.p(0), SVC, 'listening', 'Z');
      a.constStr(a.v(0), '🎙 Listening... Speak now');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh');

      a.label('need_perm');
      a.constStr(a.v(0), '🎤 Grant Microphone permission in Ceyboard app to use Voice-to-Text');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.constInt(a.v(0), 12);
      a.constStr(a.v(1), '');
      a.invokeVirtual([a.p(0), a.v(0), a.v(1)], SVC, 'dispatchAction', ['I', 'Ljava/lang/String;'], 'V');
      a.retVoid();

      a.label('no_speech');
      a.constStr(a.v(0), '🎤 Speech recognition service unavailable on this device');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.label('try_e');
      a.goto('refresh');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.constInt(a.v(0), 0);
      a.iputBool(a.v(0), a.p(0), SVC, 'listening', 'Z');
      a.constStr(a.v(0), '🎤 Voice input failed to start');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.label('refresh');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();
    },
  });

  // actionAutoUpdate() -> void (checks latest version & immediately downloads/updates APK)
  svc.addMethod({
    name: 'actionAutoUpdate',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 4,
    build(a) {
      a.constStr(a.v(0), '⬆ Checking latest Ceyboard APK...');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.constStr(a.v(0), 'server_url');
      a.constStr(a.v(1), opts.serverUrl);
      a.invokeStatic([a.p(0), a.v(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getStr', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constStr(a.v(1), opts.version);
      a.newInstance(a.v(2), UPD_RUN);
      a.invokeDirect([a.v(2), a.p(0), a.v(1), a.v(0)], UPD_RUN, '<init>', [SVC, 'Ljava/lang/String;', 'Ljava/lang/String;'], 'V');
      a.newInstance(a.v(3), 'Ljava/lang/Thread;');
      a.invokeDirect([a.v(3), a.v(2)], 'Ljava/lang/Thread;', '<init>', ['Ljava/lang/Runnable;'], 'V');
      a.invokeVirtual([a.v(3)], 'Ljava/lang/Thread;', 'start', [], 'V');
      a.retVoid();
    },
  });

  // applyImeUpdateResult(String res) -> void
  svc.addMethod({
    name: 'applyImeUpdateResult',
    params: ['Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 5,
    build(a) {
      a.tryCatch('try_s', 'try_e', 'catch_e', 'Ljava/lang/Throwable;');
      a.label('try_s');
      a.constStr(a.v(0), 'UPDATE:');
      a.invokeVirtual([a.p(1), a.v(0)], 'Ljava/lang/String;', 'startsWith', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(0));
      a.ifEqz(a.v(0), 'chk_latest');

      a.constStr(a.v(0), ':');
      a.constInt(a.v(1), 3);
      a.invokeVirtual([a.p(1), a.v(0), a.v(1)], 'Ljava/lang/String;', 'split', ['Ljava/lang/String;', 'I'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constInt(a.v(1), 1);
      a.agetObj(a.v(1), a.v(0), a.v(1)); // ver
      a.constInt(a.v(2), 2);
      a.agetObj(a.v(2), a.v(0), a.v(2)); // dlPath

      a.constStr(a.v(3), 'server_url');
      a.constStr(a.v(4), opts.serverUrl);
      a.invokeStatic([a.p(0), a.v(3), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getStr', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3));

      a.newInstance(a.v(4), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(4)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual([a.v(4), a.v(3)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4), a.v(2)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3)); // fullUrl

      a.invokeStatic([a.v(3)], 'Landroid/net/Uri;', 'parse', ['Ljava/lang/String;'], 'Landroid/net/Uri;');
      a.moveResultObj(a.v(3));
      a.newInstance(a.v(4), 'Landroid/content/Intent;');
      a.constStr(a.v(0), 'android.intent.action.VIEW');
      a.invokeDirect([a.v(4), a.v(0), a.v(3)], 'Landroid/content/Intent;', '<init>', ['Ljava/lang/String;', 'Landroid/net/Uri;'], 'V');
      a.constInt(a.v(0), 0x10000000);
      a.invokeVirtual([a.v(4), a.v(0)], 'Landroid/content/Intent;', 'addFlags', ['I'], 'Landroid/content/Intent;');
      a.invokeVirtual([a.p(0), a.v(4)], 'Landroid/content/Context;', 'startActivity', ['Landroid/content/Intent;'], 'V');

      a.newInstance(a.v(4), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(4)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(0), '⬆ Downloading update v');
      a.invokeVirtual([a.v(4), a.v(0)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4), a.v(1)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh_upd');

      a.label('chk_latest');
      a.constStr(a.v(0), 'LATEST:');
      a.invokeVirtual([a.p(1), a.v(0)], 'Ljava/lang/String;', 'startsWith', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(0));
      a.ifEqz(a.v(0), 'upd_err');
      a.constStr(a.v(0), '✅ Ceyboard v' + opts.version + ' is up to date');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.goto('refresh_upd');

      a.label('upd_err');
      a.constStr(a.v(0), '⬆ Update check failed — check internet');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');
      a.label('try_e');
      a.goto('refresh_upd');

      a.label('catch_e');
      a.moveException(a.v(0));
      a.constStr(a.v(0), '⬆ Update check failed');
      a.iputObj(a.v(0), a.p(0), SVC, 'statusMsg', 'Ljava/lang/String;');

      a.label('refresh_upd');
      a.invokeVirtual([a.p(0)], SVC, 'rebuildView', [], 'V');
      a.retVoid();
    },
  });
}
