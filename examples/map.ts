/**
 * This module showcases that if you really need to serialize Map object with the key names,
 * a possible solution is by encoding a flattened array of alternating key-value pairs.
 */

import {
  decode,
  elementCount,
  encode,
  toBoolean,
  toNumber,
  toString,
} from "../lib/s11n";
import * as assert from "node:assert";

const map = [
  "key1", "value1",
  "key2", 2,
  "key3", true,
];

const encoded = encode(map);
console.log(encoded);
// Uint8Array(28) [
//     1,   8,  12,  18,  22, 23,  27,  28,
//   107, 101, 121,  49, 118, 97, 108, 117,
//   101,  49, 107, 101, 121, 50,   2, 107,
//   101, 121,  51,   1
// ]

const decoded: [string, any][] = [];
for (let i = 0; i < elementCount(encoded);) {
  const key = toString(decode(encoded, i++));
  const val = decode(encoded, i++);
  decoded.push([key, val]);
}

const decodedMap = new Map(decoded);
console.log(decodedMap);

assert.equal(toString(decodedMap.get("key1")), "value1");
assert.equal(toNumber(decodedMap.get("key2")), 2);
assert.equal(toBoolean(decodedMap.get("key3")), true);
