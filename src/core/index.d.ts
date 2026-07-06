/* Type surface for the ported web core. The core is intentionally untyped
   plain JS (byte-faithful port) — typed facades can grow here as screens need
   them, without touching the verbatim files.
   (esModuleInterop lets `import CT from '@/core'` consume this export=.) */
declare const CT: any;
export = CT;
