import { SnakeGame } from '../components/SnakeGame';

export default function HomePage() {
  return (
    <main className="page">
      <div className="page__intro">
        <h1 className="page__title">Snake</h1>
        <p className="page__subtitle">
          Eat, grow, and don&rsquo;t hit the edges. Every apple makes you faster.
        </p>
      </div>
      <SnakeGame />
    </main>
  );
}