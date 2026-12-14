// Resolve at server startup. Next can inline even aliased NEXT_PUBLIC_* property reads.
const read = (name: string): string | undefined =>
  Reflect.get(process.env, name)?.trim();
export const url = read("NEXT_PUBLIC_SUPABASE_URL");
export const key = read("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
if (
  process.env.CROMATE_FIXTURE === "1" &&
  (url !== "http://127.0.0.1:3518" || key !== "local-test-only")
)
  throw Error("Refusing to run fixture tests with external credentials");
