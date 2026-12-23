/**
 * This module showcases another way to structure complex Map objects if you really need to store key names. 
 * (just because you can, doesn't mean you should)
 */

import {
  decode,
  elementCount,
  encode,
  toNumber,
  toString,
} from "../lib/s11n";
import * as assert from "node:assert";

const complexMap = {
  keys: [
    "name",
    "symbol",
    "decimals",
    "owner",
    "issuers",
    "seed",
  ],
  values: [
    "ABC Token",
    "ABC",
    0,
    {
      keys: [
        "name",
        "address",
      ],
      values: [
        "Melissa",
        "ckt1_0x1234567890abcdef",
      ],
    },
    [
      {
        keys: [
          "name",
          "address",
        ],
        values: [
          "Satoshi",
          "btc1_0x1234567890abcdef",
        ],
      },
      {
        keys: [
          "name",
          "address",
        ],
        values: [
          "Vitalik",
          "eth1_0x1234567890abcdef",
        ],
      },
      {
        keys: [
          "name",
          "address",
        ],
        values: [
          "Nakamoto",
          "btc2_0x1234567890abcdef",
        ],
      },
      {
        keys: [
          "name",
          "address",
        ],
        values: [
          "Buterin",
          "eth2_0x1234567890abcdef",
        ],
      },
    ],
    [1, 23, 456, 7890],
  ],
};

const encoded = encode(complexMap);
console.log(encoded);

function decodeToMap(encoded: Uint8Array) {
  const keys = [];
  for (let i = 0; i < elementCount(encoded, 0); i++) {
    const key = decode(encoded, 0, i);
    keys.push(toString(key));
  }

  const values: any[] = [];
  for (let i = 0; i < keys.length; i++) {
    const value = decode(encoded, 1, i);
    values.push(value);
  }

  const entries = keys.reduce(
    (entries, key, i) => {
      entries.push([key, values[i]]);
      return entries;
    },
    [] as [string, any][],
  );

  return new Map(entries);
}

const decodedMap = decodeToMap(encoded);
console.log(decodedMap);

assert.equal(toString(decodedMap.get("name")), "ABC Token");
assert.equal(toString(decodedMap.get("symbol")), "ABC");
assert.equal(toNumber(decodedMap.get("decimals")), 0);

const owner = decodeToMap(decodedMap.get("owner"));
assert.equal(toString(owner.get("name")), "Melissa");
assert.equal(toString(owner.get("address")), "ckt1_0x1234567890abcdef");

const encodedIssuers = decodedMap.get("issuers");
const issuers = [];
for (let i = 0; i < elementCount(encodedIssuers); i++) {
  const issuer = decodeToMap(decode(encodedIssuers, i));
  issuers.push(issuer);
}
assert.deepEqual(
  issuers.map(
    (issuer) =>
      new Map(
        [...issuer.keys()].map(
          (key) =>
            [key, toString(issuer.get(key))]
        )
      )
  ),
  [
    new Map([
      ["name", "Satoshi"],
      ["address", "btc1_0x1234567890abcdef"],
    ]),
    new Map([
      ["name", "Vitalik"],
      ["address", "eth1_0x1234567890abcdef"],
    ]),
    new Map([
      ["name", "Nakamoto"],
      ["address", "btc2_0x1234567890abcdef"],
    ]),
    new Map([
      ["name", "Buterin"],
      ["address", "eth2_0x1234567890abcdef"],
    ]),
  ],
);

const encodedSeeds = decodedMap.get("seed");
const seeds = [];
for (let i = 0; i < elementCount(encodedSeeds); i++) {
  const seed = toNumber(decode(encodedSeeds, i));
  seeds.push(seed);
}
assert.deepEqual(seeds, [1, 23, 456, 7890]);
