// QR2 has its own settings and revision history.
(() => {
  const form = document.getElementById('qr2-form');
  const message = document.getElementById('qr2-status');
  const destination = document.getElementById('qr2-destination');
  const current = document.getElementById('qr2-current');
  const reload = document.getElementById('qr2-reload');
  const save = document.getElementById('qr2-save');
  let state = null;
  let generation = 0;
  function show(next) {
    state = next;
    destination.value = next.destination;
    current.textContent = 'Currently opens: ' + next.destination;
    form.hidden = false;
  }
  async function load() {
    const id = ++generation;
    state = null;
    form.hidden = true;
    save.disabled = reload.disabled = true;
    message.textContent = 'Loading QR2 settings.';
    try {
      const r = await api('qr2');
      if (generation !== id) return;
      show(r.state);
      message.textContent = '';
    } catch (e) {
      if (generation === id) message.textContent = e.message;
    } finally {
      if (generation === id) save.disabled = reload.disabled = false;
    }
  }
  window.loadQr2Settings = load;
  window.clearQr2Settings = () => {
    ++generation;
    state = null;
    form.reset(); form.hidden = true;
    current.textContent = message.textContent = '';
    save.disabled = reload.disabled = false;
  };
  reload.addEventListener('click', load);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!state || save.disabled) return;
    const id = generation;
    save.disabled = reload.disabled = true;
    message.textContent = 'Saving QR2 destination.';
    try {
      const r = await api('qr2', {method:'PATCH',body:{revision:state.revision,destination:destination.value.trim()}});
      if (generation !== id) return;
      show(r.state);
      message.textContent = 'Saved. Open the permanent QR2 link to check your change.';
    } catch (e) {
      if (generation === id) message.textContent = e.message;
    } finally {
      if (generation === id) save.disabled = reload.disabled = false;
    }
  });
})();
