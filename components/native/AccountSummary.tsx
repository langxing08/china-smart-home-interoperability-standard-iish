"use client";

import type { ReactNode } from "react";
import { displayName, signOut, useAccount } from "@/components/AccountArea";
import { Section } from "@/components/Layout";
import type { UiStrings } from "@/lib/ui-strings";

/** The account page's own summary card: the plan badge in the clause-chip red,
 *  the coverage the plan carries, and the controls that manage it (design
 *  brief: one quiet summary card, the badge carrying the chip red). Nothing
 *  renders until the account state is known — no empty frame stands in. */
export function AccountSummary({
  strings,
  planNames,
  ctas,
}: {
  strings: UiStrings;
  planNames: Record<string, string>;
  ctas?: ReactNode;
}) {
  const account = useAccount();
  if (account.status === "loading") return null;

  if (account.status === "signed-out") {
    return (
      <Section id="plan" title={strings.account.cardTitle}>
        <div className="account-card" data-shipsite-account="signed-out" data-shipsite-plan="free">
          <div className="account-card__head">
            <span className="chip chip--seal">{planNames.free ?? "Free"}</span>
          </div>
          <p>{strings.account.signedOutLine}</p>
          <p>{strings.account.freeCoverageLine}</p>
          <div className="account-card__actions">
            {account.signInReady ? (
              <a className="btn" href="/api/auth/google/start?returnTo=%2Faccount%2F" data-shipsite-google-login>
                {strings.account.signIn}
              </a>
            ) : (
              <span className="btn btn--ghost btn--disabled" aria-disabled="true">
                {strings.account.signInComingSoon}
              </span>
            )}
          </div>
        </div>
        {ctas ? <div className="account-card__ctas">{ctas}</div> : null}
      </Section>
    );
  }

  const planId = account.plan || "free";
  const paid = planId !== "free";
  const isTeam = planId === "team" || planId === "team-annual";
  return (
    <Section id="plan" title={strings.account.cardTitle}>
      <div className="account-card" data-shipsite-account="signed-in" data-shipsite-plan={planId}>
        <div className="account-card__head">
          <span className="chip chip--seal">{planNames[planId] ?? planId}</span>
          <span className="account-card__who">{displayName(account.user)}</span>
        </div>
        <p>{paid ? strings.account.paidCoverageLine : strings.account.freeCoverageLine}</p>
        {paid && isTeam ? <p>{strings.account.seatsLine}</p> : null}
        <div className="account-card__actions">
          {account.subscription ? (
            <a className="btn btn--ghost" href="/api/pay/portal">
              {strings.account.manage}
            </a>
          ) : (
            <a className="btn btn--ghost" href="/pricing/">
              {strings.account.upgrade}
            </a>
          )}
          <button type="button" className="btn btn--ghost" data-shipsite-sign-out onClick={() => void signOut()}>
            {strings.account.signOut}
          </button>
        </div>
      </div>
      {ctas ? <div className="account-card__ctas">{ctas}</div> : null}
    </Section>
  );
}
