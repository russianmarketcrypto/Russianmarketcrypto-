/**
 * Static contract & Dirty Dozen security rule verification harness for Bread Finance.
 * Confirms every invariant from security_spec.md is enforced in firestore.rules
 * without introducing emulator runtime dependencies into browser builds.
 */

export interface DirtyDozenCheck {
  id: number;
  name: string;
  requiredRuleTokens: string[];
}

export const DIRTY_DOZEN_CHECKS: DirtyDozenCheck[] = [
  {
    id: 1,
    name: 'Unauthenticated Client Read blocked by default deny & isVerifiedUser',
    requiredRuleTokens: ['allow read, write: if false;', 'isVerifiedUser()'],
  },
  {
    id: 2,
    name: 'Blanket Client List Scrape blocked via ownerUid list guard',
    requiredRuleTokens: ['allow list: if isAdmin() || (isVerifiedUser() && resource.data.ownerUid == request.auth.uid);'],
  },
  {
    id: 3,
    name: 'Email Verification Spoof blocked by email_verified == true check',
    requiredRuleTokens: ['request.auth.token.email_verified == true'],
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create blocked via ownerUid == request.auth.uid',
    requiredRuleTokens: ['incoming().ownerUid == request.auth.uid'],
  },
  {
    id: 5,
    name: 'Ghost / Shadow Field Injection blocked via hasOnly allowlist',
    requiredRuleTokens: ['data.keys().hasOnly([', 'affectedKeys().hasOnly(['],
  },
  {
    id: 6,
    name: 'Self-Approval & Wallet Escalation blocked for non-admins',
    requiredRuleTokens: ["incoming().status == 'Pending Loan Approval'", 'incoming().walletBalance == 0'],
  },
  {
    id: 7,
    name: 'ID Poisoning blocked by isValidId regex & size guard',
    requiredRuleTokens: ["id.matches('^[a-zA-Z0-9_\\\\-]+$')", 'isValidId('],
  },
  {
    id: 8,
    name: 'Oversized String Denial-of-Wallet blocked by size bounds',
    requiredRuleTokens: ['data.fullName.size() <= 160', 'data.text.size() <= 4000'],
  },
  {
    id: 9,
    name: 'Orphaned KYC document blocked via parent exists() & get() check',
    requiredRuleTokens: ['exists(/databases/$(database)/documents/clients/$(clientId))'],
  },
  {
    id: 10,
    name: 'Cross-Tenant Chat Hijack blocked via isParentClientOwner',
    requiredRuleTokens: ['isParentClientOwner(clientId)'],
  },
  {
    id: 11,
    name: 'Timestamp Forgery blocked via request.time enforcement',
    requiredRuleTokens: ['incoming().createdAt == request.time', 'incoming().updatedAt == request.time'],
  },
  {
    id: 12,
    name: 'Terminal State Mutation blocked via isTerminalClientStatus',
    requiredRuleTokens: ['!isTerminalClientStatus(existing().status)'],
  },
  {
    id: 13,
    name: 'Russian Market Cloud Vault restricted exclusively to verified isAdmin()',
    requiredRuleTokens: ['match /rm_vault/{vaultId}', 'isValidRmVault(incoming())', 'allow get: if isAdmin() && isValidId(vaultId);'],
  },
];

export function verifyRulesContent(rulesText: string): { passed: boolean; failures: string[] } {
  const failures: string[] = [];
  for (const check of DIRTY_DOZEN_CHECKS) {
    for (const token of check.requiredRuleTokens) {
      if (!rulesText.includes(token)) {
        failures.push(`Check #${check.id} (${check.name}) missing rule guard: ${token}`);
      }
    }
  }
  return { passed: failures.length === 0, failures };
}
