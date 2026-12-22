import { FixtureNote } from "./fixture-note";

// Default, long content and title alone: the three shapes the note can take.
export default function FixtureNoteDemo() {
  return (
    <div className="grid w-full max-w-[24rem] gap-3">
      <FixtureNote title="Weekly export is ready">The file holds every record updated since Monday.</FixtureNote>
      <FixtureNote title="A longer title wraps onto a second line and stays inside the edges of its card">
        Long values such as export-2026-12-22-incremental-records-archive-000184 break instead of pushing past the
        side.
      </FixtureNote>
      <FixtureNote title="Backups run every night" />
    </div>
  );
}
