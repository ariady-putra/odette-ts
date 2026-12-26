import { decode, encode, toString } from "../lib/s11n";
import * as Assert from "node:assert";
import * as Option from "../lib/option";

const data = {
  none: Option.none,
  some: Option.some("the world is gonna roll me"),
};
const encoded = encode(data);
const decoded = {
  none: Option.decode(decode(encoded, 0), toString),
  some: Option.decode(decode(encoded, 1), toString),
};
Assert.deepEqual(decoded, data);

const none = Option.none;
Assert.deepEqual(none, []); // Option.none === []

const [unwrappedValue] = Option.some("<body />");
Assert.deepEqual(unwrappedValue, "<body />"); // Option.some(T) === [T]

const encodedNone = encode(Option.none);
Assert.ok(Option.isNone(encodedNone));

const encodedSome = encode(Option.some("...once told me"));
Assert.ok(Option.isSome(encodedSome));

const decodedNone = Option.decode(encodedNone, toString);
Assert.deepEqual(decodedNone, []);

const decodedSome = Option.decode(encodedSome, toString);
Assert.deepEqual(decodedSome, ["...once told me"]);

console.log({ encodedNone, decodedNone }); // { encodedNone: Uint8Array(2) [ 1, 2 ], decodedNone: [] }
console.log({ encodedSome, decodedSome });
// {
//   encodedSome: Uint8Array(18) [
//       1,   3,  18,  46,  46,  46,
//     111, 110,  99, 101,  32, 116,
//     111, 108, 100,  32, 109, 101
//   ],
//   decodedSome: [ '...once told me' ]
// }
