/** Megabytes of data: checked by zod when read, never inferred by the compiler. */
declare module '*.generated.json' {
  const data: unknown;
  export default data;
}
