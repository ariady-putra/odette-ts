import * as s11n from "./s11n";

export const none = [];
export const some = <T>(value: T) => [value];

export const isNone = s11n.isNull;
export const isSome =
  (decoded: Uint8Array) =>
    !isNone(decoded);

export const decode =
  <T>(encoded: Uint8Array, convert: (decoded: Uint8Array) => T) =>
    isNone(encoded) ? none : some(
      convert(s11n.decode(encoded, 0))
    );
