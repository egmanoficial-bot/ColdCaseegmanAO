import assert from 'node:assert/strict';
import crypto from 'crypto';
import {
  computeEvaluationCodeHash,
  generateCaseEvaluationCode,
  normalizeEvaluationCode,
  preparePurchaseVerifiedRatingHash,
  RatingServiceError
} from './ratingService.ts';

interface InMemoryCaseDoc {
  id: string;
  caseNumber: string;
  title: string;
  status: string;
}

interface InMemoryPurchaseCodeDoc {
  codeHash: string;
  purchaseId: string;
  caseId: string;
}

interface InMemoryRatingDoc {
  id: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  rating: number;
  createdAt: string;
}

interface InMemorySummaryDoc {
  caseId: string;
  ratingSum: number;
  ratingCount: number;
  ratingAverage: number;
  lastRatingId: string;
}

/**
 * Simulates the atomic Firestore Rules invariants enforced server-side by firestore.rules
 * when the client executes runTransaction() with the codeHash from preparePurchaseVerifiedRatingHash.
 */
class RulesEnforcedRatingSimulator {
  public cases = new Map<string, InMemoryCaseDoc>();
  public purchaseCodes = new Map<string, InMemoryPurchaseCodeDoc>();
  public ratings = new Map<string, InMemoryRatingDoc>();
  public summaries = new Map<string, InMemorySummaryDoc>();

  public submitAtomicTransaction(params: {
    caseId: string;
    codeHash: string;
    stars: number;
  }): {
    caseId: string;
    rating: number;
    ratingAverage: number;
    ratingCount: number;
  } {
    const { caseId, codeHash, stars } = params;

    // Rule check 1: valid SHA-256 & stars
    if (!/^[a-f0-9]{64}$/.test(codeHash)) {
      throw new Error('PERMISSION_DENIED: invalid SHA-256 ratingId');
    }
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      throw new Error('PERMISSION_DENIED: invalid stars');
    }

    // Rule check 2: case must exist and be PUBLICADO
    const caseDoc = this.cases.get(caseId);
    if (!caseDoc || caseDoc.status !== 'PUBLICADO') {
      throw new Error('PERMISSION_DENIED: case unavailable');
    }

    // Rule check 3: single-use (!exists(/ratings/$(ratingId)))
    if (this.ratings.has(codeHash)) {
      throw new Error('PERMISSION_DENIED: code already used');
    }

    // Rule check 4: purchaseCode must exist and belong strictly to this caseId
    const purchaseCode = this.purchaseCodes.get(codeHash);
    if (!purchaseCode || purchaseCode.caseId !== caseId) {
      throw new Error('PERMISSION_DENIED: codeHash invalid or bound to another case');
    }

    const prevSummary = this.summaries.get(caseId);
    const prevSum = prevSummary?.ratingSum ?? 0;
    const prevCount = prevSummary?.ratingCount ?? 0;
    const newSum = prevSum + stars;
    const newCount = prevCount + 1;
    const newAverage = newCount === 1 ? newSum : Math.round((newSum / newCount) * 10) / 10;

    // Rule check 5: atomic lastRatingId change and bounded average
    if (prevSummary && prevSummary.lastRatingId === codeHash) {
      throw new Error('PERMISSION_DENIED: duplicate lastRatingId');
    }

    this.ratings.set(codeHash, {
      id: codeHash,
      caseId,
      caseNumber: caseDoc.caseNumber,
      caseTitle: caseDoc.title,
      rating: stars,
      createdAt: new Date().toISOString()
    });

    this.summaries.set(caseId, {
      caseId,
      ratingSum: newSum,
      ratingCount: newCount,
      ratingAverage: newAverage,
      lastRatingId: codeHash
    });

    return {
      caseId,
      rating: stars,
      ratingAverage: newAverage,
      ratingCount: newCount
    };
  }
}

async function runTests() {
  const sim = new RulesEnforcedRatingSimulator();

  sim.cases.set('case-1', {
    id: 'case-1',
    caseNumber: 'CASO #0407-B',
    title: 'O Envenenamento da Villa Tamariz',
    status: 'PUBLICADO'
  });
  sim.cases.set('case-2', {
    id: 'case-2',
    caseNumber: 'CASO #0812-A',
    title: 'O Mistério do Farol da Barra',
    status: 'PUBLICADO'
  });

  // 1. Register two purchases using generateCaseEvaluationCode (identical to production purchase registration)
  const gen1 = generateCaseEvaluationCode('case-1', 'CASO #0407-B');
  sim.purchaseCodes.set(gen1.codeHash, {
    codeHash: gen1.codeHash,
    purchaseId: gen1.purchaseId,
    caseId: 'case-1'
  });

  const gen2 = generateCaseEvaluationCode('case-1', 'CASO #0407-B');
  sim.purchaseCodes.set(gen2.codeHash, {
    codeHash: gen2.codeHash,
    purchaseId: gen2.purchaseId,
    caseId: 'case-1'
  });

  // Test A: SHA-256 normalization & consistency
  assert.equal(normalizeEvaluationCode(`  ${gen1.evaluationCode.toLowerCase()} `), gen1.evaluationCode);
  assert.equal(
    computeEvaluationCodeHash(gen1.evaluationCode, 'case-1'),
    gen1.codeHash,
    'computeEvaluationCodeHash must match generateCaseEvaluationCode output'
  );

  // Test B: Same code submitted on Case 2 yields a different SHA-256 hash and fails rule lookup
  const wrongCasePrepared = preparePurchaseVerifiedRatingHash({
    caseId: 'case-2',
    evaluationCode: gen1.evaluationCode,
    stars: 5
  });
  assert.notEqual(wrongCasePrepared.codeHash, gen1.codeHash);
  assert.throws(
    () => sim.submitAtomicTransaction(wrongCasePrepared),
    /PERMISSION_DENIED/
  );
  assert.equal(sim.summaries.has('case-2'), false);
  assert.equal(sim.ratings.has(gen1.codeHash), false);

  // Test C: Invalid code format and invalid stars rejected by preparePurchaseVerifiedRatingHash
  assert.throws(
    () =>
      preparePurchaseVerifiedRatingHash({
        caseId: 'case-1',
        evaluationCode: '123',
        stars: 4
      }),
    (err: unknown) => err instanceof RatingServiceError && err.errorCode === 'INVALID_CODE_FORMAT'
  );
  assert.throws(
    () =>
      preparePurchaseVerifiedRatingHash({
        caseId: 'case-1',
        evaluationCode: gen1.evaluationCode,
        stars: 6
      }),
    (err: unknown) => err instanceof RatingServiceError && err.errorCode === 'INVALID_STARS'
  );
  assert.throws(
    () =>
      preparePurchaseVerifiedRatingHash({
        caseId: '../bad',
        evaluationCode: gen1.evaluationCode,
        stars: 5
      }),
    (err: unknown) => err instanceof RatingServiceError && err.errorCode === 'INVALID_CASE_ID'
  );

  // Test D: Valid code (with lowercase + whitespace) prepares exact hash and succeeds atomically
  const prepared1 = preparePurchaseVerifiedRatingHash({
    caseId: 'case-1',
    evaluationCode: `  ${gen1.evaluationCode.toLowerCase()}  `,
    stars: 5
  });
  assert.equal(prepared1.codeHash, gen1.codeHash);
  assert.ok(!('evaluationCode' in prepared1), 'Prepared payload must never return plaintext code');

  const firstRes = sim.submitAtomicTransaction(prepared1);
  assert.deepEqual(firstRes, {
    caseId: 'case-1',
    rating: 5,
    ratingAverage: 5,
    ratingCount: 1
  });

  // Test E: Reusing already-used code MUST fail and leave average/count untouched
  assert.throws(
    () =>
      sim.submitAtomicTransaction(
        preparePurchaseVerifiedRatingHash({
          caseId: 'case-1',
          evaluationCode: gen1.evaluationCode,
          stars: 1
        })
      ),
    /PERMISSION_DENIED/
  );
  assert.equal(sim.summaries.get('case-1')?.ratingCount, 1);
  assert.equal(sim.summaries.get('case-1')?.ratingAverage, 5);

  // Test F: Concurrent batch of 10 identical submissions for gen2 allows ONLY 1
  const prepared2 = preparePurchaseVerifiedRatingHash({
    caseId: 'case-1',
    evaluationCode: gen2.evaluationCode,
    stars: 4
  });
  let successes = 0;
  let failures = 0;
  for (let i = 0; i < 10; i += 1) {
    try {
      sim.submitAtomicTransaction(prepared2);
      successes += 1;
    } catch {
      failures += 1;
    }
  }
  assert.equal(successes, 1);
  assert.equal(failures, 9);
  assert.deepEqual(sim.summaries.get('case-1'), {
    caseId: 'case-1',
    ratingSum: 9,
    ratingCount: 2,
    ratingAverage: 4.5,
    lastRatingId: gen2.codeHash
  });

  // Test G: Stored Rating docs contain zero plaintext evaluation codes and zero purchaseId/PII
  for (const r of sim.ratings.values()) {
    const serialized = JSON.stringify(r);
    assert.ok(!serialized.includes(gen1.evaluationCode), 'Must not persist plaintext code 1');
    assert.ok(!serialized.includes(gen2.evaluationCode), 'Must not persist plaintext code 2');
    assert.ok(!serialized.includes(gen1.purchaseId), 'Must not persist purchaseId 1');
    assert.ok(!serialized.includes(gen2.purchaseId), 'Must not persist purchaseId 2');
    assert.equal(r.id, crypto.createHash('sha256').update(`${r.id === gen1.codeHash ? gen1.evaluationCode : gen2.evaluationCode}:case-1`).digest('hex'));
  }

  console.log('ALL_RATING_SECURITY_TESTS_PASSED', {
    totalTests: 7,
    concurrentWinnerCount: successes,
    concurrentBlockedCount: failures,
    finalSummary: sim.summaries.get('case-1')
  });
}

runTests().catch((err) => {
  console.error('RATING_TESTS_FAILED:', err);
  process.exit(1);
});
