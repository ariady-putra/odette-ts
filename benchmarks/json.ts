import { decode, encode, toString } from "../lib/s11n";
import * as assert from "node:assert";

const RUNS_PER_TEST = 10000;
const WARMUP_RUNS = 100;

type Scenario = {
  name: string;
  type: "deep" | "wide";
  value: number;
};

type Timed<T> = {
  value: T;
  duration: bigint;
};

function createDeepObject(depth: number): Record<string, string> {
  const root: Record<string, any> = {};
  let current = root;

  for (let i = 1; i < depth; i++) {
    current.key = {};
    current = current.key;
  }

  current.key = "target_value";
  return root;
}

function createWideObject(width: number): Record<string, string> {
  const object: Record<string, string> = {};

  for (let i = 0; i < width; i++) {
    object[`key${i}`] = `${i}`;
  }

  return object;
}

function medianNs(values: bigint[]): number {
  const sorted = [...values].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) return Number(sorted[middle]);
  return (Number(sorted[middle - 1]) + Number(sorted[middle])) / 2;
}

function averageNs(values: bigint[]): number {
  return Number(values.reduce((sum, value) => sum + value, 0n)) / values.length;
}

function time<T>(operation: () => T): Timed<T> {
  const start = process.hrtime.bigint();
  const value = operation();
  return { value, duration: process.hrtime.bigint() - start };
}

function countResults(differences: bigint[]) {
  let s11nWins = 0;
  let jsonWins = 0;
  let ties = 0;

  for (const difference of differences) {
    if (difference < 0n) s11nWins++;
    else if (difference > 0n) jsonWins++;
    else ties++;
  }

  return { s11nWins, jsonWins, ties };
}

function runBenchmark() {
  const scenarios: Scenario[] = [
    // Deep
    { name: "Deep nesting (depth 1000)", type: "deep", value: 1000 },
    { name: "Deep nesting (depth 2000)", type: "deep", value: 2000 },
    { name: "Deep nesting (depth 3000)", type: "deep", value: 3000 },

    // Wide
    { name: "Wide object (1000 fields)", type: "wide", value: 1000 },
    { name: "Wide object (2000 fields)", type: "wide", value: 2000 },
    { name: "Wide object (3000 fields)", type: "wide", value: 3000 },
  ];

  for (const scenario of scenarios) {
    const data = scenario.type === "deep"
      ? createDeepObject(scenario.value)
      : createWideObject(scenario.value);
    const s11nBytes = encode(data);
    const jsonText = JSON.stringify(data);
    const jsonSize = new TextEncoder().encode(jsonText).byteLength;
    const path = scenario.type === "deep"
      ? Array(scenario.value).fill(0)
      : [scenario.value - 1];
    const expectedValue = scenario.type === "deep"
      ? "target_value"
      : String(scenario.value - 1);

    const readS11n = () => toString(decode(s11nBytes, ...path));
    const readJson = () => {
      const parsed: any = JSON.parse(jsonText);
      let value = parsed;

      if (scenario.type === "deep") {
        for (let i = 0; i < scenario.value; i++) value = value.key;
      } else {
        value = parsed[`key${scenario.value - 1}`];
      }

      return value as string;
    };

    for (let i = 0; i < WARMUP_RUNS; i++) {
      const first = i % 2 === 0 ? readS11n : readJson;
      const second = i % 2 === 0 ? readJson : readS11n;

      assert.strictEqual(first(), expectedValue);
      assert.strictEqual(second(), expectedValue);
    }

    const s11nDurations: bigint[] = [];
    const jsonDurations: bigint[] = [];
    const differences: bigint[] = [];

    for (let i = 0; i < RUNS_PER_TEST; i++) {
      let s11nResult: Timed<string>;
      let jsonResult: Timed<string>;

      if (i % 2 === 0) {
        s11nResult = time(readS11n);
        jsonResult = time(readJson);
      } else {
        jsonResult = time(readJson);
        s11nResult = time(readS11n);
      }

      assert.strictEqual(s11nResult.value, jsonResult.value, "Value mismatch");
      s11nDurations.push(s11nResult.duration);
      jsonDurations.push(jsonResult.duration);
      differences.push(s11nResult.duration - jsonResult.duration);
    }

    const { s11nWins, jsonWins, ties } = countResults(differences);
    const medianDifference = medianNs(differences);

    console.log(`--- ${scenario.name} ---`);
    console.log(`S11N size: ${s11nBytes.byteLength} bytes`);
    console.log(`JSON size: ${jsonSize} bytes`);
    console.log(`S11N median: ${medianNs(s11nDurations).toLocaleString()} ns`);
    console.log(`JSON median: ${medianNs(jsonDurations).toLocaleString()} ns`);
    const medianDiffNs = medianNs(differences);
    const direction = medianDiffNs < 0 ? "faster" : "slower";
    console.log(
      `Median paired result: S11N decode + conversion is ${Math.abs(medianDiffNs).toLocaleString()} ns ${direction} than JSON.parse + field lookup`,
    );
    console.log(`Wins / losses / ties: ${s11nWins} / ${jsonWins} / ${ties}`);
    console.log(`S11N average: ${averageNs(s11nDurations).toLocaleString(undefined, { maximumFractionDigits: 2 })} ns`);
    console.log(`JSON average: ${averageNs(jsonDurations).toLocaleString(undefined, { maximumFractionDigits: 2 })} ns\n`);
  }
}

try {
  runBenchmark();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
