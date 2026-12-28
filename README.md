# AntScope

**Inspect an AntSeed buyer catalog.** Compare seller trust, reported health and text prices. Filter a snapshot and copy an exact routing ID.

[**Try AntScope in your browser →**](https://cmadd21mm.github.io/antscope/) · [All tools](https://cmadd21mm.github.io/)

[Download the standalone HTML](https://github.com/cmadd21mm/antscope/releases/latest/download/AntScope.html) for offline use.

![AntScope walkthrough with sample data](demo.gif)

**Try this** — Choose Show passing only, then raise minimum trust to 80. Import a snapshot for your own buyer. Passing the screen does not guarantee routing.

[View a still screenshot](preview.png)

## Inspect a buyer snapshot

Start with the sample, or choose **Read local buyer** with an [AntSeed buyer](https://antseed.com/docs/api/routing/) running on port 8377. If the browser blocks local requests, run the following command and drop the JSON into the viewer.

```sh
curl -fsS http://127.0.0.1:8377/v1/models -o catalog.json
```

Search by model, seller or peer ID. Set a minimum trust and an optional maximum input price in USD per million tokens. **Show passing only** narrows the table to matches. Copy a routing ID to identify an exact offer in your buyer. A pin can bypass automatic selection, so verify the seller and quote first.

### Reading the screen

The viewer checks the catalog's `effectiveReputationScore`, text token rates and reported health. It treats missing scores as unscored and zero prices as valid. The initial threshold is 60. Health is seller-reported, and unknown health does not block this screen. Offers with unit billing are excluded. Narrow your search if more than 1,000 offers match.

**Pass** means the offer cleared these filters in the supplied snapshot. The actual router also considers protocols, availability, verification, output caps, buyer policy and other factors. This independent viewer sends no inference requests, changes no settings and has no affiliation with the AntSeed Foundation.

## Build from source

Use Node.js 24 or later and npm.

```sh
git clone https://github.com/cmadd21mm/antscope.git
cd antscope
npm ci
npm test
npm run build
```

Open `dist/AntScope.html`. The root `index.html` is the build template. All runtime code and styles are included in the generated file.

## Related tools

[VeniceBar](https://github.com/cmadd21mm/venicebar) · [PromptCost](https://github.com/cmadd21mm/promptcost)

If AntScope helped you, consider starring this repository so others can find it.

## Contributing

Bug reports are welcome. Include the browser and version, steps to reproduce and a small synthetic example. Keep credentials and personal data out of issues. Include a regression test with behavior changes.

[MIT license](LICENSE)
