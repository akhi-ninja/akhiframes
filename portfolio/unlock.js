const gate = document.querySelector('#gate');
const password = document.querySelector('#password');
const notice = document.querySelector('#notice');
const studies = document.querySelector('#studies');
const lock = document.querySelector('#lock');
const bytes = encoded => Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
let attempt = 0;

function resetPortfolio() {
  attempt++;
  studies.replaceChildren();
  password.removeAttribute('aria-invalid');
  password.value = '';
  notice.textContent = '';
  lock.hidden = true;
  gate.hidden = false;
}
lock.addEventListener('click', () => { resetPortfolio(); password.focus(); });
window.addEventListener('pagehide', resetPortfolio);
gate.addEventListener('submit', async event => {
  event.preventDefault();
  const current = ++attempt;
  const secret = password.value;
  password.removeAttribute('aria-invalid');
  password.value = '';
  notice.textContent = 'Opening portfolio…';
  try {
    const response = await fetch('/portfolio/studies.json');
    if (!response.ok) throw new Error('Unavailable');
    const envelope = await response.json();
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      {name:'PBKDF2', salt:bytes(envelope.salt), iterations:600000, hash:'SHA-256'},
      material, {name:'AES-GCM', length:256}, false, ['decrypt']
    );
    const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:bytes(envelope.iv)}, key, bytes(envelope.data));
    if (attempt !== current) return;
    studies.innerHTML = new TextDecoder().decode(plain);
    gate.hidden = true;
    lock.hidden = false;
    notice.textContent = '';
    studies.querySelector('h2').focus();
  } catch (error) {
    if (attempt !== current) return;
    notice.textContent = error.name === 'OperationError' ? 'Incorrect password. Try again.' : 'Could not open the portfolio. Reload and try again.';
    if (error.name === 'OperationError') password.setAttribute('aria-invalid', 'true');
    password.focus();
  }
});

// All scenario text and transition targets arrive inside the unlocked document.
studies.addEventListener('click', event => {
  const action = event.target.closest('button[data-next], button[data-reset]');
  if (!action) return;
  const walk = action.closest('.walk');
  if (!walk) return;
  const steps = [...walk.querySelectorAll('[data-step]')];
  const reset = action.hasAttribute('data-reset');
  const target = steps.find(step => step.dataset.step === (reset ? 'start' : action.dataset.next));
  if (!target) return;
  for (const step of steps) step.hidden = step !== target;
  const heading = target.querySelector('h3');
  const history = walk.querySelector('[data-history]');
  if (reset) history.replaceChildren();
  const entry = document.createElement('li');
  entry.textContent = reset ? heading.textContent : action.textContent + ' → ' + heading.textContent;
  history.append(entry);
  heading.focus();
});
