import json,sys,pathlib
OUT=pathlib.Path(sys.argv[1])
# Palette: graphite neutrals (cool, hue ~220), one decision accent (assay gold),
# steel for information and focus, and three state hues.
P={
 'dark':dict(
  base='#15171B', recessed='#111316', raised='#1C1F24', overlay='#1F2228', hover='#22262D', active='#2A2F37',
  line='#262A31', lineStrong='#363B44', fgMuted='#8C939F', fgSecondary='#AEB4BE', fg='#DDE1E6', fgStrong='#F2F4F7',
  faint='#4A505B', ghost='#5C636E',
  gold='#E3A93B', goldHover='#EDB958', goldText='#E8B455', goldFg='#15171B', goldMark='#E3A93B',
  steel='#7AA7E0', steelText='#8DB4E6', steelDim='#4A73A8',
  ok='#5DC08E', warn='#EE8A4E', err='#EF6F78',
  sel='#7AA7E040', selInactive='#7AA7E021', selHi='#7AA7E026', find='#EE8A4E4D', findHi='#EE8A4E26',
  diffIns='#5DC08E1F', diffInsLine='#5DC08E12', diffDel='#EF6F781F', diffDelLine='#EF6F7812',
  shadow='#0000007A',
  syn=dict(comment='#808894', keyword='#9DB2DE', string='#9CC7A4', number='#D7A3C8', func='#86C3D4', type='#C4B2EA', variable='#DDE1E6', param='#C9CED6', punct='#A3AAB5', tag='#9DB2DE', attr='#86C3D4', escape='#D7A3C8', heading='#F2F4F7', link='#8DB4E6', constant='#D7A3C8', invalid='#EF6F78', property='#C9CED6', decorator='#A3AAB5', regexp='#D7A3C8'),
  ansi=dict(black='#1C1F24',red='#EF6F78',green='#5DC08E',yellow='#E3C26B',blue='#7AA7E0',magenta='#C4B2EA',cyan='#86C3D4',white='#C9CED6',bblack='#5C636E',bred='#F59AA0',bgreen='#8AD5AE',byellow='#EED596',bblue='#A3C3EC',bmagenta='#D9CCF2',bcyan='#ACD7E3',bwhite='#F2F4F7')),
 'light':dict(
  base='#FBFBFC', recessed='#F3F4F6', raised='#FFFFFF', overlay='#FFFFFF', hover='#E9EBEF', active='#DFE2E8',
  line='#DDE0E5', lineStrong='#C6CAD2', fgMuted='#5F6673', fgSecondary='#444A55', fg='#1D2026', fgStrong='#0F1114',
  faint='#B4B9C2', ghost='#8A909B',
  gold='#D9972A', goldHover='#C98A1F', goldText='#8A5A06', goldFg='#1D2026', goldMark='#A86F0C',
  steel='#2F64B0', steelText='#2A5BA3', steelDim='#7FA3D6',
  ok='#1E7F52', warn='#A84F15', err='#C22F3F',
  sel='#2F64B033', selInactive='#2F64B01A', selHi='#2F64B01F', find='#A84F1540', findHi='#A84F151F',
  diffIns='#1E7F521F', diffInsLine='#1E7F5212', diffDel='#C22F3F1F', diffDelLine='#C22F3F12',
  shadow='#1D202629',
  syn=dict(comment='#6B7280', keyword='#3B5BA0', string='#2F7A47', number='#9B3F86', func='#1F6E85', type='#6A4BB0', variable='#1D2026', param='#363C47', punct='#4B5260', tag='#3B5BA0', attr='#1F6E85', escape='#9B3F86', heading='#0F1114', link='#2A5BA3', constant='#9B3F86', invalid='#C22F3F', property='#363C47', decorator='#4B5260', regexp='#9B3F86'),
  ansi=dict(black='#1D2026',red='#C22F3F',green='#1E7F52',yellow='#8A6A00',blue='#2F64B0',magenta='#7A3FA0',cyan='#1F6E85',white='#5F6673',bblack='#5F6673',bred='#B02A3B',bgreen='#1A6E47',bblue='#2958A0',byellow='#7A5C00',bmagenta='#84449E',bcyan='#1B6578',bwhite='#4B5260')),
}
def colors(p,dark):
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
for mode,label,ui in [('dark','Touchstone Dark','dark'),('light','Touchstone Light','light')]:
 p=P[mode]; d={'$schema':'vscode://schemas/color-theme','name':label,'type':ui,'semanticHighlighting':True,'colors':colors(p,mode=='dark'),'tokenColors':tokens(p['syn'],mode=='dark'),'semanticTokenColors':semantic(p['syn'])}
 (OUT/f'touchstone-{mode}-color-theme.json').write_text(json.dumps(d,indent='\t')+'\n')
json.dump(P,open('palette.json','w'),indent=1)
print('ok')
