/** Demo-only features (load/reset demo data) are OFF unless DEMO_MODE=true is explicitly set. */
export const isDemoMode = () => process.env.DEMO_MODE === "true";
