// Open the containing gallery when following a deep link or switching language.
function showSection() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target) return;
  let changed = false;
  for (let node = target; node; node = node.parentElement) {
    if (node instanceof HTMLDetailsElement && !node.open) {
      node.open = true;
      changed = true;
    }
  }
  if (changed) target.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange', showSection);
showSection();