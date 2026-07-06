/* boot.js — the pure boot sequence extracted from the web app's js/app.js init()
   (js/app.js:333-342 + init at 365-370), minus all DOM wiring.
   MUST run before first render, in this exact order:
     1. store.load()                     — hydrate (runs the one-time v2 migrate inside load)
     2. seeds.ensure()                   — canonical drill library, insert-if-missing
     3. autoCompleteEndedAssignments()   — sweep stale assignments
   Exposed on window.CT.boot. */
(function () {
  'use strict';

  const CT = window.CT;

  // Assignments never outlive their program block: anything past
  // startDate + weeks is auto-completed at boot, so migrated/old assignments
  // can't leave a permanent "due today" nag or a false adherence alert.
  // VERBATIM from js/app.js autoCompleteEndedAssignments().
  function autoCompleteEndedAssignments() {
    try {
      CT.store.all('programAssignments').forEach(function (a) {
        if (a.status === 'completed') return;
        const prog = CT.store.getById('programs', a.programId);
        if (prog && CT.programs.isEnded(prog, a)) {
          CT.store.update('programAssignments', a.id, { status: 'completed' });
        }
      });
    } catch (e) { console.warn('Assignment auto-complete sweep failed:', e); }
  }

  function boot() {
    CT.store.load();      // hydrate from storage (or boot empty); v2 migrate happens inside
    // Seed the canonical drill library (insert-if-missing; coach edits and
    // deletions are respected — see drills-seed.js).
    try { if (CT.seeds) CT.seeds.ensure(); } catch (e) { console.warn('Drill seeding failed:', e); }
    autoCompleteEndedAssignments();
  }

  window.CT.boot = {
    boot: boot,
    autoCompleteEndedAssignments: autoCompleteEndedAssignments
  };
})();
