LIYA & DEEP — NODE.JS MULTIPLAYER WEDDING HALL

This version uses Node.js + WebSockets. It does NOT use Firebase, Supabase, or a database.

FILES
- index.html: 3D wedding hall and mobile controls
- server.js: multiplayer room server and synchronized event state
- package.json: Node.js dependencies and start command

LOCAL RUN (requires Node.js 18 or newer)
1. Open a terminal in this folder.
2. Run: npm install
3. Run: npm start
4. Open http://localhost:3000

RENDER DEPLOYMENT
1. Upload all four project files to a GitHub repository root.
2. In Render, create a NEW Web Service and connect that repository.
3. Runtime: Node
4. Build Command: npm install
5. Start Command: npm start
6. Deploy. Render will provide an HTTPS URL.
7. Open that same URL on all phones. Everyone must use the same room code.

MULTIPLAYER
- One bride and one groom per room; up to 10 guests.
- Guests can freely explore, move, sit, stand and cheer before and after the ramp walk.
- The bride or groom can optionally press START WEDDING at the top of the screen to begin the shared ramp walk. Guests can explore freely before and after the walk.
- Walk is timed by the server so connected screens follow the same sequence.
- After the walk, both bride and groom must confirm YES before the ceremony begins.
- If either couple member disconnects, their role becomes available again.

IMPORTANT LIMITATIONS
- This is an early prototype, not a finished production wedding game.
- Role selection is not password-protected. Do not share the bride/groom links publicly; for a private real event, add authentication or one-time role codes first.
- Room state is held in server memory. A Render restart/redeploy clears active rooms and guests must rejoin.
- The arm-holding effect is a simple visual connection, not a detailed hand-on-bicep character animation.
- The stage wave/turn is a basic animation. Music, voice chat, persistent accounts, and polished character models are not included.
- Test with a few phones before inviting guests. Free hosting may sleep or restart depending on Render's current plan.

VISUAL UPDATE
- Richer warm lighting, gold aisle trim, ceiling beams and lanterns, and floral stage accents.
- START WEDDING is a top-screen option rather than a modal in the middle of the screen.
