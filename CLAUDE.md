@AGENTS.md

# Current Work Progress (2026-04-25)

## Latest Commit
- `a64d3bf` fix: limit scroll area for transcription timeline and meeting detail content
- Pushed to GitHub (main branch)

## Completed Fixes
1. **Transcription timeline unlimited height** — `src/app/transcribe/page.tsx:486`
   - Changed `min-h-[200px]` to `min-h-[100px] max-h-[40vh] overflow-y-auto`
   - Timeline area now scrolls internally instead of expanding page infinitely

2. **Meeting detail long content unscrollable** — `src/app/meetings/[id]/page.tsx:123,139`
   - Added `max-h-[40vh] overflow-y-auto` to both transcript and summary display areas
   - Users can now scroll through long meeting content

## Services
- Next.js dev server: http://localhost:3000
- WebSocket server: ws://localhost:3001
- Start with: `npx concurrently "npx next dev" "npx tsx ws-server.ts"`

## Pending
- No open tasks at the moment. Waiting for user feedback or new requests.
