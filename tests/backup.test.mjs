import test from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_APPLIANCE_DEFAULTS,
  calculateBackupRuntime,
  calculateBackupTotalWatts,
  formatBackupDuration,
} from "../src/lib/calc.js";

test("150 Ah, 12 V, 1 battery at 190 W gives about 3.8 hours (3 hours 47 minutes)", () => {
  const result = calculateBackupRuntime({
    ah: 150,
    voltage: 12,
    batteries: 1,
    totalWatts: 190,
  });

  assert.equal(result.valid, true);
  assert.equal(result.noLoad, false);
  assert.equal(result.usableWh, 720);
  assert.equal(result.hoursRounded1, 3.8);
  assert.equal(result.formatted, "about 3 hours 47 minutes");
  assert.ok(result.urduSummary.includes("190"));
  assert.ok(result.urduSummary.includes("3 گھنٹے 47 منٹ"));
});

test("150 Ah, 12 V, 1 battery at 115 W gives about 6.3 hours", () => {
  const result = calculateBackupRuntime({
    ah: 150,
    voltage: 12,
    batteries: 1,
    totalWatts: 115,
  });

  assert.equal(result.valid, true);
  assert.equal(result.noLoad, false);
  assert.equal(result.usableWh, 720);
  assert.equal(result.hoursRounded1, 6.3);
  assert.equal(result.formatted, "about 6 hours 16 minutes");
});

test("default backup cards sum to 190 W when enabled defaults are active", () => {
  const loadCheck = calculateBackupTotalWatts(BACKUP_APPLIANCE_DEFAULTS);
  assert.equal(loadCheck.valid, true);
  assert.equal(loadCheck.totalWatts, 190);
});

test("handles nothing selected (0 W) cleanly", () => {
  const allOff = BACKUP_APPLIANCE_DEFAULTS.map((item) => ({
    ...item,
    enabled: false,
  }));
  const loadCheck = calculateBackupTotalWatts(allOff);
  assert.equal(loadCheck.valid, true);
  assert.equal(loadCheck.totalWatts, 0);

  const result = calculateBackupRuntime({
    ah: 150,
    voltage: 12,
    batteries: 1,
    totalWatts: loadCheck.totalWatts,
  });
  assert.equal(result.valid, true);
  assert.equal(result.noLoad, true);
  assert.equal(result.formatted, null);
});

test("rejects invalid battery or appliance values", () => {
  assert.equal(
    calculateBackupRuntime({ ah: 0, voltage: 12, batteries: 1, totalWatts: 100 }).valid,
    false
  );
  assert.equal(
    calculateBackupRuntime({ ah: 150, voltage: 36, batteries: 1, totalWatts: 100 }).valid,
    false
  );
  assert.equal(
    calculateBackupRuntime({ ah: 150, voltage: 24, batteries: 0, totalWatts: 100 }).valid,
    false
  );
  assert.equal(
    calculateBackupTotalWatts([{ name: "Fan", watts: 0, quantity: 1, enabled: true }]).valid,
    false
  );
});

test("24 V and multiple batteries scale usableWh cleanly", () => {
  const result = calculateBackupRuntime({
    ah: 150,
    voltage: 24,
    batteries: 2,
    totalWatts: 240,
  });
  assert.equal(result.usableWh, 2880);
  assert.equal(result.hoursRounded1, 12);
  assert.equal(formatBackupDuration(12).text, "about 12 hours");
});
