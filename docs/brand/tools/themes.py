# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Writes colour themes from a palette token file. The token file is the single source; nothing here holds a colour
except the per-key alpha suffixes that give washes and translucent marks.

Usage, from the repository root:
    python3 docs/brand/tools/themes.py docs/brand/tokens/rockling.json --install          # the product's four themes
    python3 docs/brand/tools/themes.py docs/brand/tokens/rockling.json docs/brand/rockling/themes
    python3 docs/brand/tools/themes.py docs/brand/tokens/touchstone.json <folder>        # the retired Touchstone themes

With --install, each theme is written to the folder the token file's `install` names for it (the dark and light themes
to extensions/theme-touchstone, the high-contrast ones to extensions/theme-onyx).

Each entry of the token file's `themes` becomes one theme: `dark` and `light`, and `hcDark` and `hcLight` when present
(high contrast: every surface gets a border, `contrastBorder`, and focus and the active item get `contrastActiveBorder`).
"""
import json,sys,pathlib
TOKENS=json.loads(pathlib.Path(sys.argv[1]).read_text())
INSTALL=sys.argv[2]=='--install'
OUT=None if INSTALL else pathlib.Path(sys.argv[2])
P=TOKENS['themes']
def colors(p,dark,hc=False):
 c={}
 a=lambda k,v:c.__setitem__(k,v)
 # Base
 for k,v in {'foreground':p['fg'],'descriptionForeground':p['fgMuted'],'disabledForeground':p['ghost'],'errorForeground':p['err'],'icon.foreground':p['fgSecondary'],
  'focusBorder':p['steel'],'contrastBorder':None,'selection.background':p['sel'],'widget.shadow':p['shadow'],'widget.border':p['line'],'sash.hoverBorder':p['steel'],
  'textLink.foreground':p['steelText'],'textLink.activeForeground':p['steel'],'textPreformat.foreground':p['fg'],'textPreformat.background':p['raised'],'textBlockQuote.background':p['recessed'],'textBlockQuote.border':p['lineStrong'],'textCodeBlock.background':p['recessed'],'textSeparator.foreground':p['line'],
  'window.activeBorder':p['line'],'window.inactiveBorder':p['line'],
  # Chrome: one recessed surface for every frame, so the editor leads.
  'titleBar.activeBackground':p['recessed'],'titleBar.activeForeground':p['fgSecondary'],'titleBar.inactiveBackground':p['recessed'],'titleBar.inactiveForeground':p['fgMuted'],'titleBar.border':p['line'],
  'activityBar.background':p['recessed'],'activityBar.foreground':p['fg'],'activityBar.inactiveForeground':p['fgMuted'],'activityBar.border':p['line'],'activityBar.activeBorder':p['fg'],'activityBar.activeBackground':'#00000000',
  'activityBarBadge.background':p['active'],'activityBarBadge.foreground':p['fgStrong'],
  'activityBarTop.foreground':p['fg'],'activityBarTop.inactiveForeground':p['fgMuted'],'activityBarTop.activeBorder':p['fg'],
  'sideBar.background':p['recessed'],'sideBar.foreground':p['fgSecondary'],'sideBar.border':p['line'],'sideBarTitle.foreground':p['fgSecondary'],
  'sideBarSectionHeader.background':p['recessed'],'sideBarSectionHeader.foreground':p['fgSecondary'],'sideBarSectionHeader.border':p['line'],
  'panel.background':p['recessed'],'panel.border':p['line'],'panelTitle.activeForeground':p['fg'],'panelTitle.activeBorder':p['fg'],'panelTitle.inactiveForeground':p['fgMuted'],'panelInput.border':p['line'],'panelSectionHeader.background':p['recessed'],
  'statusBar.background':p['recessed'],'statusBar.foreground':p['fgMuted'],'statusBar.border':p['line'],'statusBar.noFolderBackground':p['recessed'],'statusBar.noFolderForeground':p['fgMuted'],
  'statusBar.debuggingBackground':p['recessed'],'statusBar.debuggingForeground':p['warn'],'statusBar.debuggingBorder':p['warn'],'statusBar.focusBorder':p['steel'],
  'statusBarItem.hoverBackground':p['hover'],'statusBarItem.hoverForeground':p['fg'],'statusBarItem.activeBackground':p['active'],'statusBarItem.remoteBackground':p['recessed'],'statusBarItem.remoteForeground':p['fgSecondary'],
  'statusBarItem.prominentBackground':p['active'],'statusBarItem.prominentForeground':p['fg'],'statusBarItem.prominentHoverBackground':p['hover'],
  'statusBarItem.errorBackground':p['recessed'],'statusBarItem.errorForeground':p['err'],'statusBarItem.warningBackground':p['recessed'],'statusBarItem.warningForeground':p['warn'],'statusBarItem.focusBorder':p['steel'],
  # Editor
  'editor.background':p['base'],'editor.foreground':p['fg'],'editorLineNumber.foreground':p['faint'],'editorLineNumber.activeForeground':p['fgSecondary'],
  'editorCursor.foreground':p['fgStrong'],'editor.selectionBackground':p['sel'],'editor.inactiveSelectionBackground':p['selInactive'],'editor.selectionHighlightBackground':p['selHi'],
  'editor.wordHighlightBackground':p['selHi'],'editor.wordHighlightStrongBackground':p['selHi'],'editor.findMatchBackground':p['find'],'editor.findMatchHighlightBackground':p['findHi'],'editor.findMatchBorder':p['warn'],
  'editor.lineHighlightBackground':p['raised'] if dark else '#F3F4F680','editor.lineHighlightBorder':'#00000000','editor.rangeHighlightBackground':p['selInactive'],
  'editorLink.activeForeground':p['steelText'],'editorWhitespace.foreground':p['line'],'editorIndentGuide.background1':p['line'],'editorIndentGuide.activeBackground1':p['lineStrong'],'editorRuler.foreground':p['line'],
  'editorBracketMatch.background':p['selHi'],'editorBracketMatch.border':p['lineStrong'],
  'editorBracketHighlight.foreground1':p['syn']['punct'],'editorBracketHighlight.foreground2':p['syn']['keyword'],'editorBracketHighlight.foreground3':p['syn']['type'],'editorBracketHighlight.foreground4':p['syn']['func'],'editorBracketHighlight.foreground5':p['syn']['number'],'editorBracketHighlight.foreground6':p['syn']['string'],
  'editorBracketHighlight.unexpectedBracket.foreground':p['err'],
  'editorGutter.background':p['base'],'editorGutter.addedBackground':p['ok'],'editorGutter.modifiedBackground':p['steel'],'editorGutter.deletedBackground':p['err'],
  'editorOverviewRuler.border':'#00000000','editorOverviewRuler.addedForeground':p['ok']+'99','editorOverviewRuler.modifiedForeground':p['steel']+'99','editorOverviewRuler.deletedForeground':p['err']+'99',
  'editorOverviewRuler.errorForeground':p['err'],'editorOverviewRuler.warningForeground':p['warn'],'editorOverviewRuler.findMatchForeground':p['warn']+'99',
  'editorWidget.background':p['overlay'],'editorWidget.foreground':p['fg'],'editorWidget.border':p['line'],'editorWidget.resizeBorder':p['steel'],
  'editorSuggestWidget.background':p['overlay'],'editorSuggestWidget.border':p['line'],'editorSuggestWidget.foreground':p['fg'],'editorSuggestWidget.selectedBackground':p['active'],'editorSuggestWidget.selectedForeground':p['fgStrong'],'editorSuggestWidget.highlightForeground':p['steelText'],'editorSuggestWidget.focusHighlightForeground':p['steelText'],
  'editorHoverWidget.background':p['overlay'],'editorHoverWidget.border':p['line'],'editorHoverWidget.foreground':p['fg'],'editorHoverWidget.statusBarBackground':p['raised'],
  # Ghost text is the model's proposal at its smallest: it gets the decision accent, quietly.
  'editorGhostText.foreground':p['goldText']+('A6' if dark else 'B3'),'editorGhostText.border':'#00000000',
  'editorError.foreground':p['err'],'editorWarning.foreground':p['warn'],'editorInfo.foreground':p['steel'],'editorHint.foreground':p['fgMuted'],
  'editorCodeLens.foreground':p['fgMuted'],'editorInlayHint.foreground':p['fgMuted'],'editorInlayHint.background':p['raised'],
  'editorStickyScroll.background':p['base'],'editorStickyScroll.shadow':p['shadow'],'editorStickyScrollHover.background':p['hover'],
  'diffEditor.insertedTextBackground':p['diffIns'],'diffEditor.removedTextBackground':p['diffDel'],'diffEditor.insertedLineBackground':p['diffInsLine'],'diffEditor.removedLineBackground':p['diffDelLine'],
  'diffEditor.border':p['line'],'diffEditor.diagonalFill':p['line'],'diffEditorGutter.insertedLineBackground':p['diffIns'],'diffEditorGutter.removedLineBackground':p['diffDel'],
  'inlineEdit.modifiedBackground':p['gold']+'1F','inlineEdit.modifiedChangedTextBackground':p['gold']+'33','inlineEdit.originalBackground':p['err']+'14','inlineEdit.originalChangedTextBackground':p['err']+'26',
  'inlineEdit.gutterIndicator.primaryBackground':p['gold'],'inlineEdit.gutterIndicator.primaryForeground':p['goldFg'],'inlineEdit.gutterIndicator.primaryBorder':p['goldMark'],
  'editorGroup.border':p['line'],'editorGroup.dropBackground':p['selInactive'],'editorGroupHeader.tabsBackground':p['recessed'],'editorGroupHeader.tabsBorder':p['line'],'editorGroupHeader.noTabsBackground':p['base'],
  'tab.activeBackground':p['base'],'tab.activeForeground':p['fgStrong'],'tab.activeBorder':p['base'],'tab.activeBorderTop':p['fgMuted'],'tab.unfocusedActiveBorderTop':p['line'],
  'tab.inactiveBackground':p['recessed'],'tab.inactiveForeground':p['fgMuted'],'tab.border':p['line'],'tab.hoverBackground':p['hover'],'tab.unfocusedActiveForeground':p['fgSecondary'],'tab.unfocusedInactiveForeground':p['fgMuted'],
  'tab.lastPinnedBorder':p['lineStrong'],'tab.dragAndDropBorder':p['steel'],
  'breadcrumb.foreground':p['fgMuted'],'breadcrumb.background':p['base'],'breadcrumb.focusForeground':p['fg'],'breadcrumb.activeSelectionForeground':p['fgStrong'],'breadcrumbPicker.background':p['overlay'],
  'editorPane.background':p['base'],
  # Lists and trees: selection is information, so it is steel, never gold.
  'list.activeSelectionBackground':p['active'],'list.activeSelectionForeground':p['fgStrong'],'list.activeSelectionIconForeground':p['fgStrong'],'list.inactiveSelectionBackground':p['hover'],'list.inactiveSelectionForeground':p['fg'],
  'list.hoverBackground':p['hover'],'list.hoverForeground':p['fg'],'list.focusBackground':p['active'],'list.focusOutline':p['steel'],'list.inactiveFocusOutline':'#00000000',
  'list.highlightForeground':p['steelText'],'list.focusHighlightForeground':p['steelText'],'list.errorForeground':p['err'],'list.warningForeground':p['warn'],'list.dropBackground':p['selInactive'],'list.deemphasizedForeground':p['fgMuted'],
  'tree.indentGuidesStroke':p['line'],'tree.inactiveIndentGuidesStroke':p['line'],
  'scrollbar.shadow':'#00000000','scrollbarSlider.background':p['fgMuted']+'33','scrollbarSlider.hoverBackground':p['fgMuted']+'55','scrollbarSlider.activeBackground':p['fgMuted']+'77',
  'progressBar.background':p['steel'],
  # Controls. The primary button is where the user decides: it is the only gold fill in the chrome.
  'button.background':p['gold'],'button.foreground':p['goldFg'],'button.hoverBackground':p['goldHover'],'button.border':'#00000000','button.separator':p['goldFg']+'40',
  'button.secondaryBackground':p['raised'] if dark else p['hover'],'button.secondaryForeground':p['fg'],'button.secondaryHoverBackground':p['active'],
  'badge.background':p['active'],'badge.foreground':p['fg'],
  'input.background':p['raised'] if dark else p['raised'],'input.foreground':p['fg'],'input.border':p['line'],'input.placeholderForeground':p['fgMuted'],
  'inputOption.activeBackground':p['selHi'],'inputOption.activeBorder':p['steel'],'inputOption.activeForeground':p['fgStrong'],'inputOption.hoverBackground':p['hover'],
  'inputValidation.errorBackground':p['overlay'],'inputValidation.errorBorder':p['err'],'inputValidation.errorForeground':p['fg'],
  'inputValidation.warningBackground':p['overlay'],'inputValidation.warningBorder':p['warn'],'inputValidation.infoBackground':p['overlay'],'inputValidation.infoBorder':p['steel'],
  'dropdown.background':p['raised'],'dropdown.foreground':p['fg'],'dropdown.border':p['line'],'dropdown.listBackground':p['overlay'],
  'checkbox.background':p['raised'],'checkbox.border':p['lineStrong'],'checkbox.foreground':p['fgStrong'],'checkbox.selectBackground':p['overlay'],'checkbox.selectBorder':p['steel'],
  'radio.activeForeground':p['fgStrong'],'radio.activeBackground':p['selHi'],'radio.activeBorder':p['steel'],
  'toolbar.hoverBackground':p['hover'],'toolbar.activeBackground':p['active'],
  'keybindingLabel.background':p['raised'],'keybindingLabel.foreground':p['fgSecondary'],'keybindingLabel.border':p['line'],'keybindingLabel.bottomBorder':p['lineStrong'],
  'pickerGroup.foreground':p['fgMuted'],'pickerGroup.border':p['line'],
  'quickInput.background':p['overlay'],'quickInput.foreground':p['fg'],'quickInputTitle.background':p['raised'],'quickInputList.focusBackground':p['active'],'quickInputList.focusForeground':p['fgStrong'],'quickInputList.focusIconForeground':p['fgStrong'],
  'commandCenter.background':p['raised'] if dark else p['hover'],'commandCenter.foreground':p['fgSecondary'],'commandCenter.activeBackground':p['active'],'commandCenter.border':p['line'],'commandCenter.inactiveBorder':p['line'],
  'notifications.background':p['overlay'],'notifications.foreground':p['fg'],'notifications.border':p['line'],'notificationCenterHeader.background':p['raised'],'notificationCenterHeader.foreground':p['fgSecondary'],
  'notificationLink.foreground':p['steelText'],'notificationsErrorIcon.foreground':p['err'],'notificationsWarningIcon.foreground':p['warn'],'notificationsInfoIcon.foreground':p['steel'],
  'notificationToast.border':p['line'],
  'peekView.border':p['lineStrong'],'peekViewEditor.background':p['recessed'],'peekViewResult.background':p['recessed'],'peekViewTitle.background':p['raised'],
  'peekViewResult.selectionBackground':p['active'],'peekViewEditor.matchHighlightBackground':p['find'],'peekViewResult.matchHighlightBackground':p['find'],
  'peekViewTitleLabel.foreground':p['fg'],'peekViewTitleDescription.foreground':p['fgMuted'],
  'menu.background':p['overlay'],'menu.foreground':p['fg'],'menu.selectionBackground':p['active'],'menu.selectionForeground':p['fgStrong'],'menu.separatorBackground':p['line'],'menu.border':p['line'],
  'menubar.selectionBackground':p['hover'],'menubar.selectionForeground':p['fg'],
  'gitDecoration.modifiedResourceForeground':p['steelText'],'gitDecoration.addedResourceForeground':p['ok'],'gitDecoration.untrackedResourceForeground':p['ok'],
  'gitDecoration.deletedResourceForeground':p['err'],'gitDecoration.ignoredResourceForeground':p['ghost'],'gitDecoration.conflictingResourceForeground':p['warn'],'gitDecoration.renamedResourceForeground':p['steelText'],
  'minimap.selectionHighlight':p['sel'],'minimap.findMatchHighlight':p['find'],'minimap.background':p['base'],'minimapSlider.background':p['fgMuted']+'22','minimapSlider.hoverBackground':p['fgMuted']+'33',
  'debugToolBar.background':p['overlay'],'debugIcon.breakpointForeground':p['err'],
  'welcomePage.progress.foreground':p['steel'],'welcomePage.progress.background':p['line'],'welcomePage.tileBackground':p['raised'],'welcomePage.tileHoverBackground':p['hover'],'welcomePage.tileBorder':p['line'],
  'walkThrough.embeddedEditorBackground':p['recessed'],
  'terminal.background':p['recessed'],'terminal.foreground':p['fg'],'terminalCursor.foreground':p['fgStrong'],'terminal.selectionBackground':p['sel'],'terminal.border':p['line'],
  'terminal.findMatchBackground':p['find'],'terminal.findMatchHighlightBackground':p['findHi'],
  'chat.requestBackground':p['raised'] if dark else p['recessed'],'chat.requestBorder':p['line'],'chat.slashCommandBackground':p['selHi'],'chat.slashCommandForeground':p['steelText'],
  'chat.avatarBackground':p['raised'],'chat.avatarForeground':p['fgSecondary'],'chat.editedFileForeground':p['goldText'],
  'charts.foreground':p['fg'],'charts.lines':p['line'],'charts.red':p['err'],'charts.blue':p['steel'],'charts.yellow':p['gold'],'charts.orange':p['warn'],'charts.green':p['ok'],'charts.purple':p['syn']['type'],
  'testing.iconPassed':p['ok'],'testing.iconFailed':p['err'],'testing.iconErrored':p['err'],'testing.iconQueued':p['fgMuted'],'testing.iconUnset':p['fgMuted'],'testing.iconSkipped':p['fgMuted'],
  'problemsErrorIcon.foreground':p['err'],'problemsWarningIcon.foreground':p['warn'],'problemsInfoIcon.foreground':p['steel'],
  'settings.headerForeground':p['fgStrong'],'settings.modifiedItemIndicator':p['steel'],'settings.focusedRowBackground':p['raised'],'settings.rowHoverBackground':p['raised'],'settings.focusedRowBorder':p['steel'],
  'settings.textInputBackground':p['raised'],'settings.numberInputBackground':p['raised'],'settings.dropdownBackground':p['raised'],'settings.checkboxBackground':p['raised'],
  'symbolIcon.functionForeground':p['syn']['func'],'symbolIcon.methodForeground':p['syn']['func'],'symbolIcon.classForeground':p['syn']['type'],'symbolIcon.variableForeground':p['steelText'],
  # Onyx colours: the decision accent and the three states.
  'onyx.accent':p['goldMark'],'onyx.accentForeground':p['goldText'],'onyx.accentSoft':p['gold']+('26' if dark else '1F'),'onyx.glow':p['gold']+('40' if dark else '33'),
  'onyx.ok':p['ok'],'onyx.warn':p['warn'],'onyx.error':p['err'],
 }.items():
  if v is not None: a(k,v)
 if 'inkFill' in p:
  # Rockling rules (the token file opts in with ink*). The chrome follows the shell spec's key-to-role table
  # (docs/brand/specs/shell.md b6) and the AI-surfaces spec's theme keys (ai-surfaces.md, "Theme keys this spec needs"):
  # primary buttons are ink, gold fills only the buttons that settle a proposal (onyx.decisionButton.*), acceptance is
  # onyx.ink, proposal diffs have their own added-line colour, onyx.glow is gone, and gold appears only on the keys of
  # the gold allow-list.
  border=p['line']
  for k,v in {
   'commandCenter.background':p['recessed'],'commandCenter.activeBackground':p['hover'],'commandCenter.inactiveBorder':'#00000000',
   'badge.foreground':p['fgStrong'],
   'tab.activeBorderTop':'#00000000','tab.unfocusedActiveBorderTop':'#00000000',
   'statusBarItem.remoteForeground':p['fgMuted'],
   'button.background':p['inkFill'],'button.hoverBackground':p['inkFillHover'],'button.foreground':p['inkOnFill'],'button.separator':p['inkOnFill']+'40',
   'button.secondaryBackground':p['raised'],
   'onyx.decisionButton.background':p['gold'],'onyx.decisionButton.hoverBackground':p['goldHover'],'onyx.decisionButton.foreground':p['goldFg'],
   'onyx.ink':p['ink'],
   # Proposal diffs: the added lines are a proposal, so they take the proposal wash, never ok green. Git diffs keep diffEditor.*.
   'onyx.proposalInsertedBackground':p['gold']+('26' if dark else '1F'),
   # Charts: the product's charts stop using yellow; its value is a yellow of its own, not the decision gold.
   'charts.yellow':p['ansi']['yellow'],
   # The code-action lightbulb offers, it does not ask for a decision: secondary text, not upstream's yellow; the auto-fix
   # bulb is information (steel), not upstream's blue.
   # The floating cards of upstream's modern layout draw their edge in surface.border, which only that layout uses:
   # Hairline, like every other part border (shell spec b1), instead of upstream's foreground-at-15% blend.
   'surface.border':border,
   'editorLightBulb.foreground':p['fgSecondary'],'editorLightBulbAutoFix.foreground':p['steel'],'editorLightBulbAi.foreground':p['fgSecondary'],
  }.items(): a(k,v)
  c.pop('onyx.glow',None)
  if hc:
   ground,text,muted=p['base'],p['fg'],p['fgMuted']
   for k,v in {
    # Shell spec b6, high-contrast column.
    'titleBar.activeForeground':text,'commandCenter.foreground':text,'commandCenter.activeBackground':p['hover'],'commandCenter.inactiveBorder':border,
    'activityBar.activeBorder':p['focusOutline'],'activityBarTop.activeBorder':p['focusOutline'],
    'activityBarBadge.background':text,'activityBarBadge.foreground':ground,'badge.background':text,'badge.foreground':ground,
    'sideBar.foreground':text,'sideBarTitle.foreground':text,'sideBarSectionHeader.foreground':text,
    'tab.activeBorderTop':p['focusOutline'],'tab.unfocusedActiveForeground':text,'tab.lastPinnedBorder':border,
    'breadcrumb.focusForeground':text,'breadcrumb.activeSelectionForeground':text,'breadcrumbPicker.background':ground,
    'panelTitle.activeBorder':p['focusOutline'],
    'statusBar.foreground':text,'statusBar.noFolderForeground':text,
    'statusBarItem.activeBackground':ground,'statusBarItem.prominentBackground':ground,
    'quickInput.background':ground,'menu.background':ground,'notifications.background':ground,
    'quickInputTitle.background':ground,'notificationCenterHeader.background':ground,'notificationCenterHeader.foreground':text,
    'quickInputList.focusBackground':p['hover'],'menu.selectionBackground':p['hover'],
    'notificationLink.foreground':p['steelText'],
    'widget.shadow':'#00000000',
    'button.border':border,'button.foreground':ground,'button.separator':ground+'40','button.secondaryBackground':ground,'button.secondaryHoverBackground':p['hover'],
    'onyx.decisionButton.foreground':p['goldFg'],
    'checkbox.background':ground,'checkbox.border':border,'checkbox.selectBackground':ground,
    'inputOption.activeBackground':'#00000000',
    'scrollbarSlider.background':muted+'66','scrollbarSlider.hoverBackground':muted+'99','scrollbarSlider.activeBackground':muted+'CC',
    'textLink.activeForeground':text,'editorLineNumber.activeForeground':text,
    'onyx.accentForeground':p['goldText'],'onyx.accentSoft':'#00000000',
    # The proposal wash is transparent in high contrast (the dashed rule carries it); proposal diffs keep a visible tint.
    'onyx.proposalInsertedBackground':p['gold']+'33',
    # Ghost text is the full decision text colour with a gold border, so a proposal never relies on transparency.
    'editorGhostText.foreground':p['goldText'],'editorGhostText.border':p['goldMark'],
   }.items(): a(k,v)
 if hc:
  # High contrast: a border on every surface, and the active item and focus outlined.
  for k,v in {'contrastBorder':p['line'],'contrastActiveBorder':p['focusOutline']}.items(): a(k,v)
 # ANSI
 an=p['ansi']; m={'black':'Black','red':'Red','green':'Green','yellow':'Yellow','blue':'Blue','magenta':'Magenta','cyan':'Cyan','white':'White'}
 for k,n in m.items():
  a(f'terminal.ansi{n}',an[k]); a(f'terminal.ansiBright{n}',an['b'+k])
 return c
def tokens(s,dark):
 T=lambda name,scope,fg=None,style=None:{'name':name,'scope':scope,'settings':{k:v for k,v in (('foreground',fg),('fontStyle',style)) if v is not None}}
 return [
  T('Comments',['comment','punctuation.definition.comment','string.comment'],s['comment'],'italic'),
  T('Keywords and storage',['keyword','storage','storage.type','storage.modifier','keyword.control','keyword.operator.new','keyword.operator.expression','keyword.operator.logical','keyword.operator.wordlike'],s['keyword']),
  T('Operators',['keyword.operator','punctuation','meta.brace','punctuation.separator','punctuation.terminator','punctuation.accessor'],s['punct']),
  T('Strings',['string','string.quoted','string.template','punctuation.definition.string','markup.inline.raw','markup.fenced_code'],s['string']),
  T('Escapes and regular expressions',['constant.character.escape','string.regexp','constant.other.placeholder','constant.character.format.placeholder'],s['escape']),
  T('Numbers and constants',['constant.numeric','constant.language','constant.other','support.constant','variable.other.constant','variable.other.enummember','constant.character'],s['number']),
  T('Functions',['entity.name.function','support.function','meta.function-call.generic','variable.function','entity.name.method'],s['func']),
  T('Types and classes',['entity.name.type','entity.name.class','entity.other.inherited-class','support.type','support.class','entity.name.namespace','storage.type.cs','storage.type.java','entity.name.type.module'],s['type']),
  T('Variables',['variable','variable.other','variable.other.readwrite','meta.definition.variable','entity.name.variable'],s['variable']),
  T('Parameters',['variable.parameter','meta.parameter'],s['param'],'italic'),
  T('Properties',['variable.other.property','variable.other.object.property','support.variable.property','meta.object-literal.key','entity.name.tag.yaml','support.type.property-name'],s['property']),
  T('Decorators and annotations',['meta.decorator','punctuation.decorator','entity.name.function.decorator','storage.type.annotation'],s['decorator']),
  T('Tags',['entity.name.tag','punctuation.definition.tag'],s['tag']),
  T('Attributes',['entity.other.attribute-name'],s['attr']),
  T('Language variables',['variable.language','support.variable'],s['keyword'],'italic'),
  T('Markdown headings',['markup.heading','entity.name.section','markup.heading punctuation.definition.heading'],s['heading'],'bold'),
  T('Markdown emphasis',['markup.italic'],None,'italic'),
  T('Markdown strong',['markup.bold'],s['heading'],'bold'),
  T('Markdown links',['markup.underline.link','string.other.link','markup.link'],s['link']),
  T('Markdown quotes and lists',['markup.quote','punctuation.definition.list.begin.markdown','punctuation.definition.quote.begin.markdown'],s['comment']),
  T('Markdown tables',['markup.table','punctuation.separator.table'],s['punct']),
  T('Inserted',['markup.inserted'],s['string']),
  T('Deleted',['markup.deleted','invalid','invalid.illegal'],s['invalid']),
  T('Changed',['markup.changed'],s['keyword']),
  T('JSON keys',['support.type.property-name.json'],s['property']),
  T('CSS',['support.type.property-name.css','entity.other.attribute-name.class.css','entity.other.attribute-name.id.css'],s['attr']),
 ]
def semantic(s):
 return {'comment':s['comment'],'keyword':s['keyword'],'string':s['string'],'number':s['number'],'regexp':s['regexp'],'function':s['func'],'method':s['func'],'class':s['type'],'interface':s['type'],'type':s['type'],'typeParameter':s['type'],'enum':s['type'],'enumMember':s['constant'],'namespace':s['type'],'parameter':{'foreground':s['param'],'italic':True},'property':s['property'],'variable':s['variable'],'variable.readonly':s['constant'],'decorator':s['decorator'],'*.deprecated':{'strikethrough':True}}
KIND={'dark':('dark',True,False),'light':('light',False,False),'hcDark':('hcDark',True,True),'hcLight':('hcLight',False,True)}
for mode,p in P.items():
 ui,dark,hc=KIND[mode]
 d={'$schema':'vscode://schemas/color-theme','name':TOKENS['labels'][mode],'type':ui,'semanticHighlighting':True,'colors':colors(p,dark,hc),'tokenColors':tokens(p['syn'],dark),'semanticTokenColors':semantic(p['syn'])}
 out=pathlib.Path(TOKENS['install'][mode]) if INSTALL else OUT
 out.mkdir(parents=True,exist_ok=True)
 (out/TOKENS['themeFile'].format(mode=mode)).write_text(json.dumps(d,indent='\t')+'\n')
print('ok')
