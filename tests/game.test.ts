import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function loadCoreFromIndexHtml() {
  const levelsPath = path.resolve(process.cwd(), 'levels.js');
  const levelsCode = fs.readFileSync(levelsPath, 'utf8');
  const htmlPath = path.resolve(process.cwd(), 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  assert.ok(
    html.includes('<script src="levels.js"></script>'),
    'index.html must load levels.js via classic <script src="levels.js"></script>'
  );
  assert.ok(!html.includes('type="module"'), 'index.html must not use ES modules so file:// works');

  const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(matches.length >= 1, 'Expected inline <script> block in index.html');
  const scriptCode = matches[matches.length - 1][1];

  const sandbox: Record<string, any> = {
    console,
    setTimeout,
    clearTimeout,
    Promise,
    Math,
    JSON,
    Boolean,
    Number,
    String,
    Array,
    Object,
    Error,
    Set,
    Map,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(levelsCode, sandbox);
  assert.ok(Array.isArray(sandbox.window.LEVELS), 'levels.js must define window.LEVELS array');
  vm.runInNewContext(scriptCode, sandbox);
  assert.ok(sandbox.__KODEBOT_CORE__, 'Expected __KODEBOT_CORE__ to be exported');
  return sandbox.__KODEBOT_CORE__;
}

const core = loadCoreFromIndexHtml();

function makeFastRunner(onHighlight: (id: string | null) => void = () => {}) {
  return new core.AsyncRunner({
    getDelayMs: () => 0,
    onHighlight,
    onStateRender: () => {},
    onStepWait: () => {},
  });
}

test('all 15 levels have valid grids, open start tiles, and expected par/variants', () => {
  assert.equal(core.LEVELS.length, 15);
  assert.equal(core.LEVELS[0].par, 5);
  assert.equal(core.LEVELS[2].variants.length, 2);
  assert.equal(core.LEVELS[3].variants.length, 2);
  assert.equal(core.LEVELS[4].variants[0].grid.length, 10);
  assert.equal(core.LEVELS[4].variants[0].grid[0].length, 10);
  assert.equal(core.LEVELS[5].variants.length, 2);
  assert.equal(core.LEVELS[6].variants.length, 1);
  assert.equal(core.LEVELS[7].variants.length, 2);
  assert.equal(core.LEVELS[8].variants.length, 2);
  assert.equal(core.LEVELS[9].variants.length, 2);
  assert.equal(core.LEVELS[10].variants.length, 1);
  assert.equal(core.LEVELS[10].variants[0].grid.length, 10);
  assert.equal(core.LEVELS[10].variants[0].grid[0].length, 10);
  assert.equal(core.LEVELS[11].variants.length, 1);
  assert.equal(core.LEVELS[12].variants.length, 2);
  assert.equal(core.LEVELS[13].variants.length, 3);
  assert.equal(core.LEVELS[14].variants.length, 3);

  for (const level of core.LEVELS) {
    for (const variant of level.variants) {
      const width = variant.grid[0].length;
      for (const row of variant.grid) {
        assert.equal(row.length, width, `Uneven grid row in ${level.title}`);
      }
      assert.ok(variant.start.x >= 0 && variant.start.x < width, `Start x out of bounds in ${level.title}`);
      assert.ok(variant.start.y >= 0 && variant.start.y < variant.grid.length, `Start y out of bounds in ${level.title}`);
      const startTile = variant.grid[variant.start.y][variant.start.x];
      assert.notEqual(startTile, '#', `Start tile must not be a wall in ${level.title}`);
      assert.notEqual(startTile, 'M', `Start tile must not be movable obstacle in ${level.title}`);
      assert.notEqual(startTile, 'X', `Start tile must not be abyss in ${level.title}`);
    }
  }
});

test('GameEngine sensors, turning, and wall collisions work accurately (v1)', () => {
  const eng = new core.GameEngine(core.LEVELS[0], 0);
  assert.equal(eng.sense('wall_ahead'), false);
  assert.equal(eng.sense('wall_left'), true);
  assert.equal(eng.sense('wall_right'), true);
  assert.equal(eng.sense('at_goal'), false);

  eng.turnLeft();
  assert.equal(eng.sense('wall_ahead'), true);
  const crash = eng.moveForward();
  assert.equal(crash.ok, false);
  assert.equal(crash.reason, 'wall_collision');
  assert.equal(crash.x, 1);
  assert.equal(crash.y, 5);
});

test('Bane 1 is solved by 5-block loop algorithm', async () => {
  const eng = new core.GameEngine(core.LEVELS[0], 0);
  const highlighted: Array<string | null> = [];
  const runner = makeFastRunner((id) => highlighted.push(id));

  const code = `
    for (let i = 0; i < 2; i++) {
      await __api.tickLoop("rep2");
      while (!(await __api.checkCondition("until_wall", async () => (await __api.sense("wall_ahead", "s_wall"))))) {
        await __api.tickLoop("until_wall");
        await __api.moveForward("mv");
      }
      await __api.turnLeft("tl");
    }
  `;

  const result = await runner.executeCodeOnEngine(code, eng, { stepMode: false, token: runner.runToken });
  assert.equal(result.won, true);
  assert.equal(eng.isAtGoal(), true);
  assert.equal(eng.steps, 13);
  assert.ok(highlighted.includes('mv'));
});

test('Bane 2 is solved by color-sensor algorithm', async () => {
  const eng = new core.GameEngine(core.LEVELS[1], 0);
  const runner = makeFastRunner();

  const code = `
    while (!(await __api.checkCondition("u", async () => (await __api.sense("at_goal", "g"))))) {
      await __api.tickLoop("u");
      await __api.moveForward("m");
      if (await __api.checkCondition("ib", async () => (await __api.sense("on_blue", "sb")))) {
        await __api.turnLeft("tl");
      }
      if (await __api.checkCondition("iy", async () => (await __api.sense("on_yellow", "sy")))) {
        await __api.turnRight("tr");
      }
    }
  `;

  const result = await runner.executeCodeOnEngine(code, eng, { stepMode: false, token: runner.runToken });
  assert.equal(result.won, true);
  assert.equal(eng.isAtGoal(), true);
});

test('Bane 3 defeats hardcoded routes and passes both variants with wall-sensor algorithm', async () => {
  const hardcodedV1 = `
    await __api.moveForward("1"); await __api.moveForward("2");
    await __api.turnLeft("3");
    await __api.moveForward("4"); await __api.moveForward("5"); await __api.moveForward("6");
    await __api.turnRight("7");
    await __api.moveForward("8"); await __api.moveForward("9"); await __api.moveForward("10"); await __api.moveForward("11");
    await __api.turnRight("12");
    await __api.moveForward("13"); await __api.moveForward("14"); await __api.moveForward("15");
  `;

  const engV2Hard = new core.GameEngine(core.LEVELS[2], 1);
  const rV2Hard = makeFastRunner();
  const resV2Hard = await rV2Hard.executeCodeOnEngine(hardcodedV1, engV2Hard, { stepMode: false, token: rV2Hard.runToken });
  assert.equal(resV2Hard.won, false);
  assert.equal(resV2Hard.code, 'wall_collision');

  const sensorAlgo = `
    while (!(await __api.checkCondition("u", async () => (await __api.sense("at_goal", "g"))))) {
      await __api.tickLoop("u");
      if (await __api.checkCondition("i1", async () => (await __api.sense("wall_ahead", "wa")))) {
        if (await __api.checkCondition("i2", async () => (await __api.sense("wall_right", "wr")))) {
          await __api.turnLeft("tl");
        } else {
          await __api.turnRight("tr");
        }
      } else {
        await __api.moveForward("mf");
      }
    }
  `;

  for (let variantIdx = 0; variantIdx < 2; variantIdx++) {
    const eng = new core.GameEngine(core.LEVELS[2], variantIdx);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(sensorAlgo, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true);
  }
});

test('Bane 4 key, locked door sensors, multi-variant solution, and clean reset()', async () => {
  const engLocked = new core.GameEngine(core.LEVELS[3], 0);
  for (let i = 0; i < 4; i++) assert.equal(engLocked.moveForward().ok, true);
  assert.equal(engLocked.sense('door_ahead'), true);
  assert.equal(engLocked.sense('wall_ahead'), true);
  assert.equal(engLocked.sense('has_key'), false);
  const doorHit = engLocked.moveForward();
  assert.equal(doorHit.ok, false);
  assert.equal(doorHit.reason, 'locked_door');

  const hardcodedSidegang = `
    await __api.moveForward("1"); await __api.moveForward("2");
    await __api.turnLeft("3");
    await __api.moveForward("4"); await __api.moveForward("5");
    await __api.pickup("6");
    await __api.turnLeft("7"); await __api.turnLeft("8");
    await __api.moveForward("9"); await __api.moveForward("10");
    await __api.turnLeft("11");
    while (!(await __api.checkCondition("u", async () => (await __api.sense("at_goal", "g"))))) {
      await __api.tickLoop("u");
      await __api.moveForward("mf");
    }
  `;
  const eng4v1Hard = new core.GameEngine(core.LEVELS[3], 0);
  const r4v1Hard = makeFastRunner();
  assert.equal((await r4v1Hard.executeCodeOnEngine(hardcodedSidegang, eng4v1Hard, { stepMode: false, token: r4v1Hard.runToken })).won, true);

  const eng4v2Hard = new core.GameEngine(core.LEVELS[3], 1);
  const r4v2Hard = makeFastRunner();
  const res4v2Hard = await r4v2Hard.executeCodeOnEngine(hardcodedSidegang, eng4v2Hard, { stepMode: false, token: r4v2Hard.runToken });
  assert.equal(res4v2Hard.won, false);
  assert.equal(res4v2Hard.code, 'locked_door');

  const algoKeyDoor = `
    while (!(await __api.checkCondition("c1", async () => (!(await __api.sense("wall_left", "wl")))))) {
      await __api.tickLoop("c1");
      await __api.moveForward("m1");
    }
    await __api.turnLeft("t1");
    while (!(await __api.checkCondition("c2", async () => (await __api.sense("on_key", "ok"))))) {
      await __api.tickLoop("c2");
      await __api.moveForward("m2");
    }
    await __api.pickup("p1");
    await __api.turnLeft("t2");
    await __api.turnLeft("t3");
    while (!(await __api.checkCondition("c3", async () => (await __api.sense("wall_ahead", "wa"))))) {
      await __api.tickLoop("c3");
      await __api.moveForward("m3");
    }
    await __api.turnLeft("t4");
    while (!(await __api.checkCondition("c4", async () => (await __api.sense("at_goal", "ag"))))) {
      await __api.tickLoop("c4");
      await __api.moveForward("m4");
    }
  `;

  for (let v = 0; v < 2; v++) {
    const eng = new core.GameEngine(core.LEVELS[3], v);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(algoKeyDoor, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true, `Bane 4 Variant ${v + 1} should pass`);
    assert.equal(eng.hasKey, true);
    assert.equal(eng.trainCargo, 'coal');
    assert.equal(eng.collectedKeys.size, 1);

    eng.reset(v);
    assert.equal(eng.hasKey, false);
    assert.equal(eng.trainCargo, 'none');
    assert.equal(eng.collectedKeys.size, 0);
    assert.equal(eng.isWallTile('D'), true);
    const keyY = v === 0 ? 3 : 1;
    assert.equal(eng.hasUncollectedKeyAt(3, keyY), true);
  }
});

test('Bane 5 abyss behavior (NOT a wall), energy cells, async function pattern, and clean reset()', async () => {
  const eng = new core.GameEngine(core.LEVELS[4], 0);
  assert.equal(eng.totalCells, 4);
  assert.equal(eng.sense('wall_left'), false);
  assert.equal(eng.sense('wall_right'), false);
  assert.equal(eng.sense('wall_ahead'), false);

  eng.turnLeft();
  const fallRes = eng.moveForward();
  assert.equal(fallRes.ok, false);
  assert.equal(fallRes.reason, 'abyss_fall');

  eng.reset(0);
  assert.equal(eng.abyssFall, null);
  assert.equal(eng.collectedCells.size, 0);

  const asyncProcCode = `
    async function trappetrin() {
      await __api.tickLoop("def_step");
      await __api.moveForward("m1");
      await __api.moveForward("m2");
      await __api.turnRight("tr");
      await __api.moveForward("m3");
      await __api.turnLeft("tl");
    }
    for (let i = 0; i < 4; i++) {
      await __api.tickLoop("rep4");
      await __api.highlightCall("call_step");
      await trappetrin();
    }
  `;

  const runner = makeFastRunner();
  const winRes = await runner.executeCodeOnEngine(asyncProcCode, eng, { stepMode: false, token: runner.runToken });
  assert.equal(winRes.won, true);
  assert.equal(eng.collectedCells.size, 4);
  assert.equal(eng.isObjectiveComplete(), true);

  eng.reset(0);
  assert.equal(eng.collectedCells.size, 0);
  assert.equal(eng.hasUncollectedCellAt(2, 2), true);
  assert.equal(eng.hasUncollectedCellAt(8, 5), true);
});

test('Cargo capacity (max 1), wrong_terminal error, and order reset work accurately', async () => {
  const customLevel = {
    id: 98,
    chapter: 'Test',
    title: 'Cargo Test',
    par: 5,
    orders: { coal: 1, container: 1 },
    variants: [
      {
        start: { x: 1, y: 1, dir: 1 },
        grid: [
          '#######',
          '#ctCT.#',
          '#######',
        ],
      },
    ],
  };

  const eng = new core.GameEngine(customLevel, 0);
  assert.equal(eng.trainCargo, 'none');
  assert.equal(eng.sense('cargo_none'), true);
  assert.equal(eng.sense('at_coal_depot'), true);
  assert.equal(eng.sense('on_key'), true);

  // Pick up coal
  const p1 = eng.pickup();
  assert.equal(p1.ok, true);
  assert.equal(p1.pickedCargo, 'coal');
  assert.equal(eng.trainCargo, 'coal');
  assert.equal(eng.sense('cargo_coal'), true);
  assert.equal(eng.sense('cargo_none'), false);

  // Move to Container-depot while already carrying coal -> cannot carry two cargos!
  eng.moveForward();
  assert.equal(eng.sense('at_container_depot'), true);
  const p2 = eng.pickup();
  assert.equal(p2.ok, true);
  assert.equal(p2.pickedCargo, null);
  assert.equal(p2.alreadyLoaded, true);
  assert.equal(eng.trainCargo, 'coal');

  // Move past Coal-terminal to Container-terminal and try to unload coal -> wrong_terminal!
  eng.moveForward(); // at C
  eng.moveForward(); // at T
  assert.equal(eng.sense('at_container_terminal'), true);
  const badUnload = eng.unload();
  assert.equal(badUnload.ok, false);
  assert.equal(badUnload.reason, 'wrong_terminal');

  // Test AsyncRunner surfaces wrong_terminal error cleanly
  eng.reset(0);
  assert.equal(eng.trainCargo, 'none');
  assert.equal(eng.delivered.coal, 0);
  const runner = makeFastRunner();
  const wrongRes = await runner.executeCodeOnEngine(
    `
      await __api.pickup("p");
      await __api.moveForward("m1");
      await __api.moveForward("m2");
      await __api.moveForward("m3");
      await __api.unload("u");
    `,
    eng,
    { stepMode: false, token: runner.runToken }
  );
  assert.equal(wrongRes.won, false);
  assert.equal(wrongRes.code, 'wrong_terminal');
  assert.ok(wrongRes.message.includes('Forkert terminal'));
});

test('Bane 6 (Sorteringsbanegården) defeats hardcoded branch and passes both variants with cargo_coal sensor', async () => {
  // Hardcoded north (always Kul-terminal): passes Variant 1 (Kul) but fails Variant 2 (Container) with wrong_terminal
  const hardcodedNorth = `
    while (!(await __api.checkCondition("c1", async () => (await __api.sense("on_key", "ok"))))) {
      await __api.tickLoop("c1");
      await __api.moveForward("m1");
    }
    await __api.pickup("p");
    while (!(await __api.checkCondition("c2", async () => (await __api.sense("wall_ahead", "wa"))))) {
      await __api.tickLoop("c2");
      await __api.moveForward("m2");
    }
    await __api.turnLeft("tl");
    while (!(await __api.checkCondition("c3", async () => (await __api.sense("wall_ahead", "wa2"))))) {
      await __api.tickLoop("c3");
      await __api.moveForward("m3");
    }
    await __api.unload("u");
  `;

  const eng6v1Hard = new core.GameEngine(core.LEVELS[5], 0);
  const r6v1Hard = makeFastRunner();
  assert.equal((await r6v1Hard.executeCodeOnEngine(hardcodedNorth, eng6v1Hard, { stepMode: false, token: r6v1Hard.runToken })).won, true);

  const eng6v2Hard = new core.GameEngine(core.LEVELS[5], 1);
  const r6v2Hard = makeFastRunner();
  const res6v2Hard = await r6v2Hard.executeCodeOnEngine(hardcodedNorth, eng6v2Hard, { stepMode: false, token: r6v2Hard.runToken });
  assert.equal(res6v2Hard.won, false);
  assert.equal(res6v2Hard.code, 'wrong_terminal');

  // Algorithmic sorting using cargo_coal passes BOTH variants
  const sortingAlgo = `
    while (!(await __api.checkCondition("c1", async () => (await __api.sense("on_key", "ok"))))) {
      await __api.tickLoop("c1");
      await __api.moveForward("m1");
    }
    await __api.pickup("p");
    while (!(await __api.checkCondition("c2", async () => (await __api.sense("wall_ahead", "wa"))))) {
      await __api.tickLoop("c2");
      await __api.moveForward("m2");
    }
    if (await __api.checkCondition("isCoal", async () => (await __api.sense("cargo_coal", "sc")))) {
      await __api.turnLeft("tl");
    } else {
      await __api.turnRight("tr");
    }
    while (!(await __api.checkCondition("c3", async () => (await __api.sense("wall_ahead", "wa2"))))) {
      await __api.tickLoop("c3");
      await __api.moveForward("m3");
    }
    await __api.unload("u");
  `;

  for (let v = 0; v < 2; v++) {
    const eng = new core.GameEngine(core.LEVELS[5], v);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(sortingAlgo, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true, `Bane 6 Variant ${v + 1} should pass`);
    assert.equal(eng.trainCargo, 'none');
    assert.equal(eng.areAllOrdersComplete(), true);
  }
});

test('Bane 7 (Ringbanen) requires >1 lap and solves coal+container orders with all_orders_done and OG/ELLER', async () => {
  const eng = new core.GameEngine(core.LEVELS[6], 0);
  assert.equal(eng.orderTargets.coal, 1);
  assert.equal(eng.orderTargets.container, 1);
  assert.equal(eng.sense('all_orders_done'), false);

  const ringAlgo = `
    while (!(await __api.checkCondition("loop", async () => (await __api.sense("all_orders_done", "done"))))) {
      await __api.tickLoop("loop");
      if (await __api.checkCondition("turnCheck", async () => (await __api.sense("wall_ahead", "wa")))) {
        await __api.turnRight("tr");
      }
      await __api.moveForward("mf");
      if (await __api.checkCondition("loadCheck", async () => ((await __api.sense("cargo_none", "cn")) && (await __api.sense("on_key", "ok"))))) {
        await __api.pickup("p");
      }
      if (await __api.checkCondition("unloadCheck", async () => (
        ((await __api.sense("cargo_coal", "cc")) && (await __api.sense("at_coal_terminal", "act"))) ||
        ((await __api.sense("cargo_container", "ct")) && (await __api.sense("at_container_terminal", "att")))
      ))) {
        await __api.unload("u");
      }
    }
  `;

  const runner = makeFastRunner();
  const res = await runner.executeCodeOnEngine(ringAlgo, eng, { stepMode: false, token: runner.runToken });
  assert.equal(res.won, true);
  assert.equal(eng.delivered.coal, 1);
  assert.equal(eng.delivered.container, 1);
  assert.equal(eng.trainCargo, 'none');
  assert.equal(eng.sense('all_orders_done'), true);
  // Loop perimeter is 20 tiles; solving requires >1 full lap!
  assert.ok(eng.steps > 20, `Expected >20 steps (>1 lap) on Bane 7, got ${eng.steps}`);
  assert.ok(eng.steps < core.MAX_STEPS);

  // Verify clean reset clears delivered orders
  eng.reset(0);
  assert.equal(eng.delivered.coal, 0);
  assert.equal(eng.delivered.container, 0);
  assert.equal(eng.sense('all_orders_done'), false);
});

test('Bane 8 (Logistikmesteren) combines async function, cargo sorting, and sporarbejde bypass across both variants', async () => {
  const masterAlgo = `
    async function haandter_sektion() {
      await __api.tickLoop("fn_s");
      await __api.moveForward("f1");
      await __api.turnLeft("l1");
      await __api.moveForward("f2");
      await __api.moveForward("f3");
      await __api.pickup("p1");
      await __api.turnLeft("l2");
      await __api.turnLeft("l3");
      await __api.moveForward("f4");
      await __api.moveForward("f5");
      await __api.turnLeft("l4");
      await __api.moveForward("f6");
      await __api.moveForward("f7");
      if (await __api.checkCondition("isCoal", async () => (await __api.sense("cargo_coal", "sc")))) {
        await __api.turnLeft("l5");
        await __api.moveForward("f8");
        await __api.moveForward("f9");
        await __api.unload("u1");
        await __api.turnLeft("l6");
        await __api.turnLeft("l7");
        await __api.moveForward("f10");
        await __api.moveForward("f11");
        await __api.turnLeft("l8");
      } else {
        await __api.turnRight("r1");
        await __api.moveForward("f12");
        await __api.moveForward("f13");
        await __api.unload("u2");
        await __api.turnLeft("l9");
        await __api.turnLeft("l10");
        await __api.moveForward("f14");
        await __api.moveForward("f15");
        await __api.turnRight("r2");
      }
    }

    await __api.highlightCall("call1");
    await haandter_sektion();

    while (!(await __api.checkCondition("toBypass", async () => (await __api.sense("wall_ahead", "wab"))))) {
      await __api.tickLoop("toBypass");
      await __api.moveForward("fb0");
    }
    if (await __api.checkCondition("checkNorth", async () => (await __api.sense("wall_left", "wlb")))) {
      await __api.turnRight("rb1");
      await __api.moveForward("fb1");
      await __api.turnLeft("lb1");
      await __api.moveForward("fb2");
      await __api.moveForward("fb3");
      await __api.turnLeft("lb2");
      await __api.moveForward("fb4");
      await __api.turnRight("rb2");
    } else {
      await __api.turnLeft("lb3");
      await __api.moveForward("fb5");
      await __api.turnRight("rb3");
      await __api.moveForward("fb6");
      await __api.moveForward("fb7");
      await __api.turnRight("rb4");
      await __api.moveForward("fb8");
      await __api.turnLeft("lb4");
    }
    await __api.moveForward("fb9");

    await __api.highlightCall("call2");
    await haandter_sektion();
  `;

  for (let v = 0; v < 2; v++) {
    const eng = new core.GameEngine(core.LEVELS[7], v);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(masterAlgo, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true, `Bane 8 Variant ${v + 1} should pass, got: ${res.message || res.code}`);
    assert.equal(eng.delivered.coal, 1);
    assert.equal(eng.delivered.container, 1);
    assert.equal(eng.trainCargo, 'none');
    assert.ok(eng.steps < core.MAX_STEPS);
  }

  // Hardcoded south-only bypass fails Variant 2 with wall_collision
  const hardcodedSouthBypass = masterAlgo.replace(
    'await __api.sense("wall_left", "wlb")',
    'true'
  );
  const eng8v2Fail = new core.GameEngine(core.LEVELS[7], 1);
  const r8v2Fail = makeFastRunner();
  const failRes = await r8v2Fail.executeCodeOnEngine(hardcodedSouthBypass, eng8v2Fail, { stepMode: false, token: r8v2Fail.runToken });
  assert.equal(failRes.won, false);
  assert.equal(failRes.code, 'wall_collision');
});

test('Reaching goal without collecting all energy cells fails with missing_cells', async () => {
  const customLevel = {
    id: 99,
    title: 'Test',
    legend: { abyss: false },
    variants: [
      {
        start: { x: 1, y: 1, dir: 1 },
        grid: [
          '#####',
          '#..G#',
          '#.E.#',
          '#####',
        ],
      },
    ],
  };
  const eng = new core.GameEngine(customLevel, 0);
  const runner = makeFastRunner();
  const res = await runner.executeCodeOnEngine(
    'await __api.moveForward("1"); await __api.moveForward("2");',
    eng,
    { stepMode: false, token: runner.runToken }
  );
  assert.equal(res.won, false);
  assert.equal(res.code, 'missing_cells');
});

test('AsyncRunner stops infinite loops and infinite async recursion cleanly at MAX_STEPS (150)', async () => {
  const eng1 = new core.GameEngine(core.LEVELS[0], 0);
  const r1 = makeFastRunner();
  const spinCode = `
    while (!(await __api.checkCondition("u", async () => (await __api.sense("at_goal", "g"))))) {
      await __api.tickLoop("u");
      await __api.turnLeft("tl");
    }
  `;
  const res1 = await r1.executeCodeOnEngine(spinCode, eng1, { stepMode: false, token: r1.runToken });
  assert.equal(res1.won, false);
  assert.equal(res1.code, 'step_limit');
  assert.equal(eng1.steps, core.MAX_STEPS);

  const eng2 = new core.GameEngine(core.LEVELS[0], 0);
  const r2 = makeFastRunner();
  const recCode = `
    async function loopFn() {
      await __api.tickLoop("fn");
      await loopFn();
    }
    await loopFn();
  `;
  const res2 = await r2.executeCodeOnEngine(recCode, eng2, { stepMode: false, token: r2.runToken });
  assert.equal(res2.won, false);
  assert.equal(res2.code, 'step_limit');
});

test('Railway error messages and sound cues fire cleanly', async () => {
  const cues: string[] = [];
  const makeTrackedRunner = () =>
    new core.AsyncRunner({
      getDelayMs: () => 0,
      onHighlight: () => {},
      onStateRender: () => {},
      onStepWait: () => {},
      onSound: (c: string) => cues.push(c),
    });

  const eng5 = new core.GameEngine(core.LEVELS[4], 0);
  const r5 = makeTrackedRunner();
  const derail = await r5.executeCodeOnEngine(
    'await __api.turnLeft("t"); await __api.moveForward("m");',
    eng5,
    { stepMode: false, token: r5.runToken }
  );
  assert.equal(derail.won, false);
  assert.equal(derail.code, 'abyss_fall');
  assert.ok(derail.message.includes('Toget afsporede'));
  assert.ok(cues.includes('step'));
  assert.ok(cues.includes('error'));

  const eng4 = new core.GameEngine(core.LEVELS[3], 0);
  const r4 = makeTrackedRunner();
  const bom = await r4.executeCodeOnEngine(
    'for(let i=0;i<5;i++){ await __api.moveForward("m"); }',
    eng4,
    { stepMode: false, token: r4.runToken }
  );
  assert.equal(bom.won, false);
  assert.equal(bom.code, 'locked_door');
  assert.ok(bom.message.includes('Bommen er nede'));
});

test('levels.js metadata, chapter grouping (3 chapters / 15 levels), auto-derived legends, toolbox filtering, and 20-level scaling', () => {
  for (const lvl of core.LEVELS) {
    assert.equal(typeof lvl.id, 'number');
    assert.equal(typeof lvl.chapter, 'string');
    assert.ok(lvl.chapter.length > 0);
    assert.equal(typeof lvl.title, 'string');
    assert.equal(typeof lvl.description, 'string');
    assert.equal(typeof lvl.par, 'number');
    assert.ok(Array.isArray(lvl.allowedCategories) && lvl.allowedCategories.length > 0);
    assert.ok(
      (Array.isArray(lvl.orders) && lvl.orders.length > 0) ||
        core.isCargoOrderObject(lvl.orders),
      `Level ${lvl.id} must have orders array or cargo order object`
    );
    assert.ok(Array.isArray(lvl.variants) && lvl.variants.length > 0);
  }

  // Verify chapter grouping of all 15 levels (5 + 5 + 5 across 3 chapters)
  const groups = core.groupLevelsByChapter(core.LEVELS);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].name, 'Kapitel 1: Grundkursus');
  assert.equal(groups[0].items.length, 5);
  assert.equal(groups[1].name, 'Kapitel 2: Logistik & Sortering');
  assert.equal(groups[1].items.length, 5);
  assert.equal(groups[2].name, 'Kapitel 3: Effektivitet & Mønstre');
  assert.equal(groups[2].items.length, 5);

  // Verify scaling to 20 levels across 4 chapters
  const twentyLevels = Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    chapter: `Kapitel ${Math.floor(i / 5) + 1}`,
    title: `Bane ${i + 1}`,
    par: 6,
    variants: [{ start: { x: 1, y: 1, dir: 1 }, grid: ['####', '#.G#', '####'] }],
  }));
  const twentyGroups = core.groupLevelsByChapter(twentyLevels);
  assert.equal(twentyGroups.length, 4);
  for (const g of twentyGroups) {
    assert.equal(g.items.length, 5);
  }

  // Verify auto-derived legends including new coal/container depot & terminal flags
  const lg1 = core.deriveLegendForLevel(core.LEVELS[0]);
  assert.equal(lg1.hasGoal, true);
  assert.equal(lg1.colors, false);
  assert.equal(lg1.coalDepot, false);

  const lg2 = core.deriveLegendForLevel(core.LEVELS[1]);
  assert.equal(lg2.colors, true);

  const lg3 = core.deriveLegendForLevel(core.LEVELS[2]);
  assert.equal(lg3.movable, true);

  const lg4 = core.deriveLegendForLevel(core.LEVELS[3]);
  assert.equal(lg4.keyDoor, true);

  const lg5 = core.deriveLegendForLevel(core.LEVELS[4]);
  assert.equal(lg5.cells, true);
  assert.equal(lg5.abyss, true);

  const lg6 = core.deriveLegendForLevel(core.LEVELS[5]);
  assert.equal(lg6.hasGoal, false);
  assert.equal(lg6.coalDepot, true);
  assert.equal(lg6.coalTerminal, true);
  assert.equal(lg6.containerDepot, true);
  assert.equal(lg6.containerTerminal, true);

  const lg8 = core.deriveLegendForLevel(core.LEVELS[7]);
  assert.equal(lg8.movable, true);
  assert.equal(lg8.coalDepot, true);
  assert.equal(lg8.containerTerminal, true);

  const lg11 = core.deriveLegendForLevel(core.LEVELS[10]);
  assert.equal(lg11.abyss, true);
  assert.equal(lg11.cells, true);
  assert.equal(lg11.hasGoal, true);

  const lg15 = core.deriveLegendForLevel(core.LEVELS[14]);
  assert.equal(lg15.hasGoal, true);
  assert.equal(lg15.cells, true);
  assert.equal(lg15.movable, true);
  assert.equal(lg15.coalDepot, true);
  assert.equal(lg15.containerTerminal, true);

  // Verify per-level toolbox filtering & new blocks present
  const tb1 = core.buildToolboxForLevel(core.LEVELS[0]);
  assert.equal(tb1.contents.length, 3);
  assert.equal(
    Array.from(tb1.contents, (c: any) => c.name).join(','),
    'Bevægelse,Sensorer,Styring'
  );
  const movTypes = Array.from(tb1.contents[0].contents, (b: any) => b.type);
  assert.ok(movTypes.includes('action_unload'));
  const sensorTypes = Array.from(tb1.contents[1].contents, (b: any) => b.type);
  assert.ok(sensorTypes.includes('sensor_cargo_is'));
  assert.ok(sensorTypes.includes('sensor_at_station'));
  assert.ok(sensorTypes.includes('sensor_all_orders_done'));
  const ctrlTypes = Array.from(tb1.contents[2].contents, (b: any) => b.type);
  assert.ok(ctrlTypes.includes('logic_operation_custom'));

  const tb8 = core.buildToolboxForLevel(core.LEVELS[7]);
  assert.equal(tb8.contents.length, 4);
  assert.equal(tb8.contents[3].name, 'Mine blokke');
});

test('Bane 9 (Dobbeltleveringen) delivers 2 Coal + 2 Container in <120 steps across both shortcut & detour variants', async () => {
  const ringShortcutAlgo = `
    while (!(await __api.checkCondition("loop", async () => (await __api.sense("all_orders_done", "done"))))) {
      await __api.tickLoop("loop");
      if (await __api.checkCondition("checkR", async () => (!(await __api.sense("wall_right", "wr"))))) {
        await __api.turnRight("tr");
      }
      await __api.moveForward("mf");
      if (await __api.checkCondition("loadCheck", async () => ((await __api.sense("cargo_none", "cn")) && (await __api.sense("on_key", "ok"))))) {
        await __api.pickup("p");
      }
      if (await __api.checkCondition("unloadCheck", async () => (
        ((await __api.sense("cargo_coal", "cc")) && (await __api.sense("at_coal_terminal", "act"))) ||
        ((await __api.sense("cargo_container", "ct")) && (await __api.sense("at_container_terminal", "att")))
      ))) {
        await __api.unload("u");
      }
    }
  `;

  const stepsPerVariant: number[] = [];
  for (let v = 0; v < 2; v++) {
    const eng = new core.GameEngine(core.LEVELS[8], v);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(ringShortcutAlgo, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true, `Bane 9 Variant ${v + 1} should pass, got: ${res.message || res.code}`);
    assert.equal(eng.delivered.coal, 2);
    assert.equal(eng.delivered.container, 2);
    assert.ok(eng.steps < 120, `Bane 9 V${v + 1} exceeded 120 steps: ${eng.steps}`);
    stepsPerVariant.push(eng.steps);
  }
  // Variant 2 must take a longer detour than Variant 1!
  assert.ok(stepsPerVariant[1] > stepsPerVariant[0], `Expected V2 detour (${stepsPerVariant[1]}) > V1 shortcut (${stepsPerVariant[0]})`);
});

test('Bane 10 (Blindgyden med gods) searches empty + swapped cargo dead-ends and delivers both in <120 steps', async () => {
  const deadEndAlgo = `
    async function tjek_blindgyde_nord() {
      await __api.tickLoop("fn_check");
      while (!(await __api.checkCondition("up", async () => (await __api.sense("wall_ahead", "wa1"))))) {
        await __api.tickLoop("up");
        await __api.moveForward("m1");
      }
      if (await __api.checkCondition("onDep", async () => (await __api.sense("on_key", "ok")))) {
        await __api.pickup("p");
      }
      await __api.turnLeft("u1");
      await __api.turnLeft("u2");
      while (!(await __api.checkCondition("down", async () => (await __api.sense("wall_ahead", "wa2"))))) {
        await __api.tickLoop("down");
        await __api.moveForward("m2");
      }
    }

    async function aflever_ved_terminal() {
      await __api.tickLoop("fn_deliv");
      while (!(await __api.checkCondition("toEnd", async () => (await __api.sense("wall_ahead", "wa3"))))) {
        await __api.tickLoop("toEnd");
        await __api.moveForward("m3");
      }
      if (await __api.checkCondition("isCoal", async () => (await __api.sense("cargo_coal", "cc")))) {
        await __api.turnLeft("tl");
        while (!(await __api.checkCondition("toC", async () => (await __api.sense("wall_ahead", "wa4"))))) {
          await __api.tickLoop("toC");
          await __api.moveForward("m4");
        }
        await __api.unload("uC");
        await __api.turnLeft("u3"); await __api.turnLeft("u4");
        await __api.moveForward("m5"); await __api.moveForward("m6");
        await __api.turnRight("trBack");
      } else {
        await __api.turnRight("tr");
        while (!(await __api.checkCondition("toT", async () => (await __api.sense("wall_ahead", "wa5"))))) {
          await __api.tickLoop("toT");
          await __api.moveForward("m7");
        }
        await __api.unload("uT");
        await __api.turnLeft("u5"); await __api.turnLeft("u6");
        await __api.moveForward("m8"); await __api.moveForward("m9");
        await __api.turnLeft("tlBack");
      }
    }

    // 1) Search East until loaded
    while (await __api.checkCondition("searchE", async () => (await __api.sense("cargo_none", "cn1")))) {
      await __api.tickLoop("searchE");
      await __api.moveForward("me");
      if (await __api.checkCondition("openN1", async () => (!(await __api.sense("wall_left", "wl1"))))) {
        await __api.turnLeft("enter1");
        await tjek_blindgyde_nord();
        await __api.turnLeft("exitE1");
      }
    }
    await aflever_ved_terminal();

    // 2) Search West until loaded
    while (await __api.checkCondition("searchW", async () => (await __api.sense("cargo_none", "cn2")))) {
      await __api.tickLoop("searchW");
      await __api.moveForward("mw");
      if (await __api.checkCondition("openN2", async () => (!(await __api.sense("wall_right", "wr2"))))) {
        await __api.turnRight("enter2");
        await tjek_blindgyde_nord();
        if (await __api.checkCondition("loadedW", async () => (!(await __api.sense("cargo_none", "cn3"))))) {
          await __api.turnLeft("exitE2");
        } else {
          await __api.turnRight("exitW2");
        }
      }
    }
    await aflever_ved_terminal();
  `;

  for (let v = 0; v < 2; v++) {
    const eng = new core.GameEngine(core.LEVELS[9], v);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(deadEndAlgo, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true, `Bane 10 Variant ${v + 1} should pass, got: ${res.message || res.code}`);
    assert.equal(eng.delivered.coal, 1);
    assert.equal(eng.delivered.container, 1);
    assert.ok(eng.steps < 120, `Bane 10 V${v + 1} exceeded 120 steps: ${eng.steps}`);
  }
});

test('Bane 11 (Rangerterrænet) solves 10x10 water comb with repeating function in <120 steps and derails off-track', async () => {
  const eng = new core.GameEngine(core.LEVELS[10], 0);
  assert.equal(eng.totalCells, 4);

  // Turning north into water derails immediately
  eng.turnLeft();
  const derail = eng.moveForward();
  assert.equal(derail.ok, false);
  assert.equal(derail.reason, 'abyss_fall');

  eng.reset(0);
  const combAlgo = `
    async function toem_sidespor() {
      await __api.tickLoop("fn");
      await __api.turnRight("r1");
      for (let k = 0; k < 3; k++) { await __api.moveForward("d"); }
      await __api.turnRight("r2"); await __api.turnRight("r3");
      for (let k = 0; k < 3; k++) { await __api.moveForward("u"); }
      await __api.turnRight("r4");
      await __api.moveForward("e1"); await __api.moveForward("e2");
    }
    for (let i = 0; i < 4; i++) {
      await __api.tickLoop("rep4");
      await toem_sidespor();
    }
  `;

  const runner = makeFastRunner();
  const res = await runner.executeCodeOnEngine(combAlgo, eng, { stepMode: false, token: runner.runToken });
  assert.equal(res.won, true, `Bane 11 should pass, got: ${res.message || res.code}`);
  assert.equal(eng.collectedCells.size, 4);
  assert.equal(eng.isAtGoal(), true);
  assert.ok(eng.steps < 120, `Bane 11 exceeded 120 steps: ${eng.steps}`);
});

test('Bane 12 (Spiralbanen) spirals to center G while delivering 2 Coal + 2 Container in <120 steps', async () => {
  const eng = new core.GameEngine(core.LEVELS[11], 0);
  const spiralAlgo = `
    while (!(await __api.checkCondition("loop", async () => (await __api.sense("at_goal", "g"))))) {
      await __api.tickLoop("loop");
      if (await __api.checkCondition("wall", async () => (await __api.sense("wall_ahead", "wa")))) {
        await __api.turnRight("tr");
      }
      await __api.moveForward("mf");
      if (await __api.checkCondition("dep", async () => (await __api.sense("on_key", "ok")))) {
        await __api.pickup("p");
      }
      if (await __api.checkCondition("term", async () => (
        ((await __api.sense("cargo_coal", "cc")) && (await __api.sense("at_coal_terminal", "act"))) ||
        ((await __api.sense("cargo_container", "ct")) && (await __api.sense("at_container_terminal", "att")))
      ))) {
        await __api.unload("u");
      }
    }
  `;

  const runner = makeFastRunner();
  const res = await runner.executeCodeOnEngine(spiralAlgo, eng, { stepMode: false, token: runner.runToken });
  assert.equal(res.won, true, `Bane 12 should pass, got: ${res.message || res.code}`);
  assert.equal(eng.delivered.coal, 2);
  assert.equal(eng.delivered.container, 2);
  assert.equal(eng.isAtGoal(), true);
  assert.ok(eng.steps < 120, `Bane 12 exceeded 120 steps: ${eng.steps}`);
});

test('Bane 13 (Godsekspressen) repeats switch-bay function 3 times, handles sporarbejde M in V2, and fails naive route', async () => {
  const expressAlgo = `
    async function hent_post() {
      await __api.tickLoop("fn");
      await __api.turnRight("r1");
      if (await __api.checkCondition("chk", async () => (await __api.sense("wall_ahead", "wa")))) {
        await __api.turnLeft("l1");
        await __api.moveForward("shift");
        await __api.turnRight("r2");
      }
      await __api.moveForward("d1"); await __api.moveForward("d2");
      await __api.turnLeft("l2");
      while (!(await __api.checkCondition("southRun", async () => (await __api.sense("wall_ahead", "wa2"))))) {
        await __api.tickLoop("southRun");
        await __api.moveForward("se");
      }
      await __api.turnLeft("l3");
      await __api.moveForward("u1"); await __api.moveForward("u2");
      await __api.turnRight("r3");
      await __api.moveForward("n1"); await __api.moveForward("n2");
    }
    for (let i = 0; i < 3; i++) {
      await __api.tickLoop("rep3");
      await hent_post();
    }
  `;

  for (let v = 0; v < 2; v++) {
    const eng = new core.GameEngine(core.LEVELS[12], v);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(expressAlgo, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true, `Bane 13 Variant ${v + 1} should pass, got: ${res.message || res.code}`);
    assert.equal(eng.collectedCells.size, 3);
    assert.equal(eng.isAtGoal(), true);
    assert.ok(eng.steps < 120, `Bane 13 V${v + 1} exceeded 120 steps: ${eng.steps}`);
  }

  // Naive version ignoring wall_ahead crashes into M in Variant 2
  const naiveAlgo = expressAlgo.replace('await __api.sense("wall_ahead", "wa")', 'false');
  const engV2Fail = new core.GameEngine(core.LEVELS[12], 1);
  const rFail = makeFastRunner();
  const failRes = await rFail.executeCodeOnEngine(naiveAlgo, engV2Fail, { stepMode: false, token: rFail.runToken });
  assert.equal(failRes.won, false);
  assert.equal(failRes.code, 'wall_collision');
});

test('Bane 14 (Trippel-testen) passes all 3 variants (<120 steps) and defeats naive north-only coal branch', async () => {
  const tripleAlgo = `
    while (!(await __api.checkCondition("toDep", async () => (await __api.sense("on_key", "ok"))))) {
      await __api.tickLoop("toDep");
      await __api.moveForward("m1");
    }
    await __api.pickup("p");
    while (!(await __api.checkCondition("toJunc", async () => (await __api.sense("wall_ahead", "wa1"))))) {
      await __api.tickLoop("toJunc");
      await __api.moveForward("m2");
    }
    if (await __api.checkCondition("northOk", async () => ((await __api.sense("cargo_coal", "cc")) && (!(await __api.sense("wall_left", "wl")))))) {
      await __api.turnLeft("tl1");
      while (!(await __api.checkCondition("up", async () => (await __api.sense("wall_ahead", "wa2"))))) {
        await __api.tickLoop("up");
        await __api.moveForward("m3");
      }
      await __api.turnRight("tr1");
      while (!(await __api.checkCondition("toC1", async () => (await __api.sense("at_coal_terminal", "ac1"))))) {
        await __api.tickLoop("toC1");
        await __api.moveForward("m4");
      }
      await __api.unload("u1");
    } else {
      await __api.turnRight("tr2");
      while (!(await __api.checkCondition("down", async () => (await __api.sense("wall_ahead", "wa3"))))) {
        await __api.tickLoop("down");
        await __api.moveForward("m5");
      }
      await __api.turnLeft("tl2");
      while (!(await __api.checkCondition("toT", async () => (await __api.sense("at_container_terminal", "at"))))) {
        await __api.tickLoop("toT");
        await __api.moveForward("m6");
      }
      if (await __api.checkCondition("isCont", async () => (await __api.sense("cargo_container", "ct")))) {
        await __api.unload("u2");
      } else {
        await __api.turnLeft("tl3");
        while (!(await __api.checkCondition("toC2", async () => (await __api.sense("at_coal_terminal", "ac2"))))) {
          await __api.tickLoop("toC2");
          await __api.moveForward("m7");
        }
        await __api.unload("u3");
      }
    }
  `;

  for (let v = 0; v < 3; v++) {
    const eng = new core.GameEngine(core.LEVELS[13], v);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(tripleAlgo, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true, `Bane 14 Variant ${v + 1} should pass, got: ${res.message || res.code}`);
    assert.equal(eng.areAllOrdersComplete(), true);
    assert.ok(eng.steps < 120, `Bane 14 V${v + 1} exceeded 120 steps: ${eng.steps}`);
  }

  // Naive Bane-6 style check (ignoring wall_left) crashes into M on Variant 3
  const naiveNoWallCheck = tripleAlgo.replace('(!(await __api.sense("wall_left", "wl")))', 'true');
  const engV3Fail = new core.GameEngine(core.LEVELS[13], 2);
  const rFail = makeFastRunner();
  const failRes = await rFail.executeCodeOnEngine(naiveNoWallCheck, engV3Fail, { stepMode: false, token: rFail.runToken });
  assert.equal(failRes.won, false);
  assert.equal(failRes.code, 'wall_collision');
});

test('Bane 15 (Kontrolcentralens Mesterprøve) passes all 3 variants (<120 steps) combining Mine blokke, E, orders, M, and G', async () => {
  const grandFinaleAlgo = `
    async function ekspeder_sektion() {
      await __api.tickLoop("fn_s");
      await __api.moveForward("f1");
      await __api.turnLeft("l1");
      await __api.moveForward("f2"); await __api.moveForward("f3");
      await __api.pickup("p1");
      await __api.turnLeft("l2"); await __api.turnLeft("l3");
      await __api.moveForward("f4"); await __api.moveForward("f5");
      await __api.turnLeft("l4");
      await __api.moveForward("f6"); await __api.moveForward("f7");
      if (await __api.checkCondition("isCoal", async () => (await __api.sense("cargo_coal", "sc")))) {
        await __api.turnLeft("l5");
        await __api.moveForward("f8"); await __api.moveForward("f9");
        await __api.unload("u1");
        await __api.turnLeft("l6"); await __api.turnLeft("l7");
        await __api.moveForward("f10"); await __api.moveForward("f11");
        await __api.turnLeft("l8");
      } else {
        await __api.turnRight("r1");
        await __api.moveForward("f12"); await __api.moveForward("f13");
        await __api.unload("u2");
        await __api.turnLeft("l9"); await __api.turnLeft("l10");
        await __api.moveForward("f14"); await __api.moveForward("f15");
        await __api.turnRight("r2");
      }
    }

    await ekspeder_sektion();

    while (!(await __api.checkCondition("toBypass", async () => (await __api.sense("wall_ahead", "wab"))))) {
      await __api.tickLoop("toBypass");
      await __api.moveForward("fb0");
    }
    if (await __api.checkCondition("checkNorth", async () => (await __api.sense("wall_left", "wlb")))) {
      await __api.turnRight("rb1");
      await __api.moveForward("fb1");
      await __api.turnLeft("lb1");
      await __api.moveForward("fb2"); await __api.moveForward("fb3");
      await __api.turnLeft("lb2");
      await __api.moveForward("fb4");
      await __api.turnRight("rb2");
    } else {
      await __api.turnLeft("lb3");
      await __api.moveForward("fb5");
      await __api.turnRight("rb3");
      await __api.moveForward("fb6"); await __api.moveForward("fb7");
      await __api.turnRight("rb4");
      await __api.moveForward("fb8");
      await __api.turnLeft("lb4");
    }
    await __api.moveForward("fb9");

    await ekspeder_sektion();

    while (!(await __api.checkCondition("toGoal", async () => (await __api.sense("at_goal", "ag"))))) {
      await __api.tickLoop("toGoal");
      await __api.moveForward("fg");
    }
  `;

  for (let v = 0; v < 3; v++) {
    const eng = new core.GameEngine(core.LEVELS[14], v);
    const runner = makeFastRunner();
    const res = await runner.executeCodeOnEngine(grandFinaleAlgo, eng, { stepMode: false, token: runner.runToken });
    assert.equal(res.won, true, `Bane 15 Variant ${v + 1} should pass, got: ${res.message || res.code}`);
    assert.equal(eng.delivered.coal, 1);
    assert.equal(eng.delivered.container, 1);
    assert.equal(eng.collectedCells.size, 2);
    assert.equal(eng.isAtGoal(), true);
    assert.ok(eng.steps < 120, `Bane 15 V${v + 1} exceeded 120 steps: ${eng.steps}`);
  }
});

