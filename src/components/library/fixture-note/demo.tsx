import { FixtureNote } from "./fixture-note";

// Default, long content and title alone: the three shapes the note can take.
export default function FixtureNoteDemo() {
  return (
    <div className="grid w-full max-w-[24rem] gap-3">
      <FixtureNote title="Weekly export is ready">The file holds every record updated since Monday.</FixtureNote>
      <FixtureNote title="Nightly export finished with 3 records skipped because their owner field is empty">
        Review them in export-2026-12-22-incremental-records-archive-000184 before the next run.
      </FixtureNote>
      <FixtureNote title="Backups run every night" />
    </div>
  );
}
