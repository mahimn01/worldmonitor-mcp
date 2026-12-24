import { describe, it, expect, vi, afterEach } from 'vitest';
import { secEdgarHandlers } from '../../handlers/sec-edgar.js';

const submissions = (form: string) => ({
  name: 'TEST CORP',
  filings: {
    recent: {
      form: [form],
      filingDate: ['2026-06-18'],
      reportDate: ['2026-06-17'],
      primaryDocDescription: [form],
      accessionNumber: ['0000000123-26-000001'],
      primaryDocument: ['doc.xml'],
    },
  },
});

describe('filing links', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['get_insider_transactions', '4', 'transactions'],
    ['get_institutional_holdings', '13F-HR', 'filings'],
    ['get_company_filings', '10-K', 'filings'],
  ])('%s links to www.sec.gov, where the documents are', async (tool, form, key) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(submissions(form)), { status: 200 })),
    );

    const result = (await secEdgarHandlers[tool]({ cik: '123' })) as Record<
      string,
      { documentUrl: string }[]
    >;

    expect(result[key][0].documentUrl).toBe(
      'https://www.sec.gov/Archives/edgar/data/123/000000012326000001/doc.xml',
    );
  });
});
