"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="content">
      <section className="card">
        <h1>Não foi possível abrir seu cantinho</h1>
        <p>
          Tente novamente em alguns instantes. Se o problema continuar, peça ao
          Luiz para verificar a configuração.
        </p>
        <button className="primary" onClick={reset}>
          Tentar novamente
        </button>
      </section>
    </main>
  );
}
