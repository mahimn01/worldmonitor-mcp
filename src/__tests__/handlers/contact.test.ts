import { describe, it, expect, vi, afterEach } from 'vitest';
import { secEdgarHandlers } from '../../handlers/sec-edgar.js';
import { weatherAgricultureHandlers } from '../../handlers/weather-agriculture.js';

const PROJECT_PAGE = 'https://github.com/mahimn01/worldmonitor-mcp';

async function sentUserAgent(call: () => Promise<unknown>): Promise<string> {
  const answer = { filings: { recent: { form: [] } }, properties: { forecast: 'https://api.weather.gov/f' } };
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(answer)));
  vi.stubGlobal('fetch', fetchMock);
  await call();
  return (fetchMock.mock.calls[0][1].headers as Record<string, string>)['User-Agent'];
}

describe('contact given to public services', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('should be the project page, and never an address of someone else', async () => {
    vi.stubEnv('SEC_USER_AGENT', '');
    const sec = await sentUserAgent(() => secEdgarHandlers.get_company_filings({ cik: '123' }));
    const weather = await sentUserAgent(() => weatherAgricultureHandlers.get_weather_forecast({ lat: 40, lon: -74 }));

    for (const agent of [sec, weather]) {
      expect(agent).toContain(PROJECT_PAGE);
      expect(agent).not.toContain('@');
    }
  });

  it('should be SEC_USER_AGENT for the SEC when it is set', async () => {
    vi.stubEnv('SEC_USER_AGENT', 'Someone someone@their.address');
    expect(await sentUserAgent(() => secEdgarHandlers.get_company_filings({ cik: '123' }))).toBe(
      'Someone someone@their.address',
    );
  });
});
