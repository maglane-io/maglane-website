/**
 * "How it works" particle canvas. Interactive behaviour is lazily mounted by
 * `src/islands/flockCanvasMount.ts` once the section approaches the viewport.
 */
export default function FlockCanvas() {
  return (
    <div className="flock" aria-hidden="true">
      <canvas />
    </div>
  );
}
