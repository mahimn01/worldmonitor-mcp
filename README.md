# worldmonitor-mcp

worldmonitor-mcp gives Claude, Cursor and other AI apps live public data: what company insiders are buying and selling, the US national debt, who is long or short in futures, federal contracts, weather forecasts. You can also use it from the command line.

It is an MCP server. MCP (the Model Context Protocol) is how AI apps plug in outside tools.

Say you want to know whether Nvidia's insiders have been buying or selling:

```
$ node dist/cli.js sec-edgar get-insider-activity --symbol NVDA
{
  "symbol": "NVDA",
  "company": "NVIDIA CORP",
  "window_days": 90,
  "filings_parsed": 15,
  "open_market": {
    "buy_count": 0,
    "sell_count": 19,
    "net_buy_shares": -68353,
    "net_buy_usd": -9496008,
    "distinct_buyers": 0,
    "distinct_sellers": 3
  },
  ...
}
```

Insiders have to tell the SEC when they trade their own company's stock, on a form called Form 4. This read the 15 latest ones and added up the open-market trades. It ran on 24 December 2026, without any key.

## Install

You need Node 18 or newer.

```
git clone https://github.com/mahimn01/worldmonitor-mcp
cd worldmonitor-mcp
npm install
npm run build
```

Then add it to Claude Code, from the same folder:

```
claude mcp add worldmonitor -- node "$PWD/dist/mcp.js"
```

Other apps take the same thing as JSON, with the full path to the file:

```json
{
  "mcpServers": {
    "worldmonitor": {
      "command": "node",
      "args": ["/absolute/path/to/worldmonitor-mcp/dist/mcp.js"]
    }
  }
}
```

Now you can ask things like:

- Have insiders at Nvidia been buying or selling?
- How much has the US national debt grown in the last 30 days?
- Are speculators long or short gold futures?
- What has the Federal Register published about tariffs this week?

## What works without a key

There are 112 tools, and 35 of them read public sources themselves. Of those 35, these need no key:

| Source | What you can ask for |
|---|---|
| SEC EDGAR | insider buying and selling, a company's filings and reported financials, fund managers' quarterly filings, a search through the text of all filings |
| US Treasury | the national debt to the cent, the average interest rate on each kind of government debt, auction results |
| CFTC | who is long and short in each futures market, week by week |
| USAspending, Federal Register, OFAC | federal contracts, new rules and notices, names on the Treasury's sanctions list |
| DefiLlama | the money held in each crypto protocol and blockchain, stablecoin supply |
| NOAA | the seven-day forecast for a place in the US, links to the drought maps |
| alternative.me | the crypto fear and greed index |

Four more need a free key: the economic calendar (FRED), earnings and IPO dates (Finnhub), and crop reports (USDA).

Four don't work at the moment, because the sites behind them turn away automated requests: the two for stock trades by members of Congress (Capitol Trades), options flow (CBOE) and Reddit sentiment. All of this was last checked on 24 December 2026.

Two more read news articles. `extract_article` takes a link, and `search_and_extract` searches GDELT's news index first.

## What needs a World Monitor key

The other 77 tools pass your question on to [World Monitor](https://github.com/koala73/worldmonitor), koala73's open-source dashboard of world events: conflicts, military flights, ships, internet outages, earthquakes. Its API needs a key for nearly all of them, and keys come with [its paid API plans](https://www.worldmonitor.app/docs/pricing). Without one, those tools tell you that a key is missing. `get_gps_jamming` and `get_oref_alerts` (Israel's rocket alerts) work without it.

World Monitor now has [its own MCP server](https://www.worldmonitor.app/docs/mcp-quickstart) too. If the dashboard's data is what you're after, start there.

## Scores and changes

Four tools combine the others:

| Tool | What it does |
|---|---|
| `get_ticker_intel` | One brief on one stock: price, options, insiders, Congress, earnings and social posts, with a score from 0 to 100 |
| `scan_convergence` | Ranks stocks by how many independent signals point the same way |
| `get_energy_risk` | A score for the risk to energy supply, from prices, shipping warnings, military posture, news and conflicts |
| `get_changes_since` | What is new in a feed (insiders, Congress, options) since a date, compared with what it saved last time |

`get_ticker_intel` and `get_energy_risk` show the factors behind the score, which sources answered, and a confidence number. When too few answered, they say `insufficient_data` instead of giving a score. Expect that without any keys, because `get_energy_risk` gets everything from World Monitor and `get_ticker_intel` is left with little more than insider trades.

`scan_convergence` gives each stock a score and shows how each signal voted. Its list is empty when no stock reaches the minimum score, and also when the signals are missing. None of this is investment advice.

There are also two resources (`watchlist://default` and `brief://today`) and three prompts (`morning_brief`, `pre_earnings_check` and `ticker_deep_dive`).

## Command line

Tools are grouped by service. `--help` works at every level, and `--list-tools` prints them all.

```
node dist/cli.js treasury get-debt-to-penny
node dist/cli.js cftc get-cot-positions --contract_code 088691
node dist/cli.js government search-federal-register --q tariffs
node dist/cli.js --list-tools
```

## Settings

None are required. Put them in a `.env` file (`cp .env.example .env`) or in your environment.

| Variable | What it is for | Default |
|---|---|---|
| `WORLDMONITOR_API_KEY` | The World Monitor tools | none |
| `FRED_API_KEY` | The economic calendar | none |
| `FINNHUB_API_KEY` | Earnings and IPO dates. A paid Finnhub plan also covers trades by Congress and social sentiment | none |
| `USDA_API_KEY` | Crop reports | none |
| `OPENSANCTIONS_API_KEY` | Searches OpenSanctions for sanctioned names, instead of only the Treasury's list | none |
| `SEC_USER_AGENT` | How requests to the SEC introduce themselves. [It asks for](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data) a name and an email address, so put yours in if you use these tools a lot | this page's address |
| `WORLDMONITOR_WATCHLIST` | Your symbols, separated by commas | `SPY,QQQ,^VIX` |
| `WORLDMONITOR_DATA_DIR` | Where it saves what it has seen (needs Node 22.5 or newer, otherwise it forgets when it stops) | `~/.cache/worldmonitor` |
| `WORLDMONITOR_CACHE_TTL` | How long the daily brief is kept, in seconds | `900` |
| `WORLDMONITOR_MAX_RESPONSE_SIZE` | The longest answer it sends to the AI, in characters | `100000` |
| `WORLDMONITOR_TIMEOUT` | How long it waits for an answer, in milliseconds | `30000` |
| `WORLDMONITOR_BASE_URL` | Another World Monitor server, for example your own | `https://api.worldmonitor.app` |

## How it works

Each service in `src/services` lists its tools, their parameters and where they go. At startup the server registers all of them. When a tool is called, it either runs a handler in `src/handlers` that reads the source itself, or passes the request on to the World Monitor API. All of them only read, except `record_baseline_snapshot`, which saves a snapshot on World Monitor's side.

It tries again when a server is busy or the connection fails, shortens long lists so they fit in the AI's context, and stays under the SEC's request limit. Tools that no longer exist on World Monitor's side say so and suggest another one.

`npm test` runs the tests. They need no network and no keys.

## Credits

World Monitor is [koala73's work](https://github.com/koala73/worldmonitor), under AGPL-3.0. The code here is mine, under the MIT license: the MCP server, the tools that read their sources directly, and the scores.
