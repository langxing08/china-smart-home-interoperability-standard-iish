import Link from "next/link";

// The paid-intent entrance. It appears after a visitor has read the free
// preview layer — a clause card opens in the lookup (home page and the clause
// library), or they reach the end of a part page's preview sections — and
// names what the Professional plan adds. It links to /pricing/, where the
// plan's own copy and checkout live; it opens no checkout of its own (this
// site sells only on /pricing/), and free reading stays free with no account.

type Props = { context?: string };

export default function UpgradeCard({ context = "preview" }: Props) {
  return (
    <aside
      className="upgrade-card"
      data-context={context}
      aria-label="Go Professional"
    >
      <p className="upgrade-title">Go Professional</p>
      <p className="upgrade-body">
        Full clause-level English text of all 5 draft parts, no preview limits.
      </p>
      <Link className="button-primary upgrade-link" href="/pricing/">
        See the Professional plan
      </Link>
      <p className="upgrade-note">
        Free reading stays free: the clause lookup and every excerpt on this
        site need no account.
      </p>
    </aside>
  );
}
