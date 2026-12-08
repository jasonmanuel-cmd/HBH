// Spanish Apollo has its own settings and revision history.
(() => {
  const form = document.getElementById('apollo-es-form');
  const message = document.getElementById('apollo-es-status');
  const destination = document.getElementById('apollo-es-destination');
  const current = document.getElementById('apollo-es-current');
  const reload = document.getElementById('apollo-es-reload');
  const save = document.getElementById('apollo-es-save');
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
    message.textContent = 'Loading Spanish QR settings.';
    try {
      const r = await api('apollo-es');
      if (generation !== id) return;
      show(r.state);
      message.textContent = '';
    } catch (e) {
      if (generation === id) message.textContent = e.message;
    } finally {
      if (generation === id) save.disabled = reload.disabled = false;
    }
  }
  window.loadSpanishApolloSettings = load;
  window.clearSpanishApolloSettings = () => {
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
    message.textContent = 'Saving Spanish destination.';
    try {
      const r = await api('apollo-es', {method:'PATCH',body:{revision:state.revision,destination:destination.value.trim()}});
      if (generation !== id) return;
      show(r.state);
      message.textContent = 'Saved. Open the permanent Spanish QR link to check your change.';
    } catch (e) {
      if (generation === id) message.textContent = e.message;
    } finally {
      if (generation === id) save.disabled = reload.disabled = false;
    }
  });
})();
