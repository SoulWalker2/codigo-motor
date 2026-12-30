// pdf.js trae casi todo lo que le falta a un navegador viejo, menos esto, que Chrome tiene recién desde las versiones 114 a 119.
// La app funciona desde la 111. Va antes que pdf.js, tanto en la pantalla como en la parte que trabaja aparte.
/* oxlint-disable no-extend-native */
Promise.withResolvers ??= function <T>(this: PromiseConstructor) {
  let resolve!: (v: T | PromiseLike<T>) => void, reject!: (e?: unknown) => void;
  const promise = new this<T>((r, j) => { resolve = r; reject = j; });
  return { promise, resolve, reject };
};
if (typeof AbortSignal !== 'undefined') AbortSignal.any ??= (senales) => {
  const c = new AbortController();
  for (const s of senales) { if (s.aborted) { c.abort(s.reason); break; } s.addEventListener('abort', () => c.abort(s.reason), { signal: c.signal }); }
  return c.signal;
};
ArrayBuffer.prototype.transferToFixedLength ??= function (this: ArrayBuffer, largo = this.byteLength) {
  const nuevo = new ArrayBuffer(largo);
  new Uint8Array(nuevo).set(new Uint8Array(this, 0, Math.min(largo, this.byteLength)));
  return nuevo;
};
ArrayBuffer.prototype.transfer ??= ArrayBuffer.prototype.transferToFixedLength;
