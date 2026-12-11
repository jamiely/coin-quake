// Probe: how often QUAKE fever runs in a real run. Plays full runs on the real physics with the real Run, Economy and
// Pressure rules (the same routing as Game.tick), with a bot that taps every 0.3 s (a busy player), and reports the
// number of QUAKEs, the share of the run spent in fever, the calm gap before each QUAKE and where pressure came from.
// Run: npx vitest run -c probes/vitest.config.ts quake      (SEEDS=1,2,3 to narrow)
import { it } from 'vitest';
import { COIN_KINDS, FIGURINES, RUN, SIM } from '../src/config';
import { Rng } from '../src/rng';
import { dropperX, gateAt } from '../src/rules/dropper';
import { Economy, refillFor } from '../src/rules/economy';
import { PRESSURE, Pressure } from '../src/rules/pressure';
import { Run } from '../src/rules/run';
import { PhysicsWorld } from '../src/sim/physics';

const seeds = (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number);
// Try tunings without editing the source: PRESSURE='{"comboStepCap":6}'
Object.assign(PRESSURE, JSON.parse(process.env.PRESSURE ?? '{}'));

it('quake probe', async () => {
  const rows: string[] = [];
  for (const seed of seeds) {
    const world = await PhysicsWorld.create(new Rng(seed));
    const run = new Run();
    const economy = new Economy(new Rng(seed + 100));
    const pressure = new Pressure();
    const from: Record<string, number> = { landing: 0, payout: 0, machine: 0 };
    const gain = (source: string, fn: () => unknown) => {
      const before = pressure.value;
      fn();
      if (!pressure.inFever) from[source]! += Math.max(0, pressure.value - before);
    };
    run.start(0);
    let t = 0;
    let nextDrop = 0;
    let feverTime = 0;
    let calmSince = 0;
    const gaps: number[] = [];
    while (run.phase !== 'over' && t < 600) {
      t += 1 / SIM.hz;
      run.deadlines(t);
      economy.tick(t);
      for (const e of pressure.tick(t)) if (e.type === 'feverEnd') calmSince = t;
      if (pressure.inFever) feverTime += 1 / SIM.hz;
      if (t >= nextDrop) {
        nextDrop = t + 0.3;
        if (pressure.inFever || run.drop()) {
          const x = dropperX(t);
          if (!world.drop(x, economy.tag(gateAt(x))) && !pressure.inFever) run.refund();
        }
      }
      const quakesBefore = pressure.quakes;
      for (const e of world.step()) {
        if (e.type === 'frontExit' && e.figurine) {
          economy.prize(FIGURINES.points * pressure.multiplier);
          run.coinsOut(refillFor(e.kind, e.figurine));
          gain('machine', () => pressure.machine(20));
        } else if (e.type === 'frontExit') {
          const hot = Boolean(e.tag?.hot);
          economy.frontExit(e.tag, pressure.multiplier * COIN_KINDS[e.kind].value);
          run.coinsOut(refillFor(e.kind, undefined, hot));
          gain('payout', () => pressure.payout(hot));
        } else if (e.type === 'landed') {
          gain('landing', () => pressure.landing());
        } else if (e.type === 'collapse') {
          gain('machine', () => pressure.machine(8));
        } else if (e.type === 'bonus' || e.type === 'peg' || e.type === 'gear' || e.type === 'loopOut' || e.type === 'flipper' || e.type === 'zap') {
          if (e.type === 'bonus') run.bonus(RUN.bonusCoins);
          gain('machine', () => pressure.machine(e.type === 'bonus' ? 6 : e.type === 'peg' ? 0.02 : 0.15));
        }
      }
      if (pressure.quakes > quakesBefore) gaps.push(t - calmSince);
      run.tick(t, world.fallingCount, world.settled, economy.points);
      for (const ev of run.drainEvents()) {
        if (ev === 'sweep') world.pusherSpeed = RUN.sweepPusherSpeed;
        if (ev === 'over') pressure.frozen = true;
      }
    }
    const total = from.landing! + from.payout! + from.machine!;
    const pct = (n: number) => `${Math.round((100 * n) / total)}%`;
    rows.push(
      `seed ${seed}: ${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')} quakes ${pressure.quakes} ` +
        `fever ${Math.round((100 * feverTime) / t)}% calm gaps before QUAKE ${gaps.map((g) => g.toFixed(0)).join(',')}s ` +
        `score ${economy.points}  pressure from landing ${pct(from.landing!)} payout ${pct(from.payout!)} machine ${pct(from.machine!)}`,
    );
    world.dispose();
  }
  console.log(rows.join('\n'));
}, 10_800_000);
