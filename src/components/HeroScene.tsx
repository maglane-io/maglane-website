/**
 * Pixel-art backdrop for the hero. Interactive behaviour is mounted by
 * `src/islands/heroSceneMount.ts`.
 */
export default function HeroScene() {
  return (
    <div className="hero-scene" aria-hidden="true">
      <canvas />
    </div>
  );
}
