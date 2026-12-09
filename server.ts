/**
 * Local development entry point only (npm run dev).
 * On Vercel the app is served from api/index.ts as a serverless function.
 */
import app from "./src/app";

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`IZEON Assessment Server running on http://localhost:${PORT}`);
});
