// Both workbenches have one editor per page; the same controls edit either a player or a Mii.
export function mountAvatarWorkbench(root) {
  root.insertAdjacentHTML('beforeend', `
    <div class="avatar-layout">
      <div class="avatar-portrait" id="avatar-preview">
        <div class="avatar-stage">
          <canvas tabindex="0" role="img" aria-label="Anteprima 3D del personaggio" aria-describedby="avatar-turn-help">Anteprima 3D del personaggio.</canvas>
          <p class="avatar-no3d" data-avatar-error role="status" hidden>L’anteprima 3D richiede WebGL 2. Puoi comunque modificare e salvare il personaggio.</p>
        </div>
        <div class="avatar-turn" data-avatar-tools hidden>
          <div class="avatar-turn-buttons" role="group" aria-label="Ruota il personaggio">
            <button type="button" class="secondary avatar-arrow" data-avatar-left aria-label="Ruota a sinistra">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l-5 5 5 5M4 11h9a6 6 0 0 1 6 6v1"/></svg>
            </button>
            <button type="button" class="secondary" data-avatar-front>Frontale</button>
            <button type="button" class="secondary avatar-arrow" data-avatar-right aria-label="Ruota a destra">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l5 5-5 5M20 11h-9a6 6 0 0 0-6 6v1"/></svg>
            </button>
          </div>
          <p id="avatar-turn-help">Trascina o usa le frecce per ruotare.</p>
        </div>
      </div>
      <div>
        <form id="avatar-form" aria-describedby="avatar-help">
          <fieldset id="avatar-fields" disabled>
            <legend class="sr-only">Aspetto del personaggio</legend>
            <div class="avatar-menus">
              <details class="avatar-menu">
                <summary><span>Corpo</span><span class="avatar-choice" data-avatar-choice="body"></span></summary>
                <div class="avatar-menu-content"><div class="avatar-options" data-avatar-options="body"></div></div>
              </details>
              <details class="avatar-menu">
                <summary><span>Pelle</span><span class="avatar-choice" data-avatar-choice="skin"></span></summary>
                <div class="avatar-menu-content"><div class="avatar-options" data-avatar-options="skin"></div></div>
              </details>
              <details class="avatar-menu" open>
                <summary><span>Viso</span><span class="avatar-choice" data-avatar-choice="face"></span></summary>
                <div class="avatar-menu-content avatar-face-menus">
                  <div class="avatar-options" data-avatar-options="face"></div>
                  <details class="avatar-submenu">
                    <summary>Occhi</summary>
                    <div class="avatar-options" data-avatar-options="eyes"></div>
                  </details>
                  <details class="avatar-submenu">
                    <summary>Naso</summary>
                    <div class="avatar-options" data-avatar-options="nose"></div>
                  </details>
                  <details class="avatar-submenu">
                    <summary>Bocca</summary>
                    <div class="avatar-options" data-avatar-options="mouth"></div>
                  </details>
                  <details class="avatar-submenu">
                    <summary>Capelli</summary>
                    <div class="avatar-options" data-avatar-options="hair"></div>
                  </details>
                  <details class="avatar-submenu">
                    <summary>Accessori</summary>
                    <div class="avatar-options" data-avatar-options="accessories"></div>
                  </details>
                </div>
              </details>
            </div>
            <details class="avatar-menu avatar-adjustments">
              <summary><span>Posizione e dimensione</span></summary>
              <div class="avatar-menu-content avatar-adjust-controls">
                <label for="avatar-adjust-part">Parte da regolare</label>
                <select id="avatar-adjust-part"></select>
                <div class="avatar-ranges">
                  <label for="avatar-adjust-x">Orizzontale <output for="avatar-adjust-x" data-avatar-output="x">0</output></label>
                  <input id="avatar-adjust-x" data-avatar-adjust="x" type="range" step="1" value="0">
                  <label for="avatar-adjust-y">Verticale <output for="avatar-adjust-y" data-avatar-output="y">0</output></label>
                  <input id="avatar-adjust-y" data-avatar-adjust="y" type="range" step="1" value="0">
                  <label for="avatar-adjust-size">Dimensione <output for="avatar-adjust-size" data-avatar-output="size">100%</output></label>
                  <input id="avatar-adjust-size" data-avatar-adjust="size" type="range" step="1" value="100">
                </div>
                <button type="button" class="secondary" id="avatar-adjust-reset">Azzera questa parte</button>
              </div>
            </details>
            <div class="avatar-actions">
              <button id="avatar-save">Salva personaggio</button>
              <button id="avatar-shuffle" type="button" class="secondary">Casuale</button>
              <button id="avatar-reset" type="button" class="secondary">Ripristina</button>
            </div>
          </fieldset>
        </form>
        <p id="avatar-help" class="avatar-help"></p>
        <p id="avatar-status" role="status"></p>
        <button id="avatar-retry" type="button" class="secondary" hidden>Ricarica personaggio</button>
      </div>
    </div>`);
}
