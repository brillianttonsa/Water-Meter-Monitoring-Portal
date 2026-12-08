import { Link } from "react-router-dom";
/** Gives users a recovery route when they visit a non-existent frontend path. */
export function NotFoundPage() {
  return (
    <div className="not-found">
      <p className="eyebrow">404</p>
      <h2>That page isn’t available.</h2>
      <p>Return to the AquaMeter operations dashboard.</p>
      <Link className="button button--primary" to="/">
        Go to dashboard
      </Link>
    </div>
  );
}
