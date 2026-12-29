# AntScope

Inspect the text offers in an [AntSeed buyer](https://antseed.com/docs/api/routing/) snapshot. The viewer reads the catalog without sending inference requests or touching a wallet.

```sh
curl -fsS http://127.0.0.1:8377/v1/models -o catalog.json
```

Drop `catalog.json` into the [viewer](https://cmadd21mm.github.io/antscope/) or the [standalone HTML](https://github.com/cmadd21mm/antscope/releases/latest/download/AntScope.html). **Read local buyer** can also fetch the same URL if your browser allows it.

## Reading the plot

Each dot is an offer with both an input price and a trust score. Higher means more trust, farther right means a higher input price. Hover for the seller and exact values, or use the table below. Offers missing either value stay in the table. The plot follows the visible results, up to 1,000 rows.

## What counts as a pass?

On the six fictional sample offers, select **Show passing only**. Three remain at the default trust threshold of 60. Turn on **Require healthy status** and the offer with unknown health drops out, leaving two.

![AntScope trust and price plot above the matching offers](preview.png)

The minimum applies to `effectiveReputationScore`. Missing scores stay unscored. Both input and output prices must be present. Zero is valid. The optional price ceiling applies only to input per million tokens. Failing health always disqualifies an offer. Other states pass the health check unless you require exactly `healthy`. The viewer skips unit billing and shows the first 1,000 matches.

**Copy** copies `peerId@serviceId`. Check the seller and live quote before using a route. Health is reported in the snapshot, and the buyer can still reject a route for availability or policy reasons. This independent viewer has no affiliation with the AntSeed Foundation.

## Local build

With Node.js 24+ in the cloned repository, run `npm ci`, `npm test` and `npm run build`. Open `dist/AntScope.html`. The root `index.html` is a template.
