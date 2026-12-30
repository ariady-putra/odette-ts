const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/**
 * Serializes an object.
 * 
 * Examples:
 * 
 * ```ts
 * encode({ name: "Melissa", timestamp: 1234567890, admin: true });
 * // Uint8Array(17) [1, 5, 12, 16, 17, 77, 101, 108, 105, 115, 115, 97, 210, 2, 150, 73, 1]
 * 
 * encode(["lorem", "ipsum", "dolor", "sit", "amet"]);
 * // Uint8Array(29) [1, 7, 12, 17, 22, 25, 29, ..., 114, 115, 105, 116,  97, 109, 101, 116]
 * ```
 * 
 * **NOTE**: It also supports nested/recursive objects and arrays.
 * 
 * @param data The object to serialize.
 * 
 * @returns The serialized object in `Uint8Array`.
 */
export function encode(data: Object): Uint8Array {
  const values = Object.values(data ?? []);
  const fieldCount = values.length;

  const fieldValues = [];
  const fieldLengths = [];
  let totalLength = 0n;

  for (let value of values) {
    value ??= "";

    let bytes: Uint8Array;

    switch (typeof value) {
      case "string":
        bytes = textEncoder.encode(value);
        break;

      case "number":
      case "bigint":
        bytes = numToBytesLE(value);
        break;

      case "boolean":
        bytes = numToBytesLE(value ? 1 : 0);
        break;

      case "object":
        bytes = encode(value);
        break;

      // @deprecated
      // case "undefined":
      //   bytes = encode([]);
      //   break;

      default:
        bytes = textEncoder.encode("");
        break;
    }

    fieldValues.push(bytes);
    fieldLengths.push(bytes.length);
    totalLength += BigInt(bytes.length);
  }

  let byteScheme = 1;
  let headerLength = 0;
  while (true) {
    headerLength = 1 + (fieldCount + 1) * byteScheme;
    if (BigInt(headerLength) + totalLength < 256n ** BigInt(byteScheme)) break;
    else byteScheme++;
    if (byteScheme >= 256) throw new Error(
      "Unsupported data size",
      {
        cause: { data, size: totalLength }
      }
    );
  }

  const offsets = fieldLengths.reduce(
    (offsets, fieldLength) => {
      offsets.push(offsets[offsets.length - 1] + fieldLength);
      return offsets;
    },
    [headerLength],
  );

  return concatBytes([
    new Uint8Array([byteScheme]),
    ...offsets.map(
      (offset) =>
        numToBytesLE(offset, byteScheme)
    ),
    ...fieldValues,
  ]);
}

/**
 * Calculates the total length of the header in the encoded data.
 * 
 * @param encoded The serialized object (`Uint8Array`).
 * 
 * @returns The header length in bytes.
 */
export function headerLength(encoded: Uint8Array) {
  const [byteScheme] = encoded;
  return toNumber(encoded.subarray(1, 1 + byteScheme));
}

/**
 * Validates that the actual length of the encoded data matches the total length
 * declared in the internal header.
 * 
 * **WARNING**: This function isn't fool-proof, but it should work
 * for ~99% cases of _honest_ data corruption, not some manufactured/crafted
 * bytes to _fool_ the verification.
 * 
 * @param encoded The serialized object (`Uint8Array`).
 * 
 * @returns `true` if the length is consistent, otherwise `false`.
 */
export function verifyMessageLength(encoded: Uint8Array) {
  const [byteScheme] = encoded;
  const h = headerLength(encoded);
  return encoded.length === toNumber(encoded.subarray(h - byteScheme, h));
}

//#region Encoded data utils
/**
 * Checks if the encoded data has no fields as indicated by its header.
 * 
 * @param encoded The serialized object (`Uint8Array`).
 * 
 * @returns `true` if the header indicates no fields.
 */
export function isEmpty(encoded: Uint8Array) {
  const [byteScheme, h] = encoded;
  const l = headerLength(encoded);

  return encoded.length >= 1 + byteScheme && h === 1 + byteScheme &&
    encoded.subarray(2, l).every((v) => !v);
}

/**
 * Gets the number of fields of the object value located at the specified _coordinate_
 * from the **encoded** data.
 * 
 * Example:
 * 
 * ```ts
 * const data = {
 *   name: "Melissa",       // fieldIndex: 0
 *   timestamp: 1234567890, // fieldIndex: 1
 *   admin: true,           // fieldIndex: 2
 *   lipsum: ["lorem", "ipsum", "dolor", "sit", "amet"],
 * };
 * 
 * const encoded = encode(data);
 * // Uint8Array(47) [1, 6, 13, 17, 18, 47, 77, 101, 108, 105, 115, 115, 97, ..., 101, 116]
 * 
 * assert.equal(fieldCount(encoded), 4);
 * ```
 * 
 * **IMPORTANT**: You pass the encoded bytes, not decoded.
 * 
 * @param encoded The serialized object (`Uint8Array`).
 * @param fieldIndex The _coordinate_ of the field.
 * 
 * @returns The number of fields of the given object.
 */
export function fieldCount(encoded: Uint8Array, ...fieldIndex: number[]) {
  const decoded = fieldIndex.length ? decode(encoded, ...fieldIndex) : encoded;
  const [byteScheme] = decoded;
  return (headerLength(decoded) - 1) / byteScheme - 1;
}

/**
 * Gets the number of elements of the array value located at the specified _coordinate_
 * from the **encoded** data.
 * 
 * Example:
 * 
 * ```ts
 * const data = {
 *   name: "Melissa",       // fieldIndex: 0
 *   timestamp: 1234567890, // fieldIndex: 1
 *   admin: true,           // fieldIndex: 2
 *   lipsum: ["lorem", "ipsum", "dolor", "sit", "amet"],
 * };
 * 
 * const encoded = encode(data);
 * // Uint8Array(47) [1, 6, 13, 17, 18, 47, 77, 101, 108, 105, 115, 115, 97, ..., 101, 116]
 * 
 * assert.equal(elementCount(decode(encoded, 3)), 5);
 * ```
 * 
 * **IMPORTANT**: You pass the encoded bytes, not decoded.
 * `decode(encoded, 3)` returns the **encoded** bytes of the `lipsum` array.
 */
export const elementCount = fieldCount;

/**
 * Gets the number of elements of the array value located at the specified _coordinate_
 * from the **encoded** data.
 * 
 * Example:
 * 
 * ```ts
 * const data = {
 *   name: "Melissa",       // fieldIndex: 0
 *   timestamp: 1234567890, // fieldIndex: 1
 *   admin: true,           // fieldIndex: 2
 *   lipsum: ["lorem", "ipsum", "dolor", "sit", "amet"],
 * };
 * 
 * const encoded = encode(data);
 * // Uint8Array(47) [1, 6, 13, 17, 18, 47, 77, 101, 108, 105, 115, 115, 97, ..., 101, 116]
 * 
 * assert.equal(arrayLength(decode(encoded, 3)), 5);
 * ```
 * 
 * **IMPORTANT**: You pass the encoded bytes, not decoded.
 * `decode(encoded, 3)` returns the **encoded** bytes of the `lipsum` array.
 */
export const arrayLength = elementCount;
//#endregion

/**
 * Deserializes a field value.
 * 
 * Example:
 * 
 * ```ts
 * const data = {
 *   name: "Melissa",       // fieldIndex: 0
 *   timestamp: 1234567890, // fieldIndex: 1
 *   admin: true,           // fieldIndex: 2
 *   lipsum: ["lorem", "ipsum", "dolor", "sit", "amet"],
 * };
 * 
 * const encoded = encode(data);
 * // Uint8Array(47) [1, 6, 13, 17, 18, 47, 77, 101, 108, 105, 115, 115, 97, ..., 101, 116]
 * 
 * const lipsum = []; // fieldIndex: 3
 * for (let i = 0; i < elementCount(decode(encoded, 3)); i++) {
 *   lipsum.push(toString(decode(encoded, 3, i)));
 * }
 * 
 * const decoded = {
 *   name: toString(decode(encoded, 0)),
 *   timestamp: toNumber(decode(encoded, 1)),
 *   admin: toBoolean(decode(encoded, 2)),
 *   lipsum,
 * };
 * 
 * assert.deepEqual(decoded, data);
 * assert.equal(toString(decode(encoded, 3, 0)), "lorem");
 * assert.equal(toString(decode(encoded, 3, 2)), "dolor");
 * assert.equal(toString(decode(encoded, 3, 4)), "amet");
 * ```
 * 
 * @param encoded The serialized object (`Uint8Array`).
 * @param fieldIndex A sequence of indices (coordinates) used to traverse the object.
 * For example, `decode(encoded, 3, 1)` accesses the second field of the fourth field
 * (`"ipsum"` from the example `data`).
 * 
 * @returns The bytes of the value.
 */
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

//#region Decoded data utils
/**
 * Checks if the decoded bytes represent a null or undefined value.
 * 
 * @param decoded The deserialized field value (`Uint8Array`).
 * 
 * @returns `true` if the value is null/undefined.
 */
export const isNull =
  (decoded: Uint8Array) =>
    !decoded.byteLength;

/**
 * Alias for `isNull`. Checks if the decoded bytes represent an undefined value.
 * 
 * @param decoded The deserialized field value (`Uint8Array`).
 * 
 * @returns `true` if the value is undefined.
 */
export const isUndefined = isNull;

/**
 * Converts some bytes into UTF-8 string.
 * 
 * Example:
 * 
 * ```ts
 * const hello = toString(new Uint8Array([104, 101, 108, 108, 111]));
 * assert.equal(hello, "hello");
 * ```
 * 
 * @param decoded The deserialized object (`Uint8Array`).
 * 
 * @returns The UTF-8 string.
 */
export const toString =
  (decoded: Uint8Array) =>
    textDecoder.decode(decoded);

/**
 * Converts some bytes into `bigint` assuming little-endian order.
 * 
 * Example:
 * 
 * ```ts
 * const num = toBigint(new Uint8Array([57, 48, 0, 0]));
 * assert.equal(num, 12345n);
 * ```
 * 
 * @param decoded The deserialized object (`Uint8Array`).
 * 
 * @returns The `bigint`.
 */
export function toBigint(decoded: Uint8Array) {
  let big = 0n;

  for (let i = 0; i < decoded.byteLength; i++) {
    big |= BigInt(decoded[i]) << BigInt(i * 8);
  }

  return big;
}

/**
 * Converts some bytes into `number` assuming little-endian order.
 * 
 * Example:
 * 
 * ```ts
 * const num = toNumber(new Uint8Array([57, 48, 0, 0]));
 * assert.equal(num, 12345);
 * ```
 * 
 * **CAUTION**: Will lose accuracy if the underlying value is actually a `bigint`.
 * 
 * @param decoded The deserialized object (`Uint8Array`).
 * 
 * @returns The `number`.
 */
export function toNumber(decoded: Uint8Array) {
  if (decoded.length > 4) return Number(toBigint(decoded));

  let num = 0;

  for (let i = 0; i < decoded.byteLength; i++) {
    num |= decoded[i] << i * 8;
  }

  return num >>> 0;
}

/**
 * Converts some decoded data into `boolean`.
 * 
 * Example:
 * 
 * ```ts
 * const yes = toBoolean(new Uint8Array([1]));
 * assert.ok(yes);
 * ```
 * 
 * @param decoded The deserialized object (`Uint8Array`).
 * 
 * @returns `false` if the decoded data equals 0, otherwise `true`.
 */
export const toBoolean =
  (decoded: Uint8Array) =>
    toBigint(decoded) !== 0n;
//#endregion

/**
 * Converts number into bytes (Little-Endian).
 * 
 * @param num The number to convert.
 * @param bytes An optional byte array size. If not provided, the smallest size is used.
 * 
 * @returns The byte array representation of the number (Little-Endian).
 */
function numToBytesLE(num: number | bigint, bytes?: number) {
  let big = BigInt(num);
  if (big < 0n) {
    if (!bytes) throw Error(`The number ${num} is not supported`);

    big = (1n << BigInt(bytes * 8)) + big;
    if (big < 0n) throw Error("Negative number underflow");
  }
  if (bytes && big >= 2n ** BigInt(bytes * 8)) throw new Error("Number overflow");

  const len = bytes ?? (big === 0n ? 1 : Math.ceil(big.toString(2).length / 8));
  const arr = new Uint8Array(len);

  for (let i = 0; i < len; i++) {
    arr[i] = Number(big & 0xFFn);
    big = big >> 8n;
  }

  return arr;
}

/**
 * Concatenates an array of bytes (i.e., `byte[][]`).
 * 
 * @param bytes The array of bytes to concatenate.
 * 
 * @returns The concatenated bytes.
 */
function concatBytes(bytes: Uint8Array[]) {
  const len = bytes.reduce(
    (sum, byte) =>
      sum + byte.byteLength,
    0,
  );
  const concatenated = new Uint8Array(len);

  let offset = 0;
  for (const b of bytes) {
    concatenated.set(b, offset);
    offset += b.byteLength;
  }

  return concatenated;
}
