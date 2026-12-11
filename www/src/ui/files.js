/* Forge — handing a file to the person. A published artifact cannot start downloads itself and
   must ask the host; a plain local page uses an ordinary download link. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});

  const URL_RELEASE_DELAY_MS = 1000;
  const PHONE_MESSAGE = 'Backup files are saved from the Windows app. Sign in to sync under Setup and your phone entries are kept safe in your account.';
  const UNAVAILABLE_MESSAGE = 'Files cannot be saved from this view. Open Forge in a browser on a computer to download it.';

  function saveWithLink(fileName, text) {
    const url = root.URL.createObjectURL(new root.Blob([text], { type: 'application/json' }));
    const link = root.document.createElement('a');
    link.href = url;
    link.download = fileName;
    root.document.body.append(link);
    link.click();
    link.remove();
    /* Some browsers start the download after this function returns, so the URL must outlive it. */
    root.setTimeout(() => root.URL.revokeObjectURL(url), URL_RELEASE_DELAY_MS);
  }

  function isAndroidApp() {
    const capacitor = root.Capacitor;
    return Boolean(capacitor && typeof capacitor.isNativePlatform === 'function' && capacitor.isNativePlatform());
  }

  /* Resolves { ok: true } or { ok: false, error } and never rejects. */
  async function saveText(fileName, text) {
    if (isAndroidApp()) return { ok: false, error: PHONE_MESSAGE };
    const claude = root.claude;
    if (!claude || typeof claude.use !== 'function') {
      saveWithLink(fileName, text);
      return { ok: true };
    }
    try {
      const downloads = await claude.use('downloads');
      if (!downloads) return { ok: false, error: UNAVAILABLE_MESSAGE };
      await downloads.save({ filename: fileName, data: text });
      return { ok: true };
    } catch (error) {
      const wasDeclined = Boolean(error && error.code === 'declined');
      return { ok: false, error: wasDeclined ? 'Download cancelled.' : UNAVAILABLE_MESSAGE };
    }
  }

  Forge.files = Object.freeze({ saveText });
})(window);
