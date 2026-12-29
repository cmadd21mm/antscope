# AntScope

Inspect the text offers in an [AntSeed buyer](https://antseed.com/docs/api/routing/) snapshot. The viewer reads the catalog without sending inference requests or touching a wallet.

```sh
curl -fsS http://127.0.0.1:8377/v1/models -o catalog.json
```

Drop `catalog.json` into the [viewer](https://cmadd21mm.github.io/antscope/) or the [standalone HTML](https://github.com/cmadd21mm/antscope/releases/latest/download/AntScope.html). **Read local buyer** can also fetch the same URL if your browser allows it.

## Compare public prices without a buyer

Choose **Read public market** to request the [Antscan catalog](https://antscan.co/api/marketplace?limit=5000) directly. Filter by service or seller, set total input, its cached portion and output, then sort by request cost. A missing required price leaves the estimate blank. Zero is a real quoted rate. Check the timestamp. **Seller link** copies a public filter. Opening that link still requires a click to contact Antscan.

The public source includes token-priced chat, messages and responses listings. It has on-chain seller scores, distinct from the buyer’s model-level reputation. Its comparisons also include the provider in the key to avoid collisions. Catalogs at the 5,000 listing cap can be browsed but cannot be compared. Buyer snapshots include first-token and throughput medians when supplied. Missing peer lists, malformed IDs and explicit truncation reject the import. A valid subset may still reflect coverage changes.

[Two public observations](observations.md) show the distinction between listing changes and actual network activity. See [AntSeed routing](https://antseed.com/docs/api/routing/) for the source formats. The calculator below the table estimates the raw non-archived [GitHub portfolio components](https://antseed.com/docs/reputation/) only.

## Track a seller across snapshots

Choose **Compare samples** to compare [before.json](before.json) with [after.json](after.json). These are fictional buyer catalogs. Expect two repriced atlas routes (Seabird input 0.80 → 0.60 and Tern cache 0.05 → 0.02), a health and trust update for Seabird spruce-mini, and Tern replacing vale-70b with vale-v2. The last change is one removal and one addition.

Pin a baseline and refresh the local buyer manually, or open an earlier JSON file as a baseline. Search for a peer ID to follow that seller. The comparison uses exact routing IDs. Duplicate IDs make the comparison ambiguous and disable export of changes. Missing values and zero prices differ. Removed offers appear only in the comparison.

Save dated catalogs to keep a local history. The app retains the baseline only in the open tab. Downloads include seller identifiers. **Save all changes** exports before and after values across the entire catalog regardless of filters.

## Reading the plot

Each dot is an offer with both an input price and a trust score. Higher means more trust, farther right means a higher input price. Focus a point to highlight the matching row, or activate it to move there. Focusing a row highlights its point. Offers missing either value stay in the table. The plot follows the visible results, up to 1,000 rows.

## What matches the filters?

On the six fictional sample offers, select **Show matches only**. Three remain at the default trust threshold of 60. Turn on **Require healthy status** and the offer with unknown health drops out, leaving two.

![AntScope trust and price plot above the matching offers](preview.png)

The minimum applies to `effectiveReputationScore`. Missing scores stay unscored. Both input and output prices must be present. Zero is valid. The optional price ceiling applies only to input per million tokens. Failing health always disqualifies an offer. Other states pass the health check unless you require exactly `healthy`. The viewer skips unit billing and shows the first 1,000 matches.

**Copy** copies `peerId@serviceId`. Check the seller and live quote before using a route. Health is reported in the snapshot, and the buyer can still reject a route for availability or policy reasons. This independent viewer has no affiliation with the AntSeed Foundation.

## Local build

With Node.js 24+ in the cloned repository, run `npm ci`, `npm test` and `npm run build`. Open `dist/AntScope.html`. The root `index.html` is a template.
