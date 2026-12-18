function revealApplication() {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) {
    target.open = true;
  }
}
revealApplication();
window.addEventListener('hashchange', revealApplication);
