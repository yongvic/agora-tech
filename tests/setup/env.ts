import { inject } from "vitest";

// Variables lues à l'import des modules (db, auth) : posées avant tout import de src/.
process.env.DATABASE_URL = inject("urlBaseTest");
process.env.BETTER_AUTH_SECRET = "secret-de-test-secret-de-test-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
// Jamais d'envoi réel pendant les tests.
delete process.env.GMAIL_USER;
delete process.env.GMAIL_APP_PASSWORD;
delete process.env.NOTION_TOKEN;
delete process.env.GOOGLE_CLIENT_ID;
