import { ccc } from "@ckb-ccc/core";

export function encode(data: Object): ccc.Bytes {
  const values = Object.values(data ?? []);
  const fieldCount = values.length;

  const fieldValues = [];
  const fieldLengths = [];
  let totalLength = 0n;

  for (const value of values) {
    const typeOfValue = typeof value;
    switch (typeOfValue) {
      case "string":
        {
          const bytes = ccc.bytesFrom(value, "utf8");
          fieldValues.push(bytes);
          fieldLengths.push(bytes.length);
          totalLength += BigInt(bytes.length);
          break;
        }

      case "number":
      case "bigint":
        {
          const bytes = ccc.numLeToBytes(value);
          fieldValues.push(bytes);
          fieldLengths.push(bytes.length);
          totalLength += BigInt(bytes.length);
          break;
        }

      case "boolean":
        {
          const bytes = ccc.numLeToBytes(value ? 1 : 0);
          fieldValues.push(bytes);
          fieldLengths.push(bytes.length);
          totalLength += BigInt(bytes.length);
          break;
        }

      case "object":
        {
          const bytes = encode(value);
          fieldValues.push(bytes);
          fieldLengths.push(bytes.length);
          totalLength += BigInt(bytes.length);
          break;
        }

      case "undefined":
        {
          const bytes = encode([]);
          fieldValues.push(bytes);
          fieldLengths.push(bytes.length);
          totalLength += BigInt(bytes.length);
          break;
        }

      default:
        {
          throw new Error(
            "Unsupported type of value",
            {
              cause: { value, type: typeOfValue },
            },
          );
        }
    }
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

  return ccc.bytesConcat(
    [byteScheme],
    ...offsets.map(
      (offset) =>
        ccc.numLeToBytes(offset, byteScheme)
    ),
    ...fieldValues,
  );
}

export function headerLength(encoded: ccc.Bytes) {
  const [byteScheme] = encoded;
  return toNumber(encoded.subarray(1, 1 + byteScheme));
}

export function verifyMessageLength(encoded: ccc.Bytes) {
  const [byteScheme] = encoded;
  const h = headerLength(encoded);
  return encoded.length === toNumber(encoded.subarray(h - byteScheme, h));
}

//#region Encoded data utils
export function isEmpty(encoded: ccc.Bytes) {
  const [byteScheme, a, ...z] = encoded;
  return encoded.length >= 1 + byteScheme &&
    a === 1 + byteScheme &&
    z.every((v) => !v);
}

export function fieldCount(encoded: ccc.Bytes, ...fieldIndex: number[]) {
  const decoded = fieldIndex.length ? decode(encoded, ...fieldIndex) : encoded;
  const [byteScheme] = decoded;
  return (headerLength(decoded) - 1) / byteScheme - 1;
}

export const elementCount = fieldCount;
export const arrayLength = elementCount;
//#endregion

export function decode(encoded: ccc.Bytes, ...fieldIndex: number[]): ccc.Bytes {
  const [curr, ...next] = fieldIndex;

  const [byteScheme] = encoded;

  const b = 1 + curr * byteScheme;
  const e = 1 + (curr + 1) * byteScheme;

  const begin = toNumber(encoded.subarray(b, b + byteScheme));
  const end = toNumber(encoded.subarray(e, e + byteScheme));

  const decoded = encoded.subarray(begin, end);

  return next.length ? decode(decoded, ...next) : decoded;
}

//#region Decoded data utils
export function isNull(decoded: ccc.Bytes) {
  const [byteScheme, a, ...z] = decoded;
  return decoded.length === 1 + byteScheme &&
    a === 1 + byteScheme &&
    z.every((v) => !v);
}

export const isUndefined = isNull;

export const toString =
  (decoded: ccc.Bytes) =>
    ccc.bytesTo(decoded, "utf8");

export const toBigint =
  (decoded: ccc.Bytes) =>
    ccc.numLeFromBytes(decoded);

export const toNumber =
  (decoded: ccc.Bytes) =>
    Number(toBigint(decoded));

export const toBoolean =
  (decoded: ccc.Bytes) =>
    toBigint(decoded) !== 0n;
//#endregion
