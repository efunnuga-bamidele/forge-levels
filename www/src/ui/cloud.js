/* Forge — the sync account: signing in, and reading and writing this person's one saved row.
   Uses the Supabase client (vendor/supabase.js). Where that file or the settings are missing,
   isConfigured() is false and Forge simply stays on this device. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});

  const FIRST_VERSION = 1;
  const OFFLINE_MESSAGE = 'Could not reach the sync service. Check your connection and try again.';
  let client = null;

  function settings() {
    return (Forge.config && Forge.config.supabase) || null;
  }

  function isConfigured() {
    const config = settings();
    return Boolean(config && config.url && config.publishableKey && root.supabase && typeof root.supabase.createClient === 'function');
  }

  function getClient() {
    if (!client) {
      const config = settings();
      client = root.supabase.createClient(config.url, config.publishableKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      });
    }
    return client;
  }

  function table() {
    return getClient().from(settings().table);
  }

  /* The store that cloud-store.js works against. Every call throws when the service cannot be reached. */
  function createRemote(userId) {
    return {
      async fetch() {
        const { data, error } = await table().select('state, version').eq('user_id', userId).maybeSingle();
        if (error) throw error;
        return data;
      },
      async insert(state) {
        const { error } = await table().insert({ user_id: userId, state, version: FIRST_VERSION });
        if (error) throw error;
      },
      async update(state, expectedVersion) {
        const { data, error } = await table()
          .update({ state, version: expectedVersion + 1 })
          .eq('user_id', userId)
          .eq('version', expectedVersion)
          .select('version');
        if (error) throw error;
        return data.length === 1;
      },
    };
  }

  function toAccount(session) {
    return session && session.user ? { id: session.user.id, email: session.user.email || '' } : null;
  }

  /* Calls back with the signed-in account, or null, now and whenever it changes. */
  function onAccountChange(callback) {
    getClient().auth.onAuthStateChange((_event, session) => {
      /* The client forbids calling it again from inside this callback, so hand off first. */
      root.setTimeout(() => callback(toAccount(session)), 0);
    });
  }

  /* Runs a sign-in call and turns its outcome into { ok, ... } or { ok: false, error }. Never rejects. */
  async function attempt(call, describe) {
    try {
      const { data, error } = await call();
      if (error) return { ok: false, error: error.status ? error.message : OFFLINE_MESSAGE };
      return { ok: true, ...describe(data) };
    } catch (error) {
      return { ok: false, error: OFFLINE_MESSAGE };
    }
  }

  function signIn(email, password) {
    return attempt(() => getClient().auth.signInWithPassword({ email, password }), () => ({}));
  }

  /* A new account may need its email address confirmed before it can sign in. */
  function signUp(email, password) {
    return attempt(() => getClient().auth.signUp({ email, password }), (data) => ({ needsConfirmation: !data.session }));
  }

  /* Signs out on this device only; other devices stay signed in. */
  function signOut() {
    return attempt(() => getClient().auth.signOut({ scope: 'local' }), () => ({}));
  }

  Forge.cloud = Object.freeze({ isConfigured, createRemote, onAccountChange, signIn, signUp, signOut });
})(window);
