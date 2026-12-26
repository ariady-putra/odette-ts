import * as s11n from "./s11n.js";

export const none = [];
export const some = <T>(value: T): [T] => [value];

/**
 * Checks if the serialized `Option` represents a `none` value.
 * 
 * @param encodedOption The serialized `Option` (`none` or `some(T)`).
 * 
 * @returns `true` if the serialized `Option` is `none`.
 */
export const isNone =
  (encodedOption: Uint8Array) =>
    encodedOption.byteLength === 2 &&
    encodedOption.at(0) === 1 &&
    encodedOption.at(1) === 2;

/**
 * Checks if the serialized `Option` represents `some` value.
 * 
 * @param encodedOption The serialized `Option` (`none` or `some(T)`).
 * 
 * @returns `true` if the serialized `Option` is NOT `none`.
 */
export const isSome =
  (encodedOption: Uint8Array) =>
    !isNone(encodedOption);

/**
 * Decodes a serialized `Option` (e.g.,
 * `Uint8Array(11) [1, 3, 11, 60, 98, 111, 100, 121, 32, 47, 62]`
 * into `Option.some("<body />")`).
 * 
 * Example:
 * 
 * ```ts
 * const data = {
 *   maybe: Option.some("<body />"), // fieldIndex: 0
 * };
 * const encoded = encode(data);
 * const decoded = {
 *   maybe: Option.decode(decode(encoded, 0), toString),
 * };
 * assert.deepEqual(decoded, data);
 * assert.deepEqual(decoded.maybe, ["<body />"]);
 * assert.ok(Option.isSome(decode(encoded, 0)));
 * ```
 * 
 * @param encodedOption The serialized `Option` (`none` or `some(T)`).
 * @param convert The conversion function (e.g., `toString`, or `toNumber`,
 * or `toBoolean`, etc.).
 * 
 * @returns `Option.none` or `some` depending on the data.
 */
export const decode =
  <T>(encodedOption: Uint8Array, convert: (unwrappedSome: Uint8Array) => T) =>
    isNone(encodedOption) ? none : some(
      convert(s11n.decode(encodedOption, 0))
    );
