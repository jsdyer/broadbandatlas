// Preserve links shared before this view had its own page.
function openSavedView() {
  if (location.hash === '#us-editions') location.replace('./us-editions/');
}
openSavedView();
window.addEventListener('hashchange', openSavedView);
