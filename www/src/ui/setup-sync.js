/* Forge — the Setup panel for syncing between devices: sign in, create an account, sign out. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});
  const { el } = Forge.dom;
  const { panel, field, button, confirmButton } = Forge.components;

  const MIN_PASSWORD_LENGTH = 8;
  const SIGNED_OUT_LEDE = 'Sign in on your laptop and your phone with the same account and both show the same levels. Your entries are stored online in a private row that only your account can read. Without an account, everything stays on this device.';
  const SIGNED_IN_LEDE = 'This device saves to your account after every change and checks for changes from your other devices when you open it. It keeps working with no connection and catches up later.';
  const FIRST_SIGN_IN_NOTE = 'If your account already holds data, it replaces what is on this device. A copy of this device\'s data is kept aside first, and you can download it under Your data.';

  function credentialsFrom(form) {
    return { email: form.elements.email.value.trim(), password: form.elements.password.value };
  }

  function validate({ email, password }) {
    if (!email.includes('@')) return 'Enter your email address.';
    if (password.length < MIN_PASSWORD_LENGTH) return `Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`;
    return null;
  }

  /* Runs one sign-in action with the form's buttons disabled, so it cannot be sent twice. */
  async function submit(ctx, form, action, describeSuccess) {
    const credentials = credentialsFrom(form);
    const problem = validate(credentials);
    if (problem) {
      ctx.notify(problem, 'error');
      return;
    }
    const buttons = Array.from(form.querySelectorAll('button'));
    buttons.forEach((node) => { node.disabled = true; });
    const result = await action(credentials.email, credentials.password);
    buttons.forEach((node) => { node.disabled = false; });
    if (!result.ok) {
      ctx.notify(result.error, 'error');
      return;
    }
    form.elements.password.value = '';
    ctx.notify(describeSuccess(result));
  }

  function signedOutPanel(ctx) {
    const form = el('form', {
      class: 'form',
      onSubmit: (event) => {
        event.preventDefault();
        submit(ctx, event.currentTarget, Forge.cloud.signIn, () => 'Signed in. Loading your data…');
      },
    }, [
      field('Email', el('input', { class: 'input', type: 'email', name: 'email', autocomplete: 'username', inputmode: 'email', required: true, dataset: { draft: 'email' } })),
      field('Password', el('input', { class: 'input', type: 'password', name: 'password', autocomplete: 'current-password', minlength: MIN_PASSWORD_LENGTH, required: true })),
      el('div', { class: 'actions' }, [
        el('button', { type: 'submit', class: 'btn btn--primary', text: 'Sign in', dataset: { focusId: 'sync-sign-in' } }),
        button('Create account', {
          dataset: { focusId: 'sync-sign-up' },
          onClick: (event) => submit(ctx, event.currentTarget.form, Forge.cloud.signUp, (result) => (result.needsConfirmation
            ? 'Account created. Open the confirmation email, tap the link, then sign in here.'
            : 'Account created and signed in.')),
        }),
      ]),
    ]);
    return panel('Sync between devices', [
      el('p', { class: 'panel__lede', text: SIGNED_OUT_LEDE }),
      form,
      el('p', { class: 'sync__note', text: FIRST_SIGN_IN_NOTE }),
    ], { aside: 'Not signed in' });
  }

  function signedInPanel(ctx) {
    return panel('Sync between devices', [
      el('p', { class: 'sync__account' }, ['Signed in as ', el('strong', { text: ctx.account.email || 'your account' })]),
      el('p', { class: 'panel__lede', text: SIGNED_IN_LEDE }),
      el('div', { class: 'actions' }, [
        button('Sync now', { dataset: { focusId: 'sync-now' }, onClick: () => ctx.syncNow() }),
        confirmButton('Sign out', 'Tap again to sign out', async () => {
          const result = await Forge.cloud.signOut();
          ctx.notify(result.ok ? 'Signed out. Your entries stay on this device.' : result.error, result.ok ? 'info' : 'error');
        }, { dataset: { focusId: 'sync-sign-out' } }),
      ]),
    ], { aside: 'Signed in' });
  }

  function syncPanel(ctx) {
    if (!Forge.cloud.isConfigured()) return null;
    return ctx.account ? signedInPanel(ctx) : signedOutPanel(ctx);
  }

  Forge.views = Forge.views || {};
  Forge.views.syncPanel = syncPanel;
})(window);
