// Mockup helper: ?theme=dark|light picks the token set from tokens.css.
document.documentElement.dataset.theme = new URLSearchParams(location.search).get('theme') ?? 'dark';
