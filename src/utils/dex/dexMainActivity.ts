import type { DexBuilder } from '../dexAssembler.ts';

const COL_BG_LIGHT = 0xfff8fafc | 0;
const COL_BG_DARK = 0xff111827 | 0;
const COL_CARD_LIGHT = 0xffffffff | 0;
const COL_CARD_DARK = 0xff1f2937 | 0;
const COL_TEXT_LIGHT = 0xff0f172a | 0;
const COL_TEXT_DARK = 0xfff8fafc | 0;
const COL_MUTED = 0xff64748b | 0;
const COL_BLUE = 0xff0b57d0 | 0;
const COL_GREEN = 0xff047857 | 0;
const COL_RED = 0xffdc2626 | 0;
const COL_SLATE_BTN_LIGHT = 0xffe2e8f0 | 0;
const COL_SLATE_BTN_DARK = 0xff374151 | 0;
const COL_BORDER_LIGHT = 0xffcbd5e1 | 0;
const COL_BORDER_DARK = 0xff374151 | 0;
const COL_WHITE = 0xffffffff | 0;

export function emitMainActivityClasses(
  dex: DexBuilder,
  opts: { serverUrl: string; version: string }
) {
  const ACT = 'Lcom/ceyboard/ime/MainActivity;';
  const ACT_LISTENER = 'Lcom/ceyboard/ime/ActClickListener;';
  const UPD_RUN = 'Lcom/ceyboard/ime/ActUpdateRunnable;';
  const UPD_APPLY = 'Lcom/ceyboard/ime/ActUpdateApplyRunnable;';

  // ==========================================================================
  // 1. ActClickListener
  // ==========================================================================
  const listenerCls = dex.defineClass({
    descriptor: ACT_LISTENER,
    superDescriptor: 'Ljava/lang/Object;',
    interfaces: ['Landroid/view/View$OnClickListener;'],
    accessFlags: 0x0001,
  });
  listenerCls.addField('act', ACT, 0x0002);
  listenerCls.addField('op', 'I', 0x0002);
  listenerCls.addField('arg', 'I', 0x0002);

  listenerCls.addMethod({
    name: '<init>',
    params: [ACT, 'I', 'I'],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 0,
    build(a) {
      a.invokeDirect([a.p(0)], 'Ljava/lang/Object;', '<init>', [], 'V');
      a.iputObj(a.p(1), a.p(0), ACT_LISTENER, 'act', ACT);
      a.iput(a.p(2), a.p(0), ACT_LISTENER, 'op', 'I');
      a.iput(a.p(3), a.p(0), ACT_LISTENER, 'arg', 'I');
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
      a.igetObj(a.v(0), a.p(0), ACT_LISTENER, 'act', ACT);
      a.iget(a.v(1), a.p(0), ACT_LISTENER, 'op', 'I');
      a.iget(a.v(2), a.p(0), ACT_LISTENER, 'arg', 'I');
      a.invokeVirtual([a.v(0), a.v(1), a.v(2)], ACT, 'onAction', ['I', 'I'], 'V');
      a.retVoid();
    },
  });

  // ==========================================================================
  // 2. ActUpdateApplyRunnable & ActUpdateRunnable
  // ==========================================================================
  const updApplyCls = dex.defineClass({
    descriptor: UPD_APPLY,
    superDescriptor: 'Ljava/lang/Object;',
    interfaces: ['Ljava/lang/Runnable;'],
    accessFlags: 0x0001,
  });
  updApplyCls.addField('act', ACT, 0x0002);
  updApplyCls.addField('result', 'Ljava/lang/String;', 0x0002);

  updApplyCls.addMethod({
    name: '<init>',
    params: [ACT, 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 0,
    build(a) {
      a.invokeDirect([a.p(0)], 'Ljava/lang/Object;', '<init>', [], 'V');
      a.iputObj(a.p(1), a.p(0), UPD_APPLY, 'act', ACT);
      a.iputObj(a.p(2), a.p(0), UPD_APPLY, 'result', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  updApplyCls.addMethod({
    name: 'run',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 2,
    build(a) {
      a.igetObj(a.v(0), a.p(0), UPD_APPLY, 'act', ACT);
      a.igetObj(a.v(1), a.p(0), UPD_APPLY, 'result', 'Ljava/lang/String;');
      a.invokeVirtual([a.v(0), a.v(1)], ACT, 'applyUpdateResult', ['Ljava/lang/String;'], 'V');
      a.retVoid();
    },
  });

  const updRunCls = dex.defineClass({
    descriptor: UPD_RUN,
    superDescriptor: 'Ljava/lang/Object;',
    interfaces: ['Ljava/lang/Runnable;'],
    accessFlags: 0x0001,
  });
  updRunCls.addField('act', ACT, 0x0002);
  updRunCls.addField('curVer', 'Ljava/lang/String;', 0x0002);
  updRunCls.addField('serverUrl', 'Ljava/lang/String;', 0x0002);

  updRunCls.addMethod({
    name: '<init>',
    params: [ACT, 'Ljava/lang/String;', 'Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 0,
    build(a) {
      a.invokeDirect([a.p(0)], 'Ljava/lang/Object;', '<init>', [], 'V');
      a.iputObj(a.p(1), a.p(0), UPD_RUN, 'act', ACT);
      a.iputObj(a.p(2), a.p(0), UPD_RUN, 'curVer', 'Ljava/lang/String;');
      a.iputObj(a.p(3), a.p(0), UPD_RUN, 'serverUrl', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  updRunCls.addMethod({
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
      a.igetObj(a.v(1), a.p(0), UPD_RUN, 'act', ACT);
      a.newInstance(a.v(2), UPD_APPLY);
      a.invokeDirect([a.v(2), a.v(1), a.v(0)], UPD_APPLY, '<init>', [ACT, 'Ljava/lang/String;'], 'V');
      a.invokeStatic([], 'Landroid/os/Looper;', 'getMainLooper', [], 'Landroid/os/Looper;');
      a.moveResultObj(a.v(0));
      a.newInstance(a.v(1), 'Landroid/os/Handler;');
      a.invokeDirect([a.v(1), a.v(0)], 'Landroid/os/Handler;', '<init>', ['Landroid/os/Looper;'], 'V');
      a.invokeVirtual([a.v(1), a.v(2)], 'Landroid/os/Handler;', 'post', ['Ljava/lang/Runnable;'], 'Z');
      a.retVoid();
    },
  });

  // ==========================================================================
  // 3. MainActivity (extends Activity)
  // ==========================================================================
  const act = dex.defineClass({
    descriptor: ACT,
    superDescriptor: 'Landroid/app/Activity;',
    accessFlags: 0x0001,
  });

  act.addField('container', 'Landroid/widget/LinearLayout;', 0x0002);
  act.addField('labelInput', 'Landroid/widget/EditText;', 0x0002);
  act.addField('keyInput', 'Landroid/widget/EditText;', 0x0002);
  act.addField('updateStatus', 'Ljava/lang/String;', 0x0002);
  act.addField('updateDownloadUrl', 'Ljava/lang/String;', 0x0002);

  act.addMethod({
    name: '<init>',
    params: [],
    ret: 'V',
    accessFlags: 0x10001,
    locals: 1,
    build(a) {
      a.invokeDirect([a.p(0)], 'Landroid/app/Activity;', '<init>', [], 'V');
      a.constStr(a.v(0), 'Installed v' + opts.version + ' · Tap to check for updates');
      a.iputObj(a.v(0), a.p(0), ACT, 'updateStatus', 'Ljava/lang/String;');
      a.constStr(a.v(0), '');
      a.iputObj(a.v(0), a.p(0), ACT, 'updateDownloadUrl', 'Ljava/lang/String;');
      a.retVoid();
    },
  });

  act.addMethod({
    name: 'onCreate',
    params: ['Landroid/os/Bundle;'],
    ret: 'V',
    accessFlags: 0x0004, // protected
    locals: 4,
    build(a) {
      a.invokeSuper([a.p(0), a.p(1)], 'Landroid/app/Activity;', 'onCreate', ['Landroid/os/Bundle;'], 'V');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'ensureDefaults', ['Landroid/content/Context;'], 'V');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'getMyPublicKey', ['Landroid/content/Context;'], 'Ljava/lang/String;');

      a.newInstance(a.v(0), 'Landroid/widget/ScrollView;');
      a.invokeDirect([a.v(0), a.p(0)], 'Landroid/widget/ScrollView;', '<init>', ['Landroid/content/Context;'], 'V');
      a.newInstance(a.v(1), 'Landroid/widget/LinearLayout;');
      a.invokeDirect([a.v(1), a.p(0)], 'Landroid/widget/LinearLayout;', '<init>', ['Landroid/content/Context;'], 'V');
      a.constInt(a.v(2), 1); // VERTICAL
      a.invokeVirtual([a.v(1), a.v(2)], 'Landroid/widget/LinearLayout;', 'setOrientation', ['I'], 'V');
      a.iputObj(a.v(1), a.p(0), ACT, 'container', 'Landroid/widget/LinearLayout;');
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/ScrollView;', 'addView', ['Landroid/view/View;'], 'V');
      a.invokeVirtual([a.p(0), a.v(0)], 'Landroid/app/Activity;', 'setContentView', ['Landroid/view/View;'], 'V');
      a.invokeVirtual([a.p(0)], ACT, 'rebuildUi', [], 'V');
      a.retVoid();
    },
  });

  act.addField('curCard', 'Landroid/widget/LinearLayout;', 0x0002);

  // cBtn(String text, int op, int arg, int styleType) -> void (adds styled button to this.curCard)
  // styleType: 0 = blue primary, 1 = neutral slate, 2 = green, 3 = red
  act.addMethod({
    name: 'cBtn',
    params: ['Ljava/lang/String;', 'I', 'I', 'I'],
    ret: 'V',
    accessFlags: 0x0002,
    locals: 5,
    build(a) {
      a.newInstance(a.v(0), 'Landroid/widget/TextView;');
      a.invokeDirect([a.v(0), a.p(0)], 'Landroid/widget/TextView;', '<init>', ['Landroid/content/Context;'], 'V');
      a.invokeVirtual([a.v(0), a.p(1)], 'Landroid/widget/TextView;', 'setText', ['Ljava/lang/CharSequence;'], 'V');
      a.constFloat(a.v(1), 14.0);
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/TextView;', 'setTextSize', ['F'], 'V');
      a.constInt(a.v(1), 17);
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/TextView;', 'setGravity', ['I'], 'V');

      a.constInt(a.v(1), COL_BLUE);
      a.constInt(a.v(2), COL_WHITE);
      a.constInt(a.v(3), 1);
      a.ifNe(a.p(4), a.v(3), 'chk_green');
      a.constStr(a.v(3), 'dark_mode');
      a.constInt(a.v(4), 0);
      a.invokeStatic([a.p(0), a.v(3), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(3));
      a.ifNez(a.v(3), 'sl_dark');
      a.constInt(a.v(1), COL_SLATE_BTN_LIGHT);
      a.constInt(a.v(2), COL_TEXT_LIGHT);
      a.goto('style_done');
      a.label('sl_dark');
      a.constInt(a.v(1), COL_SLATE_BTN_DARK);
      a.constInt(a.v(2), COL_TEXT_DARK);
      a.goto('style_done');

      a.label('chk_green');
      a.constInt(a.v(3), 2);
      a.ifNe(a.p(4), a.v(3), 'chk_red');
      a.constInt(a.v(1), COL_GREEN);
      a.goto('style_done');

      a.label('chk_red');
      a.constInt(a.v(3), 3);
      a.ifNe(a.p(4), a.v(3), 'style_done');
      a.constInt(a.v(1), COL_RED);

      a.label('style_done');
      a.invokeVirtual([a.v(0), a.v(2)], 'Landroid/widget/TextView;', 'setTextColor', ['I'], 'V');
      a.constInt(a.v(2), 10);
      a.invokeStatic([a.p(0), a.v(2)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(2));
      a.constInt(a.v(3), 0);
      a.invokeStatic([a.v(1), a.v(2), a.v(3), a.v(3)], 'Lcom/ceyboard/ime/CeyboardVault;', 'pillBg', ['I', 'I', 'I', 'I'], 'Landroid/graphics/drawable/GradientDrawable;');
      a.moveResultObj(a.v(1));
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/view/View;', 'setBackground', ['Landroid/graphics/drawable/Drawable;'], 'V');

      a.constInt(a.v(1), 14);
      a.invokeStatic([a.p(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(1));
      a.constInt(a.v(2), 11);
      a.invokeStatic([a.p(0), a.v(2)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(2));
      a.invokeVirtual([a.v(0), a.v(1), a.v(2), a.v(1), a.v(2)], 'Landroid/view/View;', 'setPadding', ['I', 'I', 'I', 'I'], 'V');

      a.newInstance(a.v(1), 'Landroid/widget/LinearLayout$LayoutParams;');
      a.constInt(a.v(2), -1);
      a.constInt(a.v(3), -2);
      a.invokeDirect([a.v(1), a.v(2), a.v(3)], 'Landroid/widget/LinearLayout$LayoutParams;', '<init>', ['I', 'I'], 'V');
      a.constInt(a.v(2), 6);
      a.invokeStatic([a.p(0), a.v(2)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(2));
      a.constInt(a.v(3), 0);
      a.invokeVirtual([a.v(1), a.v(3), a.v(2), a.v(3), a.v(3)], 'Landroid/widget/LinearLayout$LayoutParams;', 'setMargins', ['I', 'I', 'I', 'I'], 'V');
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/view/View;', 'setLayoutParams', ['Landroid/view/ViewGroup$LayoutParams;'], 'V');

      a.newInstance(a.v(1), ACT_LISTENER);
      a.invokeDirect([a.v(1), a.p(0), a.p(2), a.p(3)], ACT_LISTENER, '<init>', [ACT, 'I', 'I'], 'V');
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/view/View;', 'setOnClickListener', ['Landroid/view/View$OnClickListener;'], 'V');
      a.igetObj(a.v(1), a.p(0), ACT, 'curCard', 'Landroid/widget/LinearLayout;');
      a.invokeVirtual([a.v(1), a.v(0)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');
      a.retVoid();
    },
  });

  // Helper: addLabel(LinearLayout parent, String text, int sp, int color)
  act.addMethod({
    name: 'addLabel',
    params: ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'],
    ret: 'V',
    accessFlags: 0x0002,
    locals: 4,
    build(a) {
      a.newInstance(a.v(0), 'Landroid/widget/TextView;');
      a.invokeDirect([a.v(0), a.p(0)], 'Landroid/widget/TextView;', '<init>', ['Landroid/content/Context;'], 'V');
      a.invokeVirtual([a.v(0), a.p(2)], 'Landroid/widget/TextView;', 'setText', ['Ljava/lang/CharSequence;'], 'V');
      a.intToFloat(a.v(1), a.p(3));
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/TextView;', 'setTextSize', ['F'], 'V');
      a.invokeVirtual([a.v(0), a.p(4)], 'Landroid/widget/TextView;', 'setTextColor', ['I'], 'V');
      a.constInt(a.v(1), 4);
      a.invokeStatic([a.p(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(1));
      a.constInt(a.v(2), 0);
      a.invokeVirtual([a.v(0), a.v(2), a.v(1), a.v(2), a.v(1)], 'Landroid/view/View;', 'setPadding', ['I', 'I', 'I', 'I'], 'V');
      a.invokeVirtual([a.p(1), a.v(0)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');
      a.retVoid();
    },
  });

  // Helper: newCard() -> LinearLayout (adds styled rounded card to container)
  act.addMethod({
    name: 'newCard',
    params: [],
    ret: 'Landroid/widget/LinearLayout;',
    accessFlags: 0x0002,
    locals: 6,
    build(a) {
      a.constStr(a.v(0), 'dark_mode');
      a.constInt(a.v(1), 0);
      a.invokeStatic([a.p(0), a.v(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(0));
      a.ifNez(a.v(0), 'c_dark');
      a.constInt(a.v(1), COL_CARD_LIGHT);
      a.constInt(a.v(2), COL_BORDER_LIGHT);
      a.goto('c_col');
      a.label('c_dark');
      a.constInt(a.v(1), COL_CARD_DARK);
      a.constInt(a.v(2), COL_BORDER_DARK);
      a.label('c_col');

      a.newInstance(a.v(0), 'Landroid/widget/LinearLayout;');
      a.invokeDirect([a.v(0), a.p(0)], 'Landroid/widget/LinearLayout;', '<init>', ['Landroid/content/Context;'], 'V');
      a.constInt(a.v(3), 1);
      a.invokeVirtual([a.v(0), a.v(3)], 'Landroid/widget/LinearLayout;', 'setOrientation', ['I'], 'V');

      a.constInt(a.v(3), 14);
      a.invokeStatic([a.p(0), a.v(3)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(3));
      a.constInt(a.v(4), 1);
      a.invokeStatic([a.p(0), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(4));
      a.invokeStatic([a.v(1), a.v(3), a.v(4), a.v(2)], 'Lcom/ceyboard/ime/CeyboardVault;', 'pillBg', ['I', 'I', 'I', 'I'], 'Landroid/graphics/drawable/GradientDrawable;');
      a.moveResultObj(a.v(1));
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/view/View;', 'setBackground', ['Landroid/graphics/drawable/Drawable;'], 'V');
      a.invokeVirtual([a.v(0), a.v(3), a.v(3), a.v(3), a.v(3)], 'Landroid/view/View;', 'setPadding', ['I', 'I', 'I', 'I'], 'V');

      a.newInstance(a.v(1), 'Landroid/widget/LinearLayout$LayoutParams;');
      a.constInt(a.v(2), -1);
      a.constInt(a.v(4), -2);
      a.invokeDirect([a.v(1), a.v(2), a.v(4)], 'Landroid/widget/LinearLayout$LayoutParams;', '<init>', ['I', 'I'], 'V');
      a.constInt(a.v(2), 10);
      a.invokeStatic([a.p(0), a.v(2)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(2));
      a.constInt(a.v(4), 0);
      a.invokeVirtual([a.v(1), a.v(4), a.v(4), a.v(4), a.v(2)], 'Landroid/widget/LinearLayout$LayoutParams;', 'setMargins', ['I', 'I', 'I', 'I'], 'V');
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/view/View;', 'setLayoutParams', ['Landroid/view/ViewGroup$LayoutParams;'], 'V');

      a.igetObj(a.v(1), a.p(0), ACT, 'container', 'Landroid/widget/LinearLayout;');
      a.invokeVirtual([a.v(1), a.v(0)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');
      a.retObj(a.v(0));
    },
  });

  // Helper: newEditText(LinearLayout card, String hint, int textColor) -> EditText
  act.addMethod({
    name: 'newEdit',
    params: ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I'],
    ret: 'Landroid/widget/EditText;',
    accessFlags: 0x0002,
    locals: 5,
    build(a) {
      a.newInstance(a.v(0), 'Landroid/widget/EditText;');
      a.invokeDirect([a.v(0), a.p(0)], 'Landroid/widget/EditText;', '<init>', ['Landroid/content/Context;'], 'V');
      a.invokeVirtual([a.v(0), a.p(2)], 'Landroid/widget/EditText;', 'setHint', ['Ljava/lang/CharSequence;'], 'V');
      a.invokeVirtual([a.v(0), a.p(3)], 'Landroid/widget/TextView;', 'setTextColor', ['I'], 'V');
      a.constInt(a.v(1), COL_MUTED);
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/TextView;', 'setHintTextColor', ['I'], 'V');
      a.constFloat(a.v(1), 14.0);
      a.invokeVirtual([a.v(0), a.v(1)], 'Landroid/widget/TextView;', 'setTextSize', ['F'], 'V');
      a.constInt(a.v(1), 10);
      a.invokeStatic([a.p(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(1));
      a.invokeVirtual([a.v(0), a.v(1), a.v(1), a.v(1), a.v(1)], 'Landroid/view/View;', 'setPadding', ['I', 'I', 'I', 'I'], 'V');
      a.invokeVirtual([a.p(1), a.v(0)], 'Landroid/view/ViewGroup;', 'addView', ['Landroid/view/View;'], 'V');
      a.retObj(a.v(0));
    },
  });

  // rebuildUi() -> void
  act.addMethod({
    name: 'rebuildUi',
    params: [],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 10,
    build(a) {
      a.igetObj(a.v(0), a.p(0), ACT, 'container', 'Landroid/widget/LinearLayout;');
      a.invokeVirtual([a.v(0)], 'Landroid/view/ViewGroup;', 'removeAllViews', [], 'V');

      // dark -> v(1), txtColor -> v(2)
      a.constStr(a.v(3), 'dark_mode');
      a.constInt(a.v(4), 0);
      a.invokeStatic([a.p(0), a.v(3), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(1));
      a.ifNez(a.v(1), 'ui_dark');
      a.constInt(a.v(3), COL_BG_LIGHT);
      a.constInt(a.v(2), COL_TEXT_LIGHT);
      a.goto('ui_bg');
      a.label('ui_dark');
      a.constInt(a.v(3), COL_BG_DARK);
      a.constInt(a.v(2), COL_TEXT_DARK);
      a.label('ui_bg');
      a.invokeVirtual([a.v(0), a.v(3)], 'Landroid/view/View;', 'setBackgroundColor', ['I'], 'V');
      a.constInt(a.v(3), 16);
      a.invokeStatic([a.p(0), a.v(3)], 'Lcom/ceyboard/ime/CeyboardVault;', 'dp', ['Landroid/content/Context;', 'I'], 'I');
      a.moveResult(a.v(3));
      a.invokeVirtual([a.v(0), a.v(3), a.v(3), a.v(3), a.v(3)], 'Landroid/view/View;', 'setPadding', ['I', 'I', 'I', 'I'], 'V');

      // Header title
      a.constStr(a.v(3), 'Ceyboard E2E Keyboard · v' + opts.version);
      a.constInt(a.v(4), 21);
      a.invokeVirtual([a.p(0), a.v(0), a.v(3), a.v(4), a.v(2)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');
      a.constStr(a.v(3), 'Android 8.0+ Input Method · ECDH P-256 + AES-256-GCM');
      a.constInt(a.v(4), 13);
      a.constInt(a.v(5), COL_MUTED);
      a.invokeVirtual([a.p(0), a.v(0), a.v(3), a.v(4), a.v(5)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');

      // Card 1: Enable & Select Keyboard
      a.invokeVirtual([a.p(0)], ACT, 'newCard', [], 'Landroid/widget/LinearLayout;');
      a.moveResultObj(a.v(3)); // card
      a.constStr(a.v(4), '1. Activate Ceyboard Keyboard');
      a.constInt(a.v(5), 16);
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(5), a.v(2)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');
      // Use contiguous registers v(4..9) for 6-arg addBtn? Let's call helper `cBtn(text, op, arg, style)` after fixing below — wait: right here let's use cBtn with curCard!
      a.iputObj(a.v(3), a.p(0), ACT, 'curCard', 'Landroid/widget/LinearLayout;');

      const cardBtn = (label: string, op: number, arg: number, style: number) => {
        a.constStr(a.v(4), label);
        a.constInt(a.v(5), op);
        a.constInt(a.v(6), arg);
        a.constInt(a.v(7), style);
        a.invokeVirtual([a.p(0), a.v(4), a.v(5), a.v(6), a.v(7)], ACT, 'cBtn', ['Ljava/lang/String;', 'I', 'I', 'I'], 'V');
      };

      cardBtn('Open Android Keyboard Settings', 1, 0, 0);
      cardBtn('Switch Active Keyboard (Picker)', 2, 0, 1);
      cardBtn('Allow Microphone for Voice-to-Text', 3, 0, 1);

      // Card 2: Sandbox Test Box
      a.invokeVirtual([a.p(0)], ACT, 'newCard', [], 'Landroid/widget/LinearLayout;');
      a.moveResultObj(a.v(3));
      a.iputObj(a.v(3), a.p(0), ACT, 'curCard', 'Landroid/widget/LinearLayout;');
      a.constStr(a.v(4), '2. Test Ceyboard Live');
      a.constInt(a.v(5), 16);
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(5), a.v(2)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');
      a.constStr(a.v(4), 'Tap here to type, Lock 🔒, Unlock 🔓, EN→ES 🌐, or Voice 🎤...');
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(2)], ACT, 'newEdit', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I'], 'Landroid/widget/EditText;');

      // Card 3: My Public Key
      a.invokeVirtual([a.p(0)], ACT, 'newCard', [], 'Landroid/widget/LinearLayout;');
      a.moveResultObj(a.v(3));
      a.iputObj(a.v(3), a.p(0), ACT, 'curCard', 'Landroid/widget/LinearLayout;');
      a.constStr(a.v(4), '3. My Ceyboard Key (Share Only This)');
      a.constInt(a.v(5), 16);
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(5), a.v(2)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'getMyPublicKey', ['Landroid/content/Context;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(4));
      a.constInt(a.v(5), 11);
      a.constInt(a.v(6), COL_MUTED);
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(5), a.v(6)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');
      cardBtn('Copy My Key', 4, 0, 0);
      cardBtn('Rotate My Keypair', 5, 0, 1);

      // Card 4: Saved Keys Vault
      a.invokeVirtual([a.p(0)], ACT, 'newCard', [], 'Landroid/widget/LinearLayout;');
      a.moveResultObj(a.v(3));
      a.iputObj(a.v(3), a.p(0), ACT, 'curCard', 'Landroid/widget/LinearLayout;');
      a.constStr(a.v(4), '4. Saved Keys Vault (Unlimited)');
      a.constInt(a.v(5), 16);
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(5), a.v(2)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');
      a.constStr(a.v(4), 'Contact label (e.g. Alex)');
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(2)], ACT, 'newEdit', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I'], 'Landroid/widget/EditText;');
      a.moveResultObj(a.v(4));
      a.iputObj(a.v(4), a.p(0), ACT, 'labelInput', 'Landroid/widget/EditText;');
      a.constStr(a.v(4), 'Paste peer key (CEY1:...)');
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(2)], ACT, 'newEdit', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I'], 'Landroid/widget/EditText;');
      a.moveResultObj(a.v(4));
      a.iputObj(a.v(4), a.p(0), ACT, 'keyInput', 'Landroid/widget/EditText;');
      cardBtn('+ Save Peer Key to Vault', 6, 0, 2);

      // List all saved keys with Delete buttons
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getSavedLines', ['Landroid/content/Context;'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(4)); // lines
      a.arrayLength(a.v(5), a.v(4)); // len
      a.constInt(a.v(6), 0); // i = 0
      a.label('k_loop');
      a.ifGe(a.v(6), a.v(5), 'card_settings');
      a.agetObj(a.v(7), a.v(4), a.v(6));
      a.constStr(a.v(8), '\t');
      a.invokeVirtual([a.v(7), a.v(8)], 'Ljava/lang/String;', 'split', ['Ljava/lang/String;'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(7));
      a.arrayLength(a.v(8), a.v(7));
      a.constInt(a.v(9), 2);
      a.ifLt(a.v(8), a.v(9), 'k_next');

      a.constInt(a.v(8), 0);
      a.agetObj(a.v(8), a.v(7), a.v(8)); // label
      a.constInt(a.v(9), 1);
      a.agetObj(a.v(9), a.v(7), a.v(9)); // pubKey
      a.invokeStatic([a.v(9)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'fingerprint', ['Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(9));

      a.newInstance(a.v(7), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(7)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual([a.v(7), a.v(8)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.constStr(a.v(8), ' · ');
      a.invokeVirtual([a.v(7), a.v(8)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(7), a.v(9)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(7)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(7));
      a.constInt(a.v(8), 13);
      a.invokeVirtual([a.p(0), a.v(3), a.v(7), a.v(8), a.v(2)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');

      a.constStr(a.v(7), 'Remove Above Key');
      a.constInt(a.v(8), 7);
      a.constInt(a.v(9), 3);
      a.invokeVirtual([a.p(0), a.v(7), a.v(8), a.v(6), a.v(9)], ACT, 'cBtn', ['Ljava/lang/String;', 'I', 'I', 'I'], 'V');

      a.label('k_next');
      a.addIntLit8(a.v(6), a.v(6), 1);
      a.goto('k_loop');

      // Card 5: Settings & Auto-Updater
      a.label('card_settings');
      a.invokeVirtual([a.p(0)], ACT, 'newCard', [], 'Landroid/widget/LinearLayout;');
      a.moveResultObj(a.v(3));
      a.iputObj(a.v(3), a.p(0), ACT, 'curCard', 'Landroid/widget/LinearLayout;');
      a.constStr(a.v(4), '5. Preferences & Auto-Updater');
      a.constInt(a.v(5), 16);
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(5), a.v(2)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');

      a.ifNez(a.v(1), 'dm_on');
      cardBtn('Dark Mode: OFF (Tap to Enable)', 8, 0, 1);
      a.goto('nr_chk');
      a.label('dm_on');
      cardBtn('Dark Mode: ON (Tap to Disable)', 8, 0, 0);

      a.label('nr_chk');
      a.constStr(a.v(4), 'number_row');
      a.constInt(a.v(5), 1);
      a.invokeStatic([a.p(0), a.v(4), a.v(5)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(4));
      a.ifNez(a.v(4), 'nr_on');
      cardBtn('Number Row: OFF', 9, 0, 1);
      a.goto('ac_chk');
      a.label('nr_on');
      cardBtn('Number Row: ON', 9, 0, 0);

      a.label('ac_chk');
      a.constStr(a.v(4), 'auto_clear');
      a.constInt(a.v(5), 1);
      a.invokeStatic([a.p(0), a.v(4), a.v(5)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
      a.moveResult(a.v(4));
      a.ifNez(a.v(4), 'ac_on');
      cardBtn('Auto-Clear Clipboard: OFF', 10, 0, 1);
      a.goto('upd_sec');
      a.label('ac_on');
      cardBtn('Auto-Clear Clipboard: ON', 10, 0, 2);

      a.label('upd_sec');
      a.igetObj(a.v(4), a.p(0), ACT, 'updateStatus', 'Ljava/lang/String;');
      a.constInt(a.v(5), 13);
      a.constInt(a.v(6), COL_MUTED);
      a.invokeVirtual([a.p(0), a.v(3), a.v(4), a.v(5), a.v(6)], ACT, 'addLabel', ['Landroid/widget/LinearLayout;', 'Ljava/lang/String;', 'I', 'I'], 'V');
      cardBtn('Check for APK Updates', 11, 0, 0);

      a.igetObj(a.v(4), a.p(0), ACT, 'updateDownloadUrl', 'Ljava/lang/String;');
      a.invokeVirtual([a.v(4)], 'Ljava/lang/String;', 'length', [], 'I');
      a.moveResult(a.v(4));
      a.ifEqz(a.v(4), 'done');
      cardBtn('Download & Install New APK', 12, 0, 2);

      a.label('done');
      a.retVoid();
    },
  });

  // cBtn(String text, int op, int arg, int styleType) -> void (calls addBtn via curCard!)
  // Wait: calling addBtn from cBtn still has 6 args (`this`, `curCard`, `p1..p4`), so let's make `cBtn` DO the work of `addBtn` directly using `this.curCard` and REMOVE `addBtn` completely!
  // Let's replace `addBtn` + `btn` cleanly in a follow-up edit or right now? Wait — let's write the file with `cBtn` directly instead of `addBtn` + `btn`! Let's check: we haven't written the file yet — wait: let's finish inspecting `onAction` and `applyUpdateResult` too so we write the entire clean file in one shot!

  // onAction(int op, int arg) -> void
  act.addMethod({
    name: 'onAction',
    params: ['I', 'I'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 5,
    build(a) {
      a.constInt(a.v(0), 1);
      a.ifEq(a.p(1), a.v(0), 'op_ime_settings');
      a.constInt(a.v(0), 2);
      a.ifEq(a.p(1), a.v(0), 'op_picker');
      a.constInt(a.v(0), 3);
      a.ifEq(a.p(1), a.v(0), 'op_mic_perm');
      a.constInt(a.v(0), 4);
      a.ifEq(a.p(1), a.v(0), 'op_copy_my');
      a.constInt(a.v(0), 5);
      a.ifEq(a.p(1), a.v(0), 'op_rotate_my');
      a.constInt(a.v(0), 6);
      a.ifEq(a.p(1), a.v(0), 'op_add_key');
      a.constInt(a.v(0), 7);
      a.ifEq(a.p(1), a.v(0), 'op_del_key');
      a.constInt(a.v(0), 8);
      a.ifEq(a.p(1), a.v(0), 'op_toggle_dark');
      a.constInt(a.v(0), 9);
      a.ifEq(a.p(1), a.v(0), 'op_toggle_num');
      a.constInt(a.v(0), 10);
      a.ifEq(a.p(1), a.v(0), 'op_toggle_clear');
      a.constInt(a.v(0), 11);
      a.ifEq(a.p(1), a.v(0), 'op_check_upd');
      a.constInt(a.v(0), 12);
      a.ifEq(a.p(1), a.v(0), 'op_dl_upd');
      a.retVoid();

      // 1: Input Method Settings
      a.label('op_ime_settings');
      a.newInstance(a.v(0), 'Landroid/content/Intent;');
      a.constStr(a.v(1), 'android.settings.INPUT_METHOD_SETTINGS');
      a.invokeDirect([a.v(0), a.v(1)], 'Landroid/content/Intent;', '<init>', ['Ljava/lang/String;'], 'V');
      a.invokeVirtual([a.p(0), a.v(0)], 'Landroid/app/Activity;', 'startActivity', ['Landroid/content/Intent;'], 'V');
      a.retVoid();

      // 2: IME Picker
      a.label('op_picker');
      a.constStr(a.v(0), 'input_method');
      a.invokeVirtual([a.p(0), a.v(0)], 'Landroid/content/Context;', 'getSystemService', ['Ljava/lang/String;'], 'Ljava/lang/Object;');
      a.moveResultObj(a.v(0));
      a.checkCast(a.v(0), 'Landroid/view/inputmethod/InputMethodManager;');
      a.ifEqz(a.v(0), 'done');
      a.invokeVirtual([a.v(0)], 'Landroid/view/inputmethod/InputMethodManager;', 'showInputMethodPicker', [], 'V');
      a.retVoid();

      // 3: Request RECORD_AUDIO permission
      a.label('op_mic_perm');
      a.constInt(a.v(0), 1);
      a.newArray(a.v(0), a.v(0), '[Ljava/lang/String;');
      a.constInt(a.v(1), 0);
      a.constStr(a.v(2), 'android.permission.RECORD_AUDIO');
      a.aputObj(a.v(2), a.v(0), a.v(1));
      a.constInt(a.v(1), 101);
      a.invokeVirtual([a.p(0), a.v(0), a.v(1)], 'Landroid/app/Activity;', 'requestPermissions', ['[Ljava/lang/String;', 'I'], 'V');
      a.retVoid();

      // 4: Copy My Key
      a.label('op_copy_my');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'getMyPublicKey', ['Landroid/content/Context;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.invokeStatic([a.p(0), a.v(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'setClipboardText', ['Landroid/content/Context;', 'Ljava/lang/String;'], 'V');
      a.constStr(a.v(0), 'Copied your CEY1 public key');
      a.invokeStatic([a.p(0), a.v(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'toast', ['Landroid/content/Context;', 'Ljava/lang/String;'], 'V');
      a.retVoid();

      // 5: Rotate My Key
      a.label('op_rotate_my');
      a.invokeStatic([a.p(0)], 'Lcom/ceyboard/ime/CeyboardCrypto;', 'rotateMyKey', ['Landroid/content/Context;'], 'Ljava/lang/String;');
      a.constStr(a.v(0), 'Generated fresh P-256 identity keypair');
      a.invokeStatic([a.p(0), a.v(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'toast', ['Landroid/content/Context;', 'Ljava/lang/String;'], 'V');
      a.invokeVirtual([a.p(0)], ACT, 'rebuildUi', [], 'V');
      a.retVoid();

      // 6: Add Peer Key
      a.label('op_add_key');
      a.igetObj(a.v(0), a.p(0), ACT, 'labelInput', 'Landroid/widget/EditText;');
      a.invokeVirtual([a.v(0)], 'Landroid/widget/EditText;', 'getText', [], 'Landroid/text/Editable;');
      a.moveResultObj(a.v(0));
      a.invokeInterface([a.v(0)], 'Ljava/lang/CharSequence;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));

      a.igetObj(a.v(1), a.p(0), ACT, 'keyInput', 'Landroid/widget/EditText;');
      a.invokeVirtual([a.v(1)], 'Landroid/widget/EditText;', 'getText', [], 'Landroid/text/Editable;');
      a.moveResultObj(a.v(1));
      a.invokeInterface([a.v(1)], 'Ljava/lang/CharSequence;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(1));

      a.invokeStatic([a.p(0), a.v(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'addKeyEntry', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(0));
      a.ifEqz(a.v(0), 'bad_key');
      a.constStr(a.v(0), 'Saved peer key to Ceyboard vault');
      a.invokeStatic([a.p(0), a.v(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'toast', ['Landroid/content/Context;', 'Ljava/lang/String;'], 'V');
      a.invokeVirtual([a.p(0)], ACT, 'rebuildUi', [], 'V');
      a.retVoid();
      a.label('bad_key');
      a.constStr(a.v(0), 'Key must start with CEY1: (valid P-256 public key)');
      a.invokeStatic([a.p(0), a.v(0)], 'Lcom/ceyboard/ime/CeyboardVault;', 'toast', ['Landroid/content/Context;', 'Ljava/lang/String;'], 'V');
      a.retVoid();

      // 7: Delete Key at arg
      a.label('op_del_key');
      a.invokeStatic([a.p(0), a.p(2)], 'Lcom/ceyboard/ime/CeyboardVault;', 'deleteKeyAt', ['Landroid/content/Context;', 'I'], 'V');
      a.invokeVirtual([a.p(0)], ACT, 'rebuildUi', [], 'V');
      a.retVoid();

      // 8, 9, 10: Boolean toggles
      const emitToggle = (lbl: string, prefKey: string, defVal: number) => {
        a.label(lbl);
        a.constStr(a.v(0), prefKey);
        a.constInt(a.v(1), defVal);
        a.invokeStatic([a.p(0), a.v(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'Z');
        a.moveResult(a.v(1));
        a.constInt(a.v(2), 1);
        a.xorInt(a.v(1), a.v(1), a.v(2));
        a.invokeStatic([a.p(0), a.v(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'setBool', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Z'], 'V');
        a.invokeVirtual([a.p(0)], ACT, 'rebuildUi', [], 'V');
        a.retVoid();
      };
      emitToggle('op_toggle_dark', 'dark_mode', 0);
      emitToggle('op_toggle_num', 'number_row', 1);
      emitToggle('op_toggle_clear', 'auto_clear', 1);

      // 11: Check for APK Updates
      a.label('op_check_upd');
      a.constStr(a.v(0), 'Checking for updates...');
      a.iputObj(a.v(0), a.p(0), ACT, 'updateStatus', 'Ljava/lang/String;');
      a.invokeVirtual([a.p(0)], ACT, 'rebuildUi', [], 'V');
      a.constStr(a.v(0), 'server_url');
      a.constStr(a.v(1), opts.serverUrl);
      a.invokeStatic([a.p(0), a.v(0), a.v(1)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getStr', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constStr(a.v(1), opts.version);
      a.newInstance(a.v(2), UPD_RUN);
      a.invokeDirect([a.v(2), a.p(0), a.v(1), a.v(0)], UPD_RUN, '<init>', [ACT, 'Ljava/lang/String;', 'Ljava/lang/String;'], 'V');
      a.newInstance(a.v(3), 'Ljava/lang/Thread;');
      a.invokeDirect([a.v(3), a.v(2)], 'Ljava/lang/Thread;', '<init>', ['Ljava/lang/Runnable;'], 'V');
      a.invokeVirtual([a.v(3)], 'Ljava/lang/Thread;', 'start', [], 'V');
      a.retVoid();

      // 12: Download APK Update URL
      a.label('op_dl_upd');
      a.igetObj(a.v(0), a.p(0), ACT, 'updateDownloadUrl', 'Ljava/lang/String;');
      a.invokeStatic([a.v(0)], 'Landroid/net/Uri;', 'parse', ['Ljava/lang/String;'], 'Landroid/net/Uri;');
      a.moveResultObj(a.v(0));
      a.newInstance(a.v(1), 'Landroid/content/Intent;');
      a.constStr(a.v(2), 'android.intent.action.VIEW');
      a.invokeDirect([a.v(1), a.v(2), a.v(0)], 'Landroid/content/Intent;', '<init>', ['Ljava/lang/String;', 'Landroid/net/Uri;'], 'V');
      a.invokeVirtual([a.p(0), a.v(1)], 'Landroid/app/Activity;', 'startActivity', ['Landroid/content/Intent;'], 'V');
      a.label('done');
      a.retVoid();
    },
  });

  // applyUpdateResult(String res) -> void
  act.addMethod({
    name: 'applyUpdateResult',
    params: ['Ljava/lang/String;'],
    ret: 'V',
    accessFlags: 0x0001,
    locals: 5,
    build(a) {
      a.constStr(a.v(0), 'UPDATE:');
      a.invokeVirtual([a.p(1), a.v(0)], 'Ljava/lang/String;', 'startsWith', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(0));
      a.ifEqz(a.v(0), 'not_upd');

      a.constStr(a.v(0), ':');
      a.constInt(a.v(1), 3);
      a.invokeVirtual([a.p(1), a.v(0), a.v(1)], 'Ljava/lang/String;', 'split', ['Ljava/lang/String;', 'I'], '[Ljava/lang/String;');
      a.moveResultObj(a.v(0));
      a.constInt(a.v(1), 1);
      a.agetObj(a.v(1), a.v(0), a.v(1)); // newVer
      a.constInt(a.v(2), 2);
      a.agetObj(a.v(2), a.v(0), a.v(2)); // dlPath

      a.newInstance(a.v(3), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(3)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.constStr(a.v(4), 'Update available: v');
      a.invokeVirtual([a.v(3), a.v(4)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(3), a.v(1)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(3)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3));
      a.iputObj(a.v(3), a.p(0), ACT, 'updateStatus', 'Ljava/lang/String;');

      a.constStr(a.v(3), 'server_url');
      a.constStr(a.v(4), opts.serverUrl);
      a.invokeStatic([a.p(0), a.v(3), a.v(4)], 'Lcom/ceyboard/ime/CeyboardVault;', 'getStr', ['Landroid/content/Context;', 'Ljava/lang/String;', 'Ljava/lang/String;'], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3));
      a.newInstance(a.v(4), 'Ljava/lang/StringBuilder;');
      a.invokeDirect([a.v(4)], 'Ljava/lang/StringBuilder;', '<init>', [], 'V');
      a.invokeVirtual([a.v(4), a.v(3)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4), a.v(2)], 'Ljava/lang/StringBuilder;', 'append', ['Ljava/lang/String;'], 'Ljava/lang/StringBuilder;');
      a.invokeVirtual([a.v(4)], 'Ljava/lang/StringBuilder;', 'toString', [], 'Ljava/lang/String;');
      a.moveResultObj(a.v(3));
      a.iputObj(a.v(3), a.p(0), ACT, 'updateDownloadUrl', 'Ljava/lang/String;');
      a.goto('refresh');

      a.label('not_upd');
      a.constStr(a.v(0), 'LATEST:');
      a.invokeVirtual([a.p(1), a.v(0)], 'Ljava/lang/String;', 'startsWith', ['Ljava/lang/String;'], 'Z');
      a.moveResult(a.v(0));
      a.ifEqz(a.v(0), 'is_err');
      a.constStr(a.v(0), 'Up to date (v' + opts.version + ')');
      a.iputObj(a.v(0), a.p(0), ACT, 'updateStatus', 'Ljava/lang/String;');
      a.constStr(a.v(0), '');
      a.iputObj(a.v(0), a.p(0), ACT, 'updateDownloadUrl', 'Ljava/lang/String;');
      a.goto('refresh');

      a.label('is_err');
      a.constStr(a.v(0), 'Could not reach update server (check internet)');
      a.iputObj(a.v(0), a.p(0), ACT, 'updateStatus', 'Ljava/lang/String;');

      a.label('refresh');
      a.invokeVirtual([a.p(0)], ACT, 'rebuildUi', [], 'V');
      a.retVoid();
    },
  });
}
