import * as s11n from "./s11n";

export const none = [];
export const some = <T>(value: T) => [value];

/**
 * Checks if the decoded bytes represent a `none` value.
 * 
 * @param decoded The deserialized field value (`Uint8Array`).
 * 
 * @returns `true` if the value is `none`.
 */
export const isNone = s11n.isNull;

/**
 * Checks if the decoded bytes represent `some` value.
 * 
 * @param decoded The deserialized field value (`Uint8Array`).
 * 
 * @returns `true` if the value is NOT `none`.
 */
export const isSome =
  (decoded: Uint8Array) =>
    !isNone(decoded);

/**
 * Converts some serialized value into `Option`.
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
 * @param encoded The serialized `Option` (`none` or `some(T)`).
 * @param convert The conversion function (e.g., `toString`,
 * or `toNumber`, or `toBoolean`, etc.).
 * 
 * @returns `Option.none` or `some` depending on the data.
 */
export const decode =
  <T>(encoded: Uint8Array, convert: (decoded: Uint8Array) => T) =>
    isNone(encoded) ? none : some(
      convert(s11n.decode(encoded, 0))
    );
