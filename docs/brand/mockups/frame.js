// Mockup helper: builds the static workbench frame around a page's slots.
// Not product code. Each page sets window.mock = { side, sideTitle, aux, editor, panel, status, active }.
(function () {
	const m = window.mock;
	const icons = ['files', 'search', 'source-control', 'diff', 'pulse', 'extensions'];
	const activity = icons.map(i => `<span class="codicon codicon-${i}${i === m.active ? ' on' : ''}"></span>`).join('');
	document.body.innerHTML = `
<div class="wb" style="--side:${m.sideWidth ?? 300}px;--aux:${m.aux ? (m.auxWidth ?? 380) : 0}px;--panel:${m.panel ? 180 : 0}px">
	<div class="title"><div class="lights"><i></i><i></i><i></i></div><div class="command"><span class="codicon codicon-search" style="font-size:14px"></span>billing-service</div><span style="width:68px"></span></div>
	<div class="main">
		<div class="activity">${activity}</div>
		<div class="side">${m.sideTitle ? `<div class="side-title">${m.sideTitle}</div>` : ''}${m.side ?? ''}</div>
		<div class="editor">${m.editor}${m.panel ? `<div class="panel">${m.panel}</div>` : ''}</div>
		<div class="aux">${m.aux ?? ''}</div>
	</div>
	<div class="status">${m.status ?? ''}</div>
</div>
<div class="mock-note">Static mockup, Touchstone ${document.documentElement.dataset.theme}</div>`;
})();
