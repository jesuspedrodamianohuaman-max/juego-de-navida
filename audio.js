(() => {
  'use strict';

  const files = {
    music: 'assets/audio/musica-fondo.mpeg',
    chest: 'assets/audio/effects/cofre.mp3',
    key: 'assets/audio/effects/llave.mp3',
    heart: 'assets/audio/effects/corazon.mp3',
    door: 'assets/audio/effects/puerta.mp3'
  };

  let enabled = true;
  let music = null;
  let musicStarted = false;
  let unlocked = false;

  const effects = {};

  // Comprobar que Howler esté disponible.
  if (!window.Howl) {
    console.warn('Howler no está disponible. No se pudo cargar el audio.');
    return;
  }

  // Crear música de fondo.
  music = new Howl({
    src: [files.music],
    loop: true,
    volume: 0.28,
    html5: true,
    preload: true,

    onload: () => {
      console.log('Música de fondo cargada correctamente.');
      startMusic();
    },

    onplay: () => {
      musicStarted = true;
      console.log('Música de fondo reproduciéndose.');
    },

    onloaderror: (id, error) => {
      console.error('Error cargando la música:', error);
    },

    onplayerror: (id, error) => {
      console.warn('El navegador bloqueó la reproducción automática:', error);

      music.once('unlock', () => {
        startMusic();
      });
    }
  });

  // Crear efectos de sonido.
  for (const name of ['chest', 'key', 'heart', 'door']) {
    effects[name] = new Howl({
      src: [files[name]],
      volume: 0.6,
      preload: true
    });
  }

  // Iniciar música si el navegador lo permite.
  function startMusic() {
    if (!enabled || !music) return;

    if (!music.playing()) {
      music.play();
    }
  }

  // Desbloquear audio después de la primera interacción.
  function unlockAudio() {
    if (unlocked) return;

    unlocked = true;

    if (window.Howler && window.Howler.ctx) {
      if (window.Howler.ctx.state === 'suspended') {
        window.Howler.ctx.resume().catch(error => {
          console.warn('No se pudo activar el audio:', error);
        });
      }
    }

    startMusic();

    // Eliminar los eventos después de desbloquear.
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  }

  // Intentar reproducir desde que se carga el archivo.
  startMusic();

  // Si el navegador bloquea el autoplay, esperar la primera interacción.
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio);

  // Control de audio disponible para el resto del juego.
  window.GameAudio = {
    playMusic() {
      startMusic();
    },

    play(name) {
      if (!enabled) return;

      if (effects[name]) {
        effects[name].play();
      }
    },

    toggle() {
      enabled = !enabled;

      if (music) {
        if (enabled) {
          startMusic();
        } else {
          music.pause();
        }
      }

      return enabled;
    },

    isEnabled() {
      return enabled;
    },

    isPlaying() {
      return music ? music.playing() : false;
    }
  };

})();