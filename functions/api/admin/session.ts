import { Env, currentAdminIdentity, json } from "./_auth";

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  const email = await currentAdmin(request, env);
  if (!email) return json({ authenticated: false }, 401);
  return json({ authenticated: true, email });
};
