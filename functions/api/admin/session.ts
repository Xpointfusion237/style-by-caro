import { Env, currentAdminIdentity, json } from "./_auth";

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }) => {
  const identity = await currentAdminIdentity(request, env);
  if (!identity) return json({ authenticated: false }, 401);
  return json({
    authenticated: true,
    email: identity.email,
    fullName: identity.full_name,
    role: identity.role,
    shopId: identity.shop_id,
    permissions: identity.permissions || {},
  });
};
