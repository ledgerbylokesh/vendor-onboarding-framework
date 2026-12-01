# Vendor onboarding framework

A vendor request often needs to go back for missing evidence before anyone can approve it. This project makes that workflow explicit, from the first submission through review, clarification and a simulated integration.

## Try it

Use Node.js 24. The demo runs with checked-in fixtures and works without a Microsoft account.

```sh
git clone https://github.com/ledgerbylokesh/vendor-onboarding-framework.git
cd vendor-onboarding-framework
npm ci
npm test
npm run demo
```

The demo registers four fictional requests, checks the evidence for one, then takes it through approval and completion. You can also run the tests to see how a duplicate party, a stale action, or a bank change without independent verification is handled.

## Use it in your own code

Start with `createOnboarding` and a fictional directory. `bulkRegister` gives each request its own result. `queueCsv` shows queue status while omitting party and evidence values.

## Scope and further reading

The checklist uses categories and status only. It excludes documents, bank and tax values, and live vendor writes. A real service must derive authorization from trusted identities and persist events with version checks. Optional Microsoft adapters use read-only requests and need a licensed sandbox, your own configuration, and separate validation. The examples have only been tested locally.

- [Business rules and implementation guide](docs/implementation.md)
- [Optional Microsoft and Power Automate setup](docs/integrations.md)
- [Contributing](CONTRIBUTING.md)
- [Reporting a security issue](SECURITY.md)

## On lokeshbudhrani.com

- [Try the vendor onboarding demo](https://lokeshbudhrani.com/projects/vendor-onboarding-portal/#demo)
- [Read the build article](https://lokeshbudhrani.com/blog/building-a-vendor-onboarding-portal/)

The original code is [MIT licensed](LICENSE). The [fictional datasets](DATA-LICENSE.md) use CC0 1.0.
