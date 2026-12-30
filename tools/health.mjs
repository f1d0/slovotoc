// Asks the database the same questions the game asks, and fails loudly if it
// does not answer.
//
//   node tools/health.mjs     (npm run health)
//
// Runs on a schedule from .github/workflows/health.yml, for two reasons.
// The game hides an outage by design — it falls back to local data — so in
// December 2026 the shared board was gone for two weeks before anybody said
// so. And Supabase pauses a free project after a week without enough
// requests, which a small family game can easily manage; a few honest checks
// a day are the kind of traffic that keeps it awake. Supabase says "usually
// enough", not "always", hence the failing exit code.
//
// The Actions log of a public repository is public: print counts, never names.

import { fetchTop, nameStatus, fetchReports } from '../web/js/leaderboard.js';

const CHECKS = [
  ['žebříček', async () => {
    const rows = await fetchTop();
    if (!rows.length) throw new Error('žebříček je prázdný');
    return `${rows.length} hráčů`;
  }],
  // Longer than any name the game accepts, so it can never be a real player.
  ['přihlášení PINem', async () => {
    const s = await nameStatus('kontrola-databaze-neni-hrac');
    if (!s) throw new Error('chybí funkce player_status');
    return 'odpovídá';
  }],
  ['hlášení slov', async () => `${(await fetchReports()).length} čeká`],
];

const TRIES = 3;
const WAIT_MS = Number(process.env.HEALTH_WAIT_MS ?? 20000);

let failed = 0;
for (const [label, run] of CHECKS) {
  let error;
  for (let i = 0; i < TRIES; i++) {
    if (i) await new Promise(r => setTimeout(r, WAIT_MS));
    try {
      console.log(`ok     ${label}: ${await run()}`);
      error = null;
      break;
    } catch (e) { error = e; }
  }
  if (error) {
    failed++;
    console.log(`CHYBA  ${label}: ${error.message}${error.cause?.code ? ` (${error.cause.code})` : ''}`);
  }
}

if (failed) {
  console.log('\nDatabáze neodpovídá správně. Nejčastěji ji Supabase uspal: otevřít');
  console.log('https://supabase.com/dashboard, projekt slovotoc, „Resume project“.');
  process.exit(1);
}
