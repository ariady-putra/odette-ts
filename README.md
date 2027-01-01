# <div align="center">Odette</div>

> _<div align="center">Teleport Anywhere</div>_

Odette is a lightweight serialization system optimized for extreme space-efficiency and lightning-fast decoding. It combines the flexibility of a schema-less format with the performance of binary serialization, allowing you to store complex nested structures while directly accessing specified field via its coordinate. This enables you to _teleport_ to a value without decoding any sibling values or building parent objects.

## Usage Example

```ts
import { encode, decode, toString, toNumber, toBoolean } from "@melissa-s11n/odette";

const data = {
  name: "Melissa", //       fieldIndex: 0
  timestamp: 1234567890, // fieldIndex: 1
  admin: true, //           fieldIndex: 2
};

const encoded = encode(data);
// Uint8Array(17) [1, 5, 12, 16, 17, 77, 101, 108, 105, 115, 115, 97, 210, 2, 150, 73, 1]

const decoded = {
  name: toString(decode(encoded, 0)), //      decode(encoded,0): O(1) time complexity
  timestamp: toNumber(decode(encoded, 1)), // decode(encoded,1): O(1) time complexity
  admin: toBoolean(decode(encoded, 2)), //    decode(encoded,2): O(1) time complexity
};

assert.deepEqual(decoded, data);
```

Odette really shines if you only need to read select fields from the encoded data.
For example, to decode some deep nested fields: `decode(encoded, i, j, k, l, ...)`;

As you can see, object fields are accessed by their _coordinates_ (not byte-array indices);
consumers and producers just need to agree on the order of the fields.

More examples at [`./examples/`](./examples/).

## Installation

```bash
pnpm i @melissa-s11n/odette
```

<sup>Supply Chain Security score:</sup>
<a href="https://socket.dev/npm/package/%40melissa-s11n%2Fodette">
<img src="https://badge.socket.dev/npm/package/@melissa-s11n/odette" title="Supply Chain Security score by Socket" />
</a>

## Supported Value Types

The serializer is designed to handle object/array type at the top level in mind, the following is the list of supported value types:

- String (NOTE: `""` is indistinguishable from decoded `null`|`undefined`,
  if you need to distinguish between an empty string and null or undefined,
  use the Option [wrapper](./lib/option.ts); i.e., `Option.some("")`)
- Unsigned integer (`number` and `bigint`)
- Boolean (`true` is represented as `1`, and `false` as `0`)
- Null and undefined (represented as `""`)
- Array and nested/recursive object
- Option [wrapper](./lib/option.ts):
  - `none` (represented as `[]`)
  - `some(T)` (represented as `[T]`)

  Option usage examples, here: [./examples/option.ts](./examples/option.ts).

> [!NOTE]
> The underlying encoder doesn't care WHAT type of data you store, it only cares WHERE you store the data.
> The decoder is NOT type-aware, type-conversion is the responsibility of the consumer.

### Unsupported Value Types

- Negative `bigint`
- Negative and floating `number`
- Function and symbol (represented as `""`; indistinguishable from null, undefined, and empty string)

A possible solution to encode negative and/or floating numbers is by representing them as objects.
For example, to encode `-1234.56789000`:

```ts
{ negative: true, value: 1_234_5678_9000n, decimal: 8 }
```

And then it's up to the consumer on how to work with the decoded object.

## Why Use Odette

Odette provides the flexibility of a schema-less format with the performance of a binary one. By allowing users to directly access specific fields without decoding any sibling values or building parent objects, it achieves high efficiency without requiring a rigid schema. It features:

- [Extreme space-efficiency](#space-efficiency)
- [Zero-copy](#zero-copy)
- [Lightning-fast decoding](#lightning-fast-decoding)

### Comparison With Other Serialization Formats

Sample data:

```json
{ "name": "CKB", "symbol": "CKB", "decimals": 8, "totalSupply": 33600000000 }
```

| Format              |      Size | Canonical | Zero-copy | Schema    |
| :------------------ | --------: | :-------: | :-------: | :-------- |
| JSON (pretty-print) | ~80 bytes |    No     |    No     | Implicit  |
| JSON (trimmed)      |  68 bytes |    No     |    No     | Implicit  |
| Protobuf            | ~35 bytes |    No     |  Partial  | .proto    |
| Molecule (struct)   |  81 bytes |    Yes    |    Yes    | .mol      |
| Odette              |  18 bytes |    No     |    Yes    | Agreement |

(Molecule vs JSON vs Protobuf comparison source: [here](https://website-sooty-chi-72.vercel.app/lessons/11-molecule-serialization))

#### Odette:

```ts
import { encode, decode, toString, toNumber } from "@melissa-s11n/odette";

const data = { name: "CKB", symbol: "CKB", decimals: 8, totalSupply: 33600000000 };

const encoded = encode(data);
console.log(encoded);
// Uint8Array(18) [
//    1,   6,   9, 12, 13, 18, 67,
//   75,  66,  67, 75, 66,  8,  0,
//   80, 183, 210,  7
// ]

const decoded = {
  name: toString(decode(encoded, 0)),
  symbol: toString(decode(encoded, 1)),
  decimals: toNumber(decode(encoded, 2)),
  totalSupply: toNumber(decode(encoded, 3)),
};
assert.deepEqual(decoded, data);
```

### Benchmark Results

- [JSON](./benchmarks/json.txt) (benchmark [source code](./benchmarks/json.ts))
- [Molecule](https://github.com/ariady-putra/ckbuilder/blob/main/week-5/ccc-mol/benchmark.txt) (benchmark [source code](https://github.com/ariady-putra/ckbuilder/blob/main/week-5/ccc-mol/src/advanced.ts#L553))
- TODO: Other serializers!

### Performance Tip

Calling `decode(encoded, i, j, k, l, ...)` is convenient, but if you need to loop over a field's elements, you can "cache" partically decoded objects.
For example:

```ts
const ijkCache = decode(encoded, i, j, k);
const ijkCount = elementCount(ijkCache);
for (let l = 0; l < ijkCount; l++) {
  decode(encoded, i, j, k, l); // convenient, no need to create a cache variable
  decode(ijkCache, l); // performant, by caching partically decoded object
}
```

## Space Efficiency

Odette achieves maximum space-efficiency by remaining type-agnostic, type-conversion is delegated to the consumer, allowing the decoder to operate on raw bytes only. This design results in a streamlined structure consisting of a compact header and a raw data body, entirely devoid of delimiters or redundant metadata.

To further minimize overhead, Odette employs **adaptive offset byte sizes**. Because the data body can contain nested encoded objects, each level can utilize its own independent _byte-scheme_, ensuring that small objects are not bloated by oversized headers.

### Adaptive Offset Byte Size

Adaptive offset byte size allows different parts of the object to use the smallest possible _byte-scheme_ to determine the size of each offset-byte. The serializer automatically adjusts the size of its internal offsets based on the total size of the data. This prevents small objects from being bloated by oversized headers, ensuring encoded data remains as compact as possible. Each child object is self-contained, independent from the _byte-scheme_ of the parent structure.

Message header structure is as follows:

```
Header: [byte-scheme][offset-0][offset-1]..repeat..[offset-last]
```

Concrete example:

```
Header: [1, 6, 9, 12, 13, 18]
```

This means:

- `[1]`: byte-scheme 1 (offset byte size for this group is 1-byte)
- `[6, 9, ..]`: the boundary offsets/indices of each item in the group
- `[.., 18]`: `[18]` is the last item end-bound, which also serves as the total message length of this group

Another example:

```
Header: [2, 0, 5, 0, 12, .., ..]
```

This means:

- `[2]`: byte-scheme 2 (offset byte size for this group is 2-byte)
- `[0, 5]`: the start index of the first item is $\text{numFromBytesLE}([0,5]) = {1280}$ and the total message length of this group is **located** at `[1278..1280]`

The implication is that the parent object might use a larger byte-scheme while nested objects with shorter length use a smaller byte-scheme.
For example:

```json
{ // Header with byte-scheme:2 [2, c1, c1, c2, c2, .., ..]
  "parent": "Large root object",
  "children": [
    { // Header with byte-scheme:1 [1, n, t, l]
      "name": "Child 1", // [n..t]
      "ticker": "CLD1",  // [t..l]
    },
    ...,
    { // Header with byte-scheme:1 [1, n, t, l]
      "name": "Child Z", // [n..t]
      "ticker": "CLDZ",  // [t..l]
    },
  ],
  ...,
}
```

The encoder supports up until **byte-scheme**:`255` (theoretical max message length: ${256}^{255}$, $\sim{10}^{584}$ quettabytes including the header).

## Zero Copy

Odette's decoder is zero copy, it doesn't duplicate any of the original bytes, avoiding a separate byte-buffer allocation for the decoded value.

### Buffer Slicing

Because the decoder accesses `Uint8Array` views instead of copying any bytes, it avoids allocating a separate byte buffer for the decoded value.

```ts
export function decode(encoded: Uint8Array, ...fieldIndex: number[]): Uint8Array {
  let start = 0;
  let finish = encoded.length;

  for (const curr of fieldIndex) {
    const byteScheme = encoded[start];

    const b = start + 1 + curr * byteScheme;
    const e = start + 1 + (curr + 1) * byteScheme;

    const begin = encoded.subarray(b, b + byteScheme);
    const end = encoded.subarray(e, e + byteScheme);

    finish = start + toNumber(end);
    start += toNumber(begin);
  }

  return encoded.subarray(start, finish);
}
```

That's it, this <20 lines of code is the entire logic of the decoder.

## Lightning Fast Decoding

While many serialization formats require linear parsing to find a specific value, akin to reading a book page-by-page, Odette uses a jump table header for direct access. This allows the decoder to _teleport_ straight to the required field without scanning the rest of the data.

### Jump Table Header

Instead of parsing an entire message from start to finish, Odette uses a jump table header that acts like a set of pointers. Retrieval time depends on how deep the field is nested, instead of how large the object is, allowing you to _teleport_ by field coordinates to retrieve data in $O(\text{depth})$ time.

If your data structure is flat, having only 1 level, then accessing any fields is $O(1)$, because $\text{depth} = 1$.

## Behind The Name

The name **Odette** comes from the term $O(\text{depth})$, which sounds almost like "_Odette_".

---

> _<div align="center"><pre>decode(encoded, 1, 2, 3, 4, 5, 6, 7); // all chevrons encoded and locked, ready to decode</pre></div>_
