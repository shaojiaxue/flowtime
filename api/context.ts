import { authenticateRequest } from "./session";

export async function createContext(opts: { req: Request }) {
  const user = await authenticateRequest(opts.req.headers.get("cookie") ?? undefined);
  return { user };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
export type TrpcContext = Context;
