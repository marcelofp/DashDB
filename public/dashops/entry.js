// This GitHub Pages entry point always runs the static demonstration.
window.__DASHOPS_DEMO_ONLY__ = true;
document.documentElement.dataset.officeEnabled = '';
await import('./app.js?v=approval-demo-29');
