import { avatarWithDefaults, defaultAvatar, guestAvatarKey, randomAvatar } from './avatar-options.js';
import { setupAvatarPreview } from './avatar-preview.js';
import { setupAvatarControls } from './avatar-controls.js';
import { mountAvatarWorkbench } from './avatar-workbench.js';

export function setupAvatarEditor({ api, onExpired }) {
  const $ = id => document.getElementById(id);
  mountAvatarWorkbench($('avatar-workbench'));
  const form = $('avatar-form');
  const fields = $('avatar-fields');
  const save = $('avatar-save');
  const retry = $('avatar-retry');
  const help = $('avatar-help');
  const status = $('avatar-status');
  const preview = setupAvatarPreview($('avatar-preview'));
  const controls = setupAvatarControls(form, appearance => { preview.update(appearance); changed(); });
  let guest = null;
  let session = null;
  let startingDraft = null;
  let revision = 0;
  try {
    const stored = localStorage.getItem(guestAvatarKey);
    if (stored) guest = avatarWithDefaults(JSON.parse(stored));
  } catch { /* no guest draft */ }

  function show(appearance) {
    controls.set(appearance);
    preview.update(controls.get());
  }
  function tell(text = '', error = false) {
    status.textContent = text;
    status.classList.toggle('error', error);
  }
  function changed() {
    tell('Modifiche non salvate.');
  }

  async function setSession(next) {
    const request = ++revision;
    if (next !== session) startingDraft = next && !session && !fields.disabled ? controls.get() : guest;
    session = next;
    retry.hidden = true;
    save.textContent = session ? 'Salva personaggio' : 'Salva su questo browser';
    help.textContent = session
      ? 'Il personaggio salvato è disponibile sugli altri dispositivi. Chiunque può vedere il volto, ma non il corpo, accanto al nickname nella classifica pubblica.'
      : 'Puoi salvare il personaggio su questo browser senza account. In classifica compaiono solo i volti salvati nel profilo.';
    if (!session) {
      show(guest ?? defaultAvatar);
      fields.disabled = false;
      tell();
      return;
    }
    show(defaultAvatar);
    fields.disabled = true;
    tell('Caricamento del personaggio…');
    try {
      const { appearance } = await api('/me/avatar', { session: next });
      if (request !== revision) return;
      show(appearance ?? startingDraft ?? defaultAvatar);
      tell(appearance ? 'Personaggio caricato.' : 'Scegli i dettagli e salva il tuo primo personaggio.');
      fields.disabled = false;
    } catch (error) {
      if (request !== revision) return;
      tell(error.message, true);
      retry.hidden = false;
      if (error.status === 401) onExpired();
    }
  }

  retry.addEventListener('click', () => { void setSession(session); });
  $('avatar-reset').addEventListener('click', () => { show(defaultAvatar); changed(); });
  $('avatar-shuffle').addEventListener('click', () => {
    show(randomAvatar());
    changed();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (fields.disabled) return;
    const appearance = controls.get();
    if (!session) {
      guest = appearance;
      try {
        localStorage.setItem(guestAvatarKey, JSON.stringify(guest));
        tell('Personaggio salvato su questo browser.');
      } catch {
        tell('Il browser non consente il salvataggio: il personaggio rimane solo in questa pagina.', true);
      }
      return;
    }
    const request = revision;
    fields.disabled = true;
    tell('Salvataggio…');
    try {
      await api('/me/avatar', { method: 'PUT', body: { appearance }, session });
      if (request === revision) tell('Personaggio salvato nel tuo profilo.');
    } catch (error) {
      if (request !== revision) return;
      tell(error.message, true);
      if (error.status === 401) onExpired();
    } finally {
      if (request === revision) fields.disabled = false;
    }
  });

  return { setSession };
}
