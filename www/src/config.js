/* Forge — where the sync account lives. The key below is a publishable key: it is meant to ship
   inside apps and grants nothing by itself. Each person's data is protected by sign-in and by
   database rules that let a signed-in person reach only their own row. */
(function (root) {
  'use strict';
  const Forge = (root.Forge = root.Forge || {});

  Forge.config = Object.freeze({
    supabase: Object.freeze({
      url: 'https://riaqefigualtlwhobciw.supabase.co',
      publishableKey: 'sb_publishable__aOF8U8641-dMNtRr-YDBw_x3qbaIJE',
      table: 'forge_states',
    }),
  });
})(window);
