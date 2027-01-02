// Local development server: the real server with a throwaway database, so
// nothing done on this computer is kept or reaches the players.
// Run with `npm run dev`. Works the same on Windows, macOS and Linux.
process.env.SCORES_DB_PATH = ':memory:';
delete process.env.DB_PATH; // no scores copied in from an old database
process.env.ADMIN_KEY ||= 'dev'; // opens the admin pages

// Loaded after the settings above, which server.js reads as it starts.
await import('./server.js');
