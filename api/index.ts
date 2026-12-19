import { createFuelGtApp } from '../src/server/app.ts';

/**
 * Handler compatible con Vercel Functions.
 * Todas las solicitudes /api/v1/* se enrutan aquí mediante vercel.json.
 */
const app = createFuelGtApp();

export default app;
